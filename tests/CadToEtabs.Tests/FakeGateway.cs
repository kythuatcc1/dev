using System.Collections.Generic;
using System.Linq;
using CadToEtabs.Core;

public class FakeGateway : IEtabsGateway
{
    public Dictionary<string, double> Stories = new() { ["L18"] = 63.2 };
    public List<string> Sections = new();
    public Dictionary<string, FrameInfo> FramesByName = new();
    public Dictionary<string, AreaInfo> AreasByName = new();
    public Dictionary<string, Pt3> Points = new();
    public Dictionary<string, string> SpringOf = new();
    public Dictionary<string, SectionInfo> FrameSections = new();
    public Dictionary<(string frame, string pat), double> Loads = new();
    public List<string> Patterns = new();
    int _n;
    public bool RejectUserNames;
    public int Refreshes;

    // tiện cho test cũ
    public List<(string name, Pt3 a, Pt3 b, string sec)> Frames =>
        FramesByName.Values.Select(f => (f.Name, f.P1, f.P2, f.Section)).ToList();
    public Dictionary<string, double> Angles => FramesByName.Where(f => f.Value.Angle != 0).ToDictionary(f => f.Key, f => f.Value.Angle);
    public List<(IList<Pt3> pts, string sec)> Areas => AreasByName.Values.Select(a => ((IList<Pt3>)a.Pts, a.Section)).ToList();
    public List<(Pt3 p, string spring)> Springs => SpringOf.Select(s => (Points[s.Key], s.Value)).ToList();

    public Dictionary<string, HashSet<string>> Groups = new();
    public bool TryGetFrameLabel(string f, out string label, out string story)
    { label = FramesByName.ContainsKey(f) ? "B" + f : ""; story = "L18"; return label.Length > 0; }
    public IList<string> GetFrameGroups(string f) => Groups.Where(g => g.Value.Contains(f)).Select(g => g.Key).ToList();
    public void SetFrameGroup(string f, string g, bool remove)
    { if (!Groups.TryGetValue(g, out var s)) Groups[g] = s = new HashSet<string>(); if (remove) s.Remove(f); else s.Add(f); }

    public string Connect() => "fake.edb";
    public IList<string> GetMaterials() => new[] { "4000Psi" };
    public IList<string> GetStories() => Stories.Keys.ToList();
    public bool TryGetStoryElevation(string s, out double z) => Stories.TryGetValue(s, out z);
    public bool TryGetStoryHeight(string s, out double h) { h = 3.3; return Stories.ContainsKey(s); }
    public IList<string> GetPointSprings() => new[] { "PSpr1" };
    public IList<string> GetLoadPatterns() => Patterns;
    public void EnsureFrameRect(string n, string m, double d, double w) { Sections.Add($"{n}:{d}x{w}"); FrameSections[n] = new SectionInfo { Depth = d, Width = w, Material = m }; }
    public void EnsureFrameCircle(string n, string m, double d) { Sections.Add($"{n}:D{d}"); FrameSections[n] = new SectionInfo { IsCircle = true, Depth = d, Width = d, Material = m }; }
    public void EnsureWall(string n, string m, double t) { Sections.Add($"{n}:{t}"); }
    public void EnsureSlab(string n, string m, double t) { Sections.Add($"{n}:{t}"); }
    public void EnsureLoadPattern(string n) { if (!Patterns.Contains(n)) Patterns.Add(n); }

    string Next(string user) => string.IsNullOrEmpty(user) ? (++_n).ToString() : user;
    public string AddFrame(Pt3 a, Pt3 b, string s, string user = null)
    { if (RejectUserNames && !string.IsNullOrEmpty(user)) throw new System.InvalidOperationException("tên đã tồn tại"); var n = Next(user); FramesByName[n] = new FrameInfo { Name = n, P1 = a, P2 = b, Section = s }; return n; }
    public void SetFrameAngle(string f, double a) { FramesByName[f].Angle = a; }
    public string AddArea(IList<Pt3> p, string s, string user = null)
    { var n = string.IsNullOrEmpty(user) ? "A" + Next(null) : user; AreasByName[n] = new AreaInfo { Name = n, Pts = p.ToList(), Section = s }; return n; }
    public string AddPoint(Pt3 p) { var n = "P" + (++_n); Points[n] = p; return n; }
    public void SetPointSpring(string pt, string sp) { SpringOf[pt] = sp; }
    public void ClearPointSpring(string pt) { SpringOf.Remove(pt); }

    public FrameInfo GetFrame(string n) => FramesByName.TryGetValue(n, out var f) ? f : null;
    public AreaInfo GetArea(string n) => AreasByName.TryGetValue(n, out var a) ? a : null;
    public bool TryGetPoint(string n, out Pt3 p) => Points.TryGetValue(n, out p);
    public IList<FrameInfo> GetFrames() => FramesByName.Values.ToList();
    public IList<AreaInfo> GetAreas() => AreasByName.Values.ToList();
    public SectionInfo GetFrameSection(string s) => FrameSections[s];
    public Dictionary<string, double> WallThickness = new();
    public bool TryGetWallThickness(string s, out double t, out string m) { m = "4000Psi"; return WallThickness.TryGetValue(s, out t); }
    public IList<KeyValuePair<string, double>> GetFrameUniformLoads(string f) =>
        Loads.Where(l => l.Key.frame == f).Select(l => new KeyValuePair<string, double>(l.Key.pat, l.Value)).ToList();
    public void SetFrameUniformLoad(string f, string p, double v, bool replace)
    { Loads[(f, p)] = replace || !Loads.ContainsKey((f, p)) ? v : Loads[(f, p)] + v; }
    public void DeleteFrameLoad(string f, string p) { Loads.Remove((f, p)); }
    public void DeleteFrame(string n) { FramesByName.Remove(n); foreach (var k in Loads.Keys.Where(k => k.frame == n).ToList()) Loads.Remove(k); }
    public void DeleteArea(string n) { AreasByName.Remove(n); }
    public void Refresh() { Refreshes++; }
}
