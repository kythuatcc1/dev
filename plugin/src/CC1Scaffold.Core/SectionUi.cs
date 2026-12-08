using System.Globalization;
using System.Text;
using System.Text.Json;
namespace CC1Scaffold.Core;

public record UiParams
{
    public string Spans { get; init; } = "1200*4";
    public double SoffitHeight { get; init; } = 3500;
    public double SlabThickness { get; init; } = 200;
    public double PlyThickness { get; init; } = 18;
    public double PrimaryW { get; init; } = 50;
    public double PrimaryH { get; init; } = 100;
    public double SecondaryW { get; init; } = 50;
    public double SecondaryH { get; init; } = 100;
    public double SecondarySpacing { get; init; } = 300;
    public int MaxLedgerStep { get; init; } = 1500;
    public bool PrimaryPerpendicular { get; init; } = false;
    public bool Wedge { get; init; } = false;
    public int BraceEvery { get; init; } = 3;

    public SectionOptions ToOptions() => new()
    {
        SoffitHeight = SoffitHeight, SlabThickness = SlabThickness, PlyThickness = PlyThickness, PrimaryW = PrimaryW, PrimaryH = PrimaryH,
        SecondaryW = SecondaryW, SecondaryH = SecondaryH, SecondarySpacing = SecondarySpacing, MaxLedgerStep = MaxLedgerStep, PrimaryPerpendicular = PrimaryPerpendicular, Wedge = Wedge, BraceEvery = BraceEvery,
    };

    static double D(JsonElement e, string k, double def)
    {
        if (!e.TryGetProperty(k, out var v)) return def;
        if (v.ValueKind == JsonValueKind.Number) return v.GetDouble();
        return double.TryParse(v.GetString()?.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) && d > 0 ? d : def;
    }
    public static UiParams FromJson(JsonElement e)
    {
        var d = new UiParams();
        string spans = d.Spans;
        if (e.TryGetProperty("custom", out var c) && !string.IsNullOrWhiteSpace(c.GetString())) spans = c.GetString()!.Trim();
        else if (e.TryGetProperty("step", out var st))
            spans = $"{D(e, "step", 1200):0}*{(int)Math.Clamp(D(e, "count", 4), 1, 60)}";
        return new UiParams
        {
            Spans = spans,
            SoffitHeight = D(e, "soffit", d.SoffitHeight), SlabThickness = D(e, "slab", d.SlabThickness), PlyThickness = D(e, "ply", d.PlyThickness),
            PrimaryW = D(e, "pw", d.PrimaryW), PrimaryH = D(e, "ph", d.PrimaryH), SecondaryW = D(e, "sw", d.SecondaryW), SecondaryH = D(e, "sh", d.SecondaryH),
            SecondarySpacing = D(e, "ss", d.SecondarySpacing), MaxLedgerStep = (int)Math.Max(500, D(e, "ledgerStep", 1500)),
            PrimaryPerpendicular = e.TryGetProperty("perp", out var p) && p.ValueKind == JsonValueKind.True,
            Wedge = e.TryGetProperty("system", out var sy) && sy.ValueKind == JsonValueKind.String && sy.GetString() == "NEM",
            BraceEvery = e.TryGetProperty("brace", out var br) ? (br.ValueKind == JsonValueKind.Number ? (int)br.GetDouble() : int.TryParse(br.GetString(), out var bi) ? bi : 3) : 3,
        };
    }
}

public static class SectionUi
{
    public static (SectionResult? Result, string? Error) Compute(UiParams p)
    {
        var spans = SpanParser.Parse(p.Spans, out var err);
        if (err != null) return (null, "Dãy bước không hợp lệ: " + err + " (ví dụ 1200*4,900,600)");
        var pos = new List<double> { 0 }; foreach (var s in spans) pos.Add(pos[^1] + s);
        var res = SectionPlanner.Plan(pos, spans.Select(g => p.Wedge ? (g == 600 || g == 800 || g == 1200) : (g == 600 || g == 900 || g == 1200)).ToList(), p.ToOptions());
        if (res.Placements.Count == 0) return (null, string.Join(" ", res.Warnings));
        return (res, null);
    }

    /// <summary>JSON vao -> JSON ra {ok, svg, info[], warnings[], error}.</summary>
    public static string Handle(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var p = UiParams.FromJson(doc.RootElement);
            var (res, err) = Compute(p);
            if (res == null) return JsonSerializer.Serialize(new { ok = false, error = err });
            var c = res.Config;
            var spans = SpanParser.Parse(p.Spans, out _);
            var info = new[]
            {
                new[] { "Dãy bước", p.Spans },
                new[] { "Số cây chống", (spans.Count + 1).ToString() },
                new[] { "Tổng chiều dài", $"{spans.Sum():0} mm" },
                new[] { "Bộ cột", string.Join(" + ", c.Posts) + $" = {c.PostStack}" },
                new[] { "Jack chân", $"{c.BaseExt:0} mm" },
                new[] { "Jack đầu cắm", $"{c.HeadInsert:0} mm" },
                new[] { "Giằng ở nút", string.Join(", ", c.LedgerNodes) },
                new[] { "Đáy ván", $"+{res.Rects.Max(r => r.Y1) - p.SlabThickness - p.PlyThickness:0}" },
            };
            return JsonSerializer.Serialize(new { ok = true, svg = SectionSvg.Render(res), info, warnings = res.Warnings, bom = res.Bom });
        }
        catch (Exception ex) { return JsonSerializer.Serialize(new { ok = false, error = ex.Message }); }
    }
}

public static class SectionSvg
{
    static string F(double v) => v.ToString("0.#", CultureInfo.InvariantCulture);
    public static string Render(SectionResult r)
    {
        double minX = double.MaxValue, maxX = double.MinValue, maxY = 0;
        foreach (var p in r.Placements) { minX = Math.Min(minX, p.X); maxX = Math.Max(maxX, p.X); }
        foreach (var q in r.Rects) { minX = Math.Min(minX, q.X0); maxX = Math.Max(maxX, q.X1); maxY = Math.Max(maxY, q.Y1); }
        double pad = 500, w = maxX - minX + 2 * pad + 700, h = maxY + 2 * pad;
        double X(double x) => x - minX + pad; double Y(double y) => h - pad - y;
        var sb = new StringBuilder();
        sb.Append($"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {F(w)} {F(h)}' preserveAspectRatio='xMidYMid meet'>");
        sb.Append("<style>.t{font:150px Segoe UI,Arial,sans-serif;fill:#9aa5b1}.d{stroke:#6b7785;stroke-width:6;fill:none}</style>");
        foreach (var q in r.Rects)
        {
            string fill = q.Kind switch { "be tong san" => "#8d9399", "van" => "#d8b36a", "xa go chinh" => "#a8743a", "xa go phu" => "#c99a5b", "cot nem" => "#3f82e6", "cup nem" => "#f08c1a", "giang nem" => "#42c26b", _ => "#b98a4e" };
            sb.Append($"<rect x='{F(X(q.X0))}' y='{F(Y(q.Y1))}' width='{F(q.X1 - q.X0)}' height='{F(q.Y1 - q.Y0)}' fill='{fill}' stroke='#222' stroke-width='4'/>");
        }
        foreach (var l in r.Lines)
            sb.Append($"<line x1='{F(X(l.X0))}' y1='{F(Y(l.Y0))}' x2='{F(X(l.X1))}' y2='{F(Y(l.Y1))}' stroke='{(l.Layer.EndsWith("CHEO") ? "#f2b632" : "#888")}' stroke-width='{(l.Layer.EndsWith("CHEO") ? 14 : 10)}'/>");
        foreach (var p in r.Placements)
        {
            if (p.Block.StartsWith("RL_E_POST_") && int.TryParse(p.Block[10..], out var ph))
                sb.Append($"<rect x='{F(X(p.X - 24))}' y='{F(Y(p.Y + ph + 75))}' width='48' height='{ph + 75}' fill='#3f82e6' stroke='#17335c' stroke-width='3'/>");
            else if (p.Block == "RL_E_BASEJACK_A" || p.Block == "NEM_E_BASEJACK") sb.Append($"<rect x='{F(X(p.X - 18))}' y='{F(Y(p.Y + (p.Block[0] == 'N' ? 500 : 300)))}' width='36' height='{(p.Block[0] == 'N' ? 500 : 300)}' fill='#d0482f'/>");
            else if (p.Block == "RL_E_HEADJACK_A" || p.Block == "NEM_E_UHEAD_500") sb.Append($"<rect x='{F(X(p.X - 18))}' y='{F(Y(p.Y + (p.Block[0] == 'N' ? 551 : 564)))}' width='36' height='{(p.Block[0] == 'N' ? 551 : 564)}' fill='#d0482f'/>");
            else if (p.Block.StartsWith("RL_E_LEDGER_") && int.TryParse(p.Block[12..], out var L))
                sb.Append($"<line x1='{F(X(p.X + 60 - L))}' y1='{F(Y(p.Y))}' x2='{F(X(p.X + 60))}' y2='{F(Y(p.Y))}' stroke='#42c26b' stroke-width='18'/>");
            else if (p.Block.StartsWith("RL_E_BRACE_"))
            {
                int bl = p.Block.EndsWith("SET") ? 1200 : int.Parse(p.Block[11..]);
                double anchor = p.X - (bl == 1200 ? SectionPlanner.SetBraceOffset : 0) * p.ScaleX;
                sb.Append($"<line x1='{F(X(anchor))}' y1='{F(Y(p.Y))}' x2='{F(X(anchor - bl * p.ScaleX))}' y2='{F(Y(p.Y + 1500))}' stroke='#f2b632' stroke-width='14'/>");
            }
        }
        foreach (var d in r.Dims.Where(d => !d.Vertical))
            sb.Append($"<text class='t' x='{F(X((d.X0 + d.X1) / 2))}' y='{F(Y(d.Y0) + 330)}' text-anchor='middle'>{F(d.X1 - d.X0)}</text>");
        var top = r.Rects.Max(q => q.Y1);
        sb.Append($"<text class='t' x='{F(X(r.Rects.Max(q => q.X1)) + 40)}' y='{F(Y(r.Rects.Where(q => q.Kind == "van").Max(q => q.Y0)))}'>+{F(r.Rects.Where(q => q.Kind == "van").Max(q => q.Y0))}</text>");
        sb.Append("</svg>");
        return sb.ToString();
    }
}
