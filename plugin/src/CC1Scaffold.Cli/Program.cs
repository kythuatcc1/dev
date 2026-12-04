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
    AllowedPitches = (inp.TryGetProperty("pitches", out var pp) ? PitchPlanner.Parse(pp.GetString()!) : new() { 1200, 900, 600, 300 }).ToArray(),
    CenterGrid = inp.TryGetProperty("center", out var c) && c.GetBoolean(),
};
var r = RinglockPlanner.Plan(boundary, excl, opt);
File.WriteAllText(args[1], JsonSerializer.Serialize(new { r.Placements, r.Bom, r.Warnings, r.PitchesX, r.PitchesY, r.Nodes, r.RemainderX, r.RemainderY },
    new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine($"nodes={r.Nodes} placements={r.Placements.Count} X={string.Join(',', r.PitchesX)} Y={string.Join(',', r.PitchesY)}");
foreach (var w in r.Warnings) Console.WriteLine("! " + w);
