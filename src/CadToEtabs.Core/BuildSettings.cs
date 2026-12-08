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

        /// <summary>Sai số hình học khi so khớp dầm ETABS với đường CAD (m).</summary>
        public double MatchTolerance = 0.01;
    }

    public class BuildResult
    {
        public int Created;
        public int Skipped;
        public System.Collections.Generic.List<string> Messages = new System.Collections.Generic.List<string>();
        public override string ToString() =>
            $"Đã tạo/gán: {Created}, bỏ qua: {Skipped}" + (Messages.Count > 0 ? "\n" + string.Join("\n", Messages) : "");
    }
}
