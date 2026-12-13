using System.Globalization;
namespace CC1Scaffold.Core;

public static class SpanParser
{
    /// <summary>"1200*4,900,600" -> 1200,1200,1200,1200,900,600. Phan cach: dau phay/cham phay/khoang trang.</summary>
    public static List<double> Parse(string? text, out string? error)
    {
        error = null; var r = new List<double>();
        if (string.IsNullOrWhiteSpace(text)) { error = "chua nhap"; return r; }
        foreach (var raw in text.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries))
        {
            var t = raw.Replace('x', '*').Replace('X', '*'); int n = 1; string v = t;
            int i = t.IndexOf('*');
            if (i >= 0)
            {
                v = t[..i];
                if (!int.TryParse(t[(i + 1)..], out n) || n < 1 || n > 200) { error = $"'{raw}'"; return new(); }
            }
            if (!double.TryParse(v, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) || d < 100 || d > 10000) { error = $"'{raw}'"; return new(); }
            for (int k = 0; k < n; k++) r.Add(d);
        }
        if (r.Count == 0) error = "chua nhap";
        return r;
    }
}
