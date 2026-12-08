using System.Collections.Generic;
using System.Linq;
using CadToEtabs.Core;

public class FakeGateway : IEtabsGateway
{
    public Dictionary<string, double> Stories = new() { ["L18"] = 63.2 };
    public List<string> Sections = new();
    public List<(string name, Pt3 a, Pt3 b, string sec)> Frames = new();
    public Dictionary<string, double> Angles = new();
    public List<(IList<Pt3> pts, string sec)> Areas = new();
    public List<(Pt3 p, string spring)> Springs = new();
    public Dictionary<(string frame, string pat), double> Loads = new();
    public List<string> Patterns = new();
    public string Connect() => "fake.edb";
    public IList<string> GetMaterials() => new[] { "4000Psi" };
    public IList<string> GetStories() => Stories.Keys.ToList();
    public bool TryGetStoryElevation(string s, out double z) => Stories.TryGetValue(s, out z);
    public IList<string> GetPointSprings() => new[] { "PSpr1" };
    public IList<string> GetLoadPatterns() => Patterns;
    public void EnsureFrameRect(string n, string m, double d, double w) { Sections.Add($"{n}:{d}x{w}"); }
    public void EnsureFrameCircle(string n, string m, double d) { Sections.Add($"{n}:D{d}"); }
    public void EnsureWall(string n, string m, double t) { Sections.Add($"{n}:{t}"); }
    public void EnsureSlab(string n, string m, double t) { Sections.Add($"{n}:{t}"); }
    public void EnsureLoadPattern(string n) { if (!Patterns.Contains(n)) Patterns.Add(n); }
    public string AddFrame(Pt3 a, Pt3 b, string s) { var n = (Frames.Count + 1).ToString(); Frames.Add((n, a, b, s)); return n; }
    public void SetFrameAngle(string f, double a) { Angles[f] = a; }
    public string AddArea(IList<Pt3> p, string s) { Areas.Add((p, s)); return Areas.Count.ToString(); }
    public string AddPoint(Pt3 p) => $"{p.X},{p.Y},{p.Z}";
    public void SetPointSpring(string pt, string sp)
    { var c = pt.Split(',').Select(double.Parse).ToArray(); Springs.Add((new Pt3(c[0], c[1], c[2]), sp)); }
    public IList<FrameInfo> GetFrames() => Frames.Select(f => new FrameInfo { Name = f.name, P1 = f.a, P2 = f.b }).ToList();
    public void SetFrameUniformLoad(string f, string p, double v, bool replace)
    { Loads[(f, p)] = replace || !Loads.ContainsKey((f, p)) ? v : Loads[(f, p)] + v; }
    public void DeleteFrameLoad(string f, string p) { Loads.Remove((f, p)); }
    public void Refresh() { }
}
