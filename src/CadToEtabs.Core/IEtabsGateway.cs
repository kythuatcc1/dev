using System.Collections.Generic;

namespace CadToEtabs.Core
{
    public class FrameInfo
    {
        public string Name, Section = "";
        public Pt3 P1, P2;
        public double Angle;
    }

    public class AreaInfo
    {
        public string Name, Section = "";
        public List<Pt3> Pts = new List<Pt3>();
    }

    public class SectionInfo
    {
        public bool IsCircle;
        public double Depth, Width; // m (tròn: Depth = đường kính)
        public string Material = "";
    }

    /// <summary>Lớp mỏng quanh ETABS API (đơn vị kN, m). Có bản thật (COM) và bản giả để test.</summary>
    public interface IEtabsGateway
    {
        string Connect();                       // trả về tên file mô hình
        IList<string> GetMaterials();
        IList<string> GetStories();
        bool TryGetStoryElevation(string story, out double elevationM);
        bool TryGetStoryHeight(string story, out double heightM);
        IList<string> GetPointSprings();
        IList<string> GetLoadPatterns();

        void EnsureFrameRect(string name, string material, double depthM, double widthM);
        void EnsureFrameCircle(string name, string material, double diameterM);
        void EnsureWall(string name, string material, double thicknessM);
        void EnsureSlab(string name, string material, double thicknessM);
        void EnsureLoadPattern(string name);

        /// <summary>userName != null: đặt tên đối tượng (dùng khi dựng lại để giữ nguyên tên).</summary>
        string AddFrame(Pt3 a, Pt3 b, string section, string userName = null);
        void SetFrameAngle(string frame, double angleDeg);
        string AddArea(IList<Pt3> points, string section, string userName = null);
        string AddPoint(Pt3 p);
        void SetPointSpring(string point, string springProp);
        void ClearPointSpring(string point);

        // --- đọc từ ETABS (null nếu không còn) ---
        FrameInfo GetFrame(string name);
        AreaInfo GetArea(string name);
        bool TryGetPoint(string name, out Pt3 p);
        IList<FrameInfo> GetFrames();
        IList<AreaInfo> GetAreas();
        SectionInfo GetFrameSection(string section);
        bool TryGetWallThickness(string areaSection, out double thicknessM, out string material);
        IList<KeyValuePair<string, double>> GetFrameUniformLoads(string frame);

        void SetFrameUniformLoad(string frame, string pattern, double kNPerM, bool replace);
        void DeleteFrameLoad(string frame, string pattern);
        void DeleteFrame(string name);
        void DeleteArea(string name);

        // --- tên dầm theo CAD ---
        /// <summary>Nhãn (Label, vd. B12) và tầng của thanh, như trong bảng ETABS.</summary>
        bool TryGetFrameLabel(string frame, out string label, out string story);
        IList<string> GetFrameGroups(string frame);
        /// <summary>Thêm (remove=false) / bỏ (remove=true) thanh khỏi group; tự tạo group nếu chưa có.</summary>
        void SetFrameGroup(string frame, string group, bool remove);

        void Refresh();
    }
}
