using System.Text.Json;
using CC1Scaffold.Core;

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
