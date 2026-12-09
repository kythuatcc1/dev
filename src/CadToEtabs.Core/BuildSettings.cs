using System;
using System.Globalization;

namespace CadToEtabs.Core
{
    public enum LoadMode { Add, Replace, Delete }

    /// <summary>Thông số người dùng nhập trên bảng điều khiển (đơn vị: kích thước tiết diện mm, tải kN, chiều cao m).</summary>
    public class BuildSettings
    {
        /// <summary>Hệ số đổi đơn vị bản vẽ CAD sang mét (mm → 0.001).</summary>
        public double CadUnitToM = 0.001;

        public string Story = "";
        /// <summary>Cao độ mặt sàn tầng (m). NaN = đọc từ ETABS theo tên tầng.</summary>
        public double StoryElevation = double.NaN;
        /// <summary>Chiều cao tầng (m): cột/vách dựng từ (cao độ − H) lên cao độ.</summary>
        public double StoryHeight = 3.0;

        public string ConcreteColumn = "";
        public string ConcreteWall = "";
        public string ConcreteBeamSlab = "";

        // Kích thước mặc định (mm)
        public double ColumnB = 400, ColumnH = 400; // B theo trục X, H theo trục Y (góc 0)
        public double WallT = 200;
        public double BeamB = 300, BeamH = 600;
        public double SlabT = 150;

        /// <summary>Cột là hình chữ nhật/tròn trong CAD: lấy kích thước từ hình, không dùng giá trị mặc định.</summary>
        public bool ColumnSizeFromCad = true;

        public string PointSpring = "";

        // Tải phân bố lên dầm
        public string LoadPattern = "BW";
        public LoadMode LoadMode = LoadMode.Add;
        public double LoadValue = 3;       // kN/m² (hoặc kN/m nếu chiều cao = 1)
        public double LoadHeight = 1;      // m
        public double LoadFactor = 1;

        /// <summary>Gộp các điểm cách nhau dưới giá trị này (mm) về một điểm, kể cả điểm đã có trong ETABS (khử sai số số thập phân).</summary>
        public double SnapTolMm = 1;

        /// <summary>Text tên dầm phải nằm cách trục dầm không quá giá trị này (mm, theo kích thước thật) mới được nhận.</summary>
        public double BeamNameMaxDistMm = 1000;

        /// <summary>Sai số hình học khi so khớp dầm ETABS với đường CAD (m).</summary>
        public double MatchTolerance = 0.01;

        // Tự động (lưu cùng thông số): đẩy CAD → ETABS khi sửa / di chuyển / xoá đối tượng đã liên kết (không cần layer)
        public bool AutoPush = true, DeleteInEtabs = true;
        /// <summary>Tự dựng đối tượng MỚI vẽ trên các layer đã chọn (cần ánh xạ layer).</summary>
        public bool AutoNew = false;

        // Loại cấu kiện được đồng bộ / tự dựng / nhập (bỏ chọn = bỏ qua loại đó)
        public bool SyncColumn = true, SyncWall = true, SyncBeam = true, SyncSlab = true, SyncSpring = true;

        public bool Allows(PartKind k) =>
            k == PartKind.Column ? SyncColumn : k == PartKind.Wall ? SyncWall : k == PartKind.Beam ? SyncBeam : k == PartKind.Slab ? SyncSlab : SyncSpring;

        // Tên layer CAD cho chế độ tự dựng (để trống = không tự dựng loại đó)
        public string LayerColumn = "", LayerBeam = "", LayerWall = "", LayerSlab = "", LayerSpring = "";

        /// <summary>Loại cấu kiện ứng với layer (không phân biệt hoa thường); null nếu layer không được ánh xạ.</summary>
        public PartKind? KindForLayer(string layer)
        {
            bool Is(string cfg) => !string.IsNullOrWhiteSpace(cfg) && string.Equals(cfg.Trim(), layer, StringComparison.OrdinalIgnoreCase);
            if (Is(LayerColumn)) return PartKind.Column;
            if (Is(LayerBeam)) return PartKind.Beam;
            if (Is(LayerWall)) return PartKind.Wall;
            if (Is(LayerSlab)) return PartKind.Slab;
            if (Is(LayerSpring)) return PartKind.Spring;
            return null;
        }

        public BuildSettings Clone() => (BuildSettings)MemberwiseClone();

        static string E(string v) => Uri.EscapeDataString(v ?? "");
        static string F(double d) => d.ToString("R", CultureInfo.InvariantCulture);
        static double P(string v) => double.Parse(v, CultureInfo.InvariantCulture);

        /// <summary>Phần thông số quyết định hình học / tiết diện (không gồm tải), lưu cùng liên kết.</summary>
        public string ToText() => string.Join(",", new[] {
            F(CadUnitToM), E(Story), F(StoryElevation), F(StoryHeight), E(ConcreteColumn), E(ConcreteWall), E(ConcreteBeamSlab),
            F(ColumnB), F(ColumnH), F(WallT), F(BeamB), F(BeamH), F(SlabT), ColumnSizeFromCad ? "1" : "0", E(PointSpring) });

        public static BuildSettings FromText(string t)
        {
            var a = t.Split(',');
            return new BuildSettings
            {
                CadUnitToM = P(a[0]), Story = Uri.UnescapeDataString(a[1]), StoryElevation = P(a[2]), StoryHeight = P(a[3]),
                ConcreteColumn = Uri.UnescapeDataString(a[4]), ConcreteWall = Uri.UnescapeDataString(a[5]),
                ConcreteBeamSlab = Uri.UnescapeDataString(a[6]), ColumnB = P(a[7]), ColumnH = P(a[8]), WallT = P(a[9]),
                BeamB = P(a[10]), BeamH = P(a[11]), SlabT = P(a[12]), ColumnSizeFromCad = a[13] == "1",
                PointSpring = Uri.UnescapeDataString(a[14]),
            };
        }
    }

    public class BuildResult
    {
        public int Created;
        public int Skipped;
        /// <summary>Liên kết CAD ↔ ETABS vừa tạo, để lưu vào bản vẽ.</summary>
        public System.Collections.Generic.List<Link> Links = new System.Collections.Generic.List<Link>();
        public System.Collections.Generic.List<string> Messages = new System.Collections.Generic.List<string>();
        public override string ToString() =>
            $"Đã tạo/gán: {Created}, bỏ qua: {Skipped}" + (Messages.Count > 0 ? "\n" + string.Join("\n", Messages) : "");
    }
}
