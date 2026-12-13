using System.Text.Json;
using System.Text.Json.Serialization;
namespace CC1Scaffold.Core;

public enum ScaffoldSystem { Ringlock, Wedge }

/// <summary>Mot layer CAD: ten + mau ACI.</summary>
public record LayerDef(string Name, short Color);

/// <summary>
/// Layer theo chuan CC1. Mac dinh lay dung ten va mau cac layer "!CC1 ..." co san trong cac file thu vien anh gui
/// (GianGiaoRinglock.dwg, GianGiaoNem.dwg). Sua duoc trong Contents/library/cc1_config.json, khong can build lai.
/// </summary>
public record CC1Layers
{
    public LayerDef VatTu { get; init; } = new("!CC1 VAT TU - 20", 20);      // cau kien giao (cot, giang, jack, cheo), xa go, van
    public LayerDef Shoring { get; init; } = new("!CC1 SHORING", 20);        // nut / cay chong tren mat bang
    public LayerDef NetThay { get; init; } = new("!CC1 NET THAY", 2);        // bien san, be tong, nen
    public LayerDef NetKhuat { get; init; } = new("!CC1 NET KHUAT", 5);      // xa go chinh tren mat bang (nam duoi san)
    public LayerDef NetManh { get; init; } = new("!CC1 NET MANH", 250);      // kich thuoc, chu, ghi chu
    public LayerDef Truc { get; init; } = new("!CC1 TRUC", 250);             // truc luoi
    public LayerDef Hatch { get; init; } = new("!CC1 HATCH", 9);             // hatch be tong
    public LayerDef KiemTra { get; init; } = new("!CC1 KIEM TRA", 3);        // nhan ket qua kiem tra (mau tung chu: xanh dat, do khong dat)

    public IEnumerable<LayerDef> All() => new[] { VatTu, Shoring, NetThay, NetKhuat, NetManh, Truc, Hatch, KiemTra };
    public short ColorOf(string name) => All().FirstOrDefault(l => l.Name == name)?.Color ?? 7;

    /// <summary>Ban mac dinh dung chung cho Core (thay bang Load() khi co file cau hinh).</summary>
    public static CC1Layers Current { get; set; } = new();
}

/// <summary>Thong so ong thep cay chong de tinh on dinh.</summary>
public record TubeSpec
{
    public string Name { get; init; } = "";
    public double D { get; init; }            // mm, duong kinh ngoai
    public double T { get; init; }            // mm, chieu day
    public double F { get; init; }            // MPa, cuong do tinh toan
    public double E { get; init; } = 2.06e5;  // MPa
    public double AllowableCatalog { get; init; }  // kN, suc chiu tai cho phep theo catalogue (0 = chua co)
    [JsonIgnore] public double A => Math.PI / 4 * (D * D - (D - 2 * T) * (D - 2 * T));
    [JsonIgnore] public double R => Math.Sqrt(D * D + (D - 2 * T) * (D - 2 * T)) / 4;
}

/// <summary>Tai trong va he so (mac dinh theo TCVN 4453:1995 phu luc A). Don vi kN, m.</summary>
public record LoadSpec
{
    public double ConcreteGamma { get; init; } = 25;     // kN/m3 (be tong cot thep)
    public double ConcreteFactor { get; init; } = 1.2;
    public double Formwork { get; init; } = 0.4;         // kN/m2: van 18 + xa go chinh/phu
    public double FormworkFactor { get; init; } = 1.1;
    public double LivePeople { get; init; } = 2.5;       // kN/m2: nguoi + phuong tien thi cong
    public double LivePour { get; init; } = 4.0;         // kN/m2: do be tong bang bom (lon hon dam rung 2.0)
    public double LiveFactor { get; init; } = 1.3;
    public double ScaffoldSelf { get; init; } = 0.15;    // kN/m chieu cao, moi cay chong (gom giang, cheo)
    public double ScaffoldFactor { get; init; } = 1.1;
    public double EdgeTributary { get; init; } = 300;    // mm: phan san ngoai cay chong bien (tu cot bien den mep san)
}

public record CheckSpec
{
    public TubeSpec Ringlock { get; init; } = new() { Name = "Ringlock D48.3x3.2 Q345", D = 48.3, T = 3.2, F = 300 };
    public TubeSpec Wedge { get; init; } = new() { Name = "Giao nem D49x2.0 Q235", D = 49, T = 2.0, F = 210 };
    public double GammaC { get; init; } = 0.9;           // he so dieu kien lam viec
    public double Eta15 { get; init; } = 1.2;            // he so chieu dai tinh toan khi buoc giang 1,5 m (JGJ 231-2010)
    public double Eta10 { get; init; } = 1.6;            // ... khi buoc giang 0,5 m / 1,0 m
    public double K { get; init; } = 0.7;                // he so doan cong xon dau (JGJ 231-2010)
    public double MaxTopExtension { get; init; } = 650;  // mm, doan dau jack tu giang tren cung
    public double LambdaMax { get; init; } = 150;
    public LoadSpec Loads { get; init; } = new();
}

public record Cc1Config
{
    public CC1Layers Layers { get; init; } = new();
    public CheckSpec Check { get; init; } = new();
    public int BraceEveryBay { get; init; } = 3;         // giang cheo: cu N nhip dat 1 nhip
    public int BraceEveryLine { get; init; } = 3;        // giang cheo: cac hang bien + cu N hang ben trong
    public double FormOverhang { get; init; } = 300;     // van/xa go nhon ra ngoai cay chong bien

    static readonly JsonSerializerOptions Opt = new() { WriteIndented = true, PropertyNameCaseInsensitive = true, ReadCommentHandling = JsonCommentHandling.Skip, AllowTrailingCommas = true };
    public static Cc1Config Parse(string json) => JsonSerializer.Deserialize<Cc1Config>(json, Opt) ?? new();
    public string ToJson() => JsonSerializer.Serialize(this, Opt);

    public static Cc1Config Current { get; private set; } = new();
    public static void Set(Cc1Config c) { Current = c; CC1Layers.Current = c.Layers; }
}
