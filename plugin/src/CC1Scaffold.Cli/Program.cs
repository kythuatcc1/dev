using System.Text.Json;
using CC1Scaffold.Core;
if (args.Length >= 2 && args[0] == "config") { File.WriteAllText(args[1], new Cc1Config().ToJson()); Console.WriteLine("config -> " + args[1]); return; }
if (args.Length >= 2 && args[0] == "demo")
{
    // Ban ve mau de xem truoc: san 9.0 x 7.2 m co dam 300x700 giua, cot 400x400, cao do day van 3500
    var outDemo = new Dictionary<string, object>();
    var bnd = new List<Pt> { new(0, 0), new(9000, 0), new(9000, 7200), new(0, 7200) };
    var col = new List<IReadOnlyList<Pt>> { new List<Pt> { new(4300, 3400), new(4700, 3400), new(4700, 3800), new(4300, 3800) } };
    var beam = new BeamZone(new List<Pt> { new(0, 3450), new(9000, 3450), new(9000, 3750), new(0, 3750) }, 700);
    foreach (var (name, sys, pit) in new[] { ("ringlock", ScaffoldSystem.Ringlock, new[] { 1200, 900, 600 }), ("nem", ScaffoldSystem.Wedge, new[] { 1200, 800 }) })
    {
        var po = new PlanOptions { System = sys, AllowedPitches = pit };
        var pr = RinglockPlanner.Plan(bnd, col, po);
        var so = new SectionOptions { SoffitHeight = 3500, SlabThickness = 200, Wedge = sys == ScaffoldSystem.Wedge };
        var bom = BomCalculator.Compute(pr.Grid!, new BomCalculator.Options { System = sys, Section = so });
        var ck = ShoreCheck.Run(pr.Grid!, sys, so, Cc1Config.Current.Check, 200, new[] { beam });
        var g = pr.Grid!;
        var bays = Enumerable.Range(0, g.Nx - 1).Select(i => g.Xs[i + 1] - g.Xs[i]).ToList();
        var sec = SectionPlanner.Plan(g.Xs.Select(x => x - g.Xs[0]).ToList(), bays.Select((_, i) => g.LedX[i, 0]).ToList(), so);
        outDemo[name] = new { pr.Placements, pr.Warnings, Xs = g.Xs, Ys = g.Ys, Bom = bom.Lines, BomWarn = bom.Warnings, bom.FormArea,
            Check = new { ck.Posts, ck.Lines, ck.Warnings, ck.NAllow, ck.L0, ck.Lambda, ck.Phi, ck.Ok },
            Section = new { sec.Placements, sec.Rects, sec.Lines, sec.Labels, sec.Dims, sec.Warnings } };
        Console.WriteLine($"{name}: nodes={pr.Nodes} NAllow={ck.NAllow:0.0} Nmax={ck.Worst?.N:0.0} ok={ck.Ok}");
        foreach (var l in ck.Lines) Console.WriteLine("  " + l);
        foreach (var w in ck.Warnings.Concat(bom.Warnings).Concat(pr.Warnings)) Console.WriteLine("  ! " + w);
        foreach (var l in bom.Lines) Console.WriteLine($"  {l.Code,-18}{l.Qty,8:0.##} {l.Unit}");
    }
    File.WriteAllText(args[1], JsonSerializer.Serialize(outDemo, new JsonSerializerOptions { WriteIndented = true, NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowNamedFloatingPointLiterals }));
    return;
}
if (args.Length >= 2 && args[0] == "bptc")
{
    // Mat bang mau v0.3: 2 x 2 nhip (7.5 x 6.0 m), dam 300x700 tren truc, cot 400x400, san D200.
    // Zone Z1 (truc 1-2) H tang 3700 rai Ringlock; zone Z2 (truc 2-3) H tang 4500 rai giao nem.
    var o3 = new Dictionary<string, object>();
    double[] ax = { 0, 7500, 15000 }, ay = { 0, 6000, 12000 }; double c2 = 200, bw = 300;
    var zones = new List<CC1Scaffold.Core.Bptc.ZoneDef>
    {
        new("Z1", new List<Pt> { new(-1000, -1000), new(7500, -1000), new(7500, 13000), new(-1000, 13000) }, 3700),
        new("Z2", new List<Pt> { new(7500, -1000), new(16000, -1000), new(16000, 13000), new(7500, 13000) }, 4200),
    };
    var layouts = new List<CC1Scaffold.Core.Bptc.ShoreLayout>();
    var beams = new List<CC1Scaffold.Core.Bptc.BeamSeg>(); var panels = new List<CC1Scaffold.Core.Bptc.SlabPanel>();
    foreach (var y in ay) for (int i = 0; i + 1 < ax.Length; i++) beams.Add(new($"DX{y}_{i}", new Pt(ax[i] + c2, y), new Pt(ax[i + 1] - c2, y), bw, 700));
    foreach (var x in ax) for (int j = 0; j + 1 < ay.Length; j++) beams.Add(new($"DY{x}_{j}", new Pt(x, ay[j] + c2), new Pt(x, ay[j + 1] - c2), bw, 600));
    for (int i = 0; i + 1 < ax.Length; i++) for (int j = 0; j + 1 < ay.Length; j++)
        panels.Add(new($"S{i}{j}", new List<Pt> { new(ax[i] + bw / 2, ay[j] + bw / 2), new(ax[i + 1] - bw / 2, ay[j] + bw / 2), new(ax[i + 1] - bw / 2, ay[j + 1] - bw / 2), new(ax[i] + bw / 2, ay[j + 1] - bw / 2) }, 200));
    var so3 = new SectionOptions();
    foreach (var pn in panels)
    {
        var z = CC1Scaffold.Core.Bptc.Poly.ZoneOf(CC1Scaffold.Core.Bptc.Poly.Centroid(pn.Outline), zones)!;
        var sys = z.Name == "Z1" ? ScaffoldSystem.Ringlock : ScaffoldSystem.Wedge;
        layouts.Add(CC1Scaffold.Core.Bptc.ShoreLayouts.Slab(pn, z.FloorHeight, z.Name, CC1Scaffold.Core.Bptc.LayoutOptions.Default(sys) with { Section = so3, PitchY = sys == ScaffoldSystem.Wedge ? 800 : 1200 }));
    }
    foreach (var b in beams)
    {
        var z = CC1Scaffold.Core.Bptc.Poly.ZoneOf(new Pt((b.A.X + b.B.X) / 2, (b.A.Y + b.B.Y) / 2), zones)!;
        var sys = z.Name == "Z1" ? ScaffoldSystem.Ringlock : ScaffoldSystem.Wedge;
        layouts.Add(CC1Scaffold.Core.Bptc.ShoreLayouts.Beam(b, z.FloorHeight, z.Name, CC1Scaffold.Core.Bptc.LayoutOptions.Default(sys) with { Section = so3 }));
    }
    var checks = layouts.Select(l => CC1Scaffold.Core.Bptc.ProjectCalc.Check(l, so3, Cc1Config.Current.Check)).ToList();
    foreach (var c in checks) Console.WriteLine($"{c.Layout.Zone} {c.Layout.Title,-16} {c.Layout.SystemName,-9} soffit {c.Layout.Soffit,5:0} posts {c.Layout.Grid.NodeCount,3} cot {c.Posts,-10} N {c.NMax,5:0.0}/{c.NAllow,5:0.0} {c.Util * 100,4:0}% {(c.Ok ? "DAT" : "KHONG DAT")} {string.Join(" | ", c.Warnings.Concat(c.Layout.Warnings))}");
    foreach (var w in CC1Scaffold.Core.Bptc.ProjectCalc.Clashes(layouts)) Console.WriteLine("! " + w);
    var zb = CC1Scaffold.Core.Bptc.ProjectCalc.BomByZone(layouts, so3, Cc1Config.Current);
    foreach (var z in zb) { Console.WriteLine("== " + z.Zone); foreach (var l in z.Lines) Console.WriteLine($"  {l.Code,-18}{l.Qty,9:0.##} {l.Unit,-5} {l.Name}"); foreach (var w in z.Warnings.Distinct()) Console.WriteLine("  ! " + w); }
    var dir = Path.GetDirectoryName(Path.GetFullPath(args[1]))!;
    File.WriteAllBytes(Path.Combine(dir, "bptc_thongke.xlsx"), CC1Scaffold.Core.Bptc.ProjectCalc.Xlsx(zb, checks));
    // mat cat 1-1 ngang qua hang cay chong thu 2 cua o S00 (cat qua ca 2 zone), mat cat 2-2 doc truc giua o S00
    var yCut = layouts[0].Grid.World(0, 2).Y; var xCut = layouts[0].Grid.World(2, 0).X;
    var cut1 = CC1Scaffold.Core.Bptc.ProjectCalc.Cut(layouts, new Pt(-800, yCut), new Pt(15800, yCut), so3);
    var cut2 = CC1Scaffold.Core.Bptc.ProjectCalc.Cut(layouts, new Pt(xCut, -800), new Pt(xCut, 12800), so3);
    foreach (var g in cut1.Groups.Concat(cut2.Groups)) Console.WriteLine("  cut: " + g);
    foreach (var w in cut1.Section.Warnings.Concat(cut2.Section.Warnings)) Console.WriteLine("  cut! " + w);
    object Sec(CC1Scaffold.Core.Bptc.ProjectCalc.CutResult c) => new { c.Section.Placements, c.Section.Rects, c.Section.Lines, c.Section.Labels, c.Section.Dims, c.Legend, c.Groups };
    o3["panels"] = panels.Select(p => p.Outline); o3["beams"] = beams.Select(b => new { Outline = b.Outline(), b.A, b.B, b.Width, b.Depth });
    o3["zones"] = zones.Select(z => new { z.Name, z.Outline, z.FloorHeight });
    o3["layouts"] = layouts.Select((l, k) => new { l.Placements, Braces = l.Braces.Select(b => new { b.A, b.B, b.Out }), Primary = l.Primary.Select(t => new[] { t.A, t.B }), Secondary = l.Secondary.Select(t => new[] { t.A, t.B }), Kind = l.Kind.ToString(), l.Title, l.SystemName, l.Soffit, Outline = l.Outline, Util = checks[k].Util, checks[k].Posts, Ok = checks[k].Ok, Xs = l.Grid.Xs, Ys = l.Grid.Ys, l.Grid.AngleDeg });
    o3["cut1"] = Sec(cut1); o3["cut2"] = Sec(cut2); o3["cutLines"] = new[] { new[] { new Pt(-800, yCut), new Pt(15800, yCut) }, new[] { new Pt(xCut, -800), new Pt(xCut, 12800) } };
    o3["bom"] = zb;
    File.WriteAllText(args[1], JsonSerializer.Serialize(o3, new JsonSerializerOptions { WriteIndented = true }));
    return;
}
if (args.Length >= 3 && args[0] == "ui") { File.WriteAllText(args[2], SectionUi.Handle(File.ReadAllText(args[1]))); return; }
if (args.Length >= 3 && args[0] == "section")
{
    var si = JsonDocument.Parse(File.ReadAllText(args[1])).RootElement;
    var pt = si.GetProperty("postT").EnumerateArray().Select(x => x.GetDouble()).ToList();
    var lg = si.GetProperty("ledger").EnumerateArray().Select(x => x.GetBoolean()).ToList();
    var so = new SectionOptions
    {
        SoffitHeight = si.TryGetProperty("soffit", out var sf) ? sf.GetDouble() : 3500,
        SlabThickness = si.TryGetProperty("slab", out var sl) ? sl.GetDouble() : 200,
        PrimaryPerpendicular = si.TryGetProperty("perp", out var pa) && pa.GetBoolean(),
        Wedge = si.TryGetProperty("wedge", out var wg) && wg.GetBoolean(),
    };
    var sr = SectionPlanner.Plan(pt, lg, so);
    File.WriteAllText(args[2], JsonSerializer.Serialize(new { sr.Config, sr.Placements, sr.Rects, sr.Lines, sr.Labels, sr.Dims, sr.Bom, sr.Warnings }, new JsonSerializerOptions { WriteIndented = true }));
    Console.WriteLine($"posts={string.Join('+', sr.Config.Posts)} e1={sr.Config.BaseExt} e2={sr.Config.HeadInsert} levels={string.Join(',', sr.Config.LedgerNodes)} plateTop={sr.Config.PlateTop}");
    foreach (var w in sr.Warnings) Console.WriteLine("! " + w);
    return;
}
// Dung de kiem tra thuat toan ngoai AutoCAD:  dotnet run -- in.json out.json
// in.json: { "boundary":[[x,y],...], "exclusions":[[[x,y],...]], "angle":0, "pitches":"1200,900,600", "center":false }
var inp = JsonDocument.Parse(File.ReadAllText(args[0])).RootElement;
List<Pt> Poly(JsonElement e) => e.EnumerateArray().Select(p => new Pt(p[0].GetDouble(), p[1].GetDouble())).ToList();
var boundary = Poly(inp.GetProperty("boundary"));
var excl = inp.TryGetProperty("exclusions", out var ee) ? ee.EnumerateArray().Select(Poly).Cast<IReadOnlyList<Pt>>().ToList() : new();
var opt = new PlanOptions
{
    AngleDeg = inp.TryGetProperty("angle", out var a) ? a.GetDouble() : 0,
    AllowedPitches = (inp.TryGetProperty("pitches", out var pp) ? PitchPlanner.Parse(pp.GetString()!) : new() { 1200, 900, 600 }).ToArray(),
    ColumnClearance = inp.TryGetProperty("colclr", out var cl) ? cl.GetDouble() : 300,
    EdgeOffset = inp.TryGetProperty("edge", out var ed) ? ed.GetDouble() : 300,
    StartMode = inp.TryGetProperty("start", out var sm) ? (sm.GetString() == "center" ? StartMode.Center : sm.GetString() == "point" ? StartMode.Point : StartMode.Corner) : StartMode.Corner,
    StartPoint = inp.TryGetProperty("point", out var spt) ? new Pt(spt[0].GetDouble(), spt[1].GetDouble()) : null,
    EndMode = inp.TryGetProperty("mode", out var md) && md.GetString() == "ledger" ? EndMode.LedgerOnly : EndMode.Auto,
};
var r = RinglockPlanner.Plan(boundary, excl, opt);
File.WriteAllText(args[1], JsonSerializer.Serialize(new { r.Placements, r.Bom, r.Warnings, r.BaysX, r.BaysY, r.Info, r.Nodes, r.RemainderX, r.RemainderY },
    new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine($"nodes={r.Nodes} placements={r.Placements.Count} X={string.Join(',', r.BaysX.Select(b => b.Length + (b.Ledger ? "" : "*")))} Y={string.Join(',', r.BaysY.Select(b => b.Length + (b.Ledger ? "" : "*")))}");
foreach (var i in r.Info) Console.WriteLine(i);;
foreach (var w in r.Warnings) Console.WriteLine("! " + w);
