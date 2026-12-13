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
