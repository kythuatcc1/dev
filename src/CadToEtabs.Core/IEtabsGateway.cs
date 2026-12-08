using System.Collections.Generic;

namespace CadToEtabs.Core
{
    public class FrameInfo
    {
        public string Name;
        public Pt3 P1, P2;
    }

    /// <summary>Lớp mỏng quanh ETABS API (đơn vị kN, m). Có bản thật (COM) và bản giả để test.</summary>
    public interface IEtabsGateway
    {
        string Connect();                       // trả về tên file mô hình
        IList<string> GetMaterials();
        IList<string> GetStories();
        bool TryGetStoryElevation(string story, out double elevationM);
        IList<string> GetPointSprings();
        IList<string> GetLoadPatterns();

        void EnsureFrameRect(string name, string material, double depthM, double widthM);
        void EnsureFrameCircle(string name, string material, double diameterM);
        void EnsureWall(string name, string material, double thicknessM);
        void EnsureSlab(string name, string material, double thicknessM);
        void EnsureLoadPattern(string name);

        string AddFrame(Pt3 a, Pt3 b, string section);
        void SetFrameAngle(string frame, double angleDeg);
        string AddArea(IList<Pt3> points, string section);
        string AddPoint(Pt3 p);
        void SetPointSpring(string point, string springProp);

        IList<FrameInfo> GetFrames();
        void SetFrameUniformLoad(string frame, string pattern, double kNPerM, bool replace);
        void DeleteFrameLoad(string frame, string pattern);

        void Refresh();
    }
}
