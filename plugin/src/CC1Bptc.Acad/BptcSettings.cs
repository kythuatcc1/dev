using System;
using System.IO;
using System.Text.Json;
using CC1Scaffold.Core;
using CC1Scaffold.Core.Bptc;

namespace CC1Bptc.Acad
{
    /// <summary>Thong so tren bang lenh (luu lai giua cac lan mo AutoCAD).</summary>
    public class SystemParams
    {
        public int PitchX { get; set; } = 1200;
        public int PitchY { get; set; } = 1200;
        public double EdgeOffset { get; set; } = 450;
        public bool AutoAngle { get; set; } = true;
        public int BlockX { get; set; } = 4;
        public int BlockY { get; set; } = 4;
        public int WalkBays { get; set; } = 1;
        public bool PrimaryAlongX { get; set; } = true;
        public bool DrawSecondary { get; set; } = true;
        public int BeamAcross { get; set; } = 600;
        public int BeamAlong { get; set; } = 1200;
        public double BeamEnd { get; set; } = 200;
    }

    public class BptcSettings
    {
        public double SlabThickness { get; set; } = 200;
        public double FloorHeight { get; set; } = 3700;     // khi o san/dam khong nam trong zone nao
        public string BeamSize { get; set; } = "300x700";
        public SystemParams Ringlock { get; set; } = new();
        public SystemParams Wedge { get; set; } = new() { BeamAcross = 800 };
        public double PrimaryW { get; set; } = 50;
        public double PrimaryH { get; set; } = 100;
        public double SecondaryW { get; set; } = 50;
        public double SecondaryH { get; set; } = 100;
        public double SecondarySpacing { get; set; } = 300;
        public double PlyThickness { get; set; } = 18;
        public double Overhang { get; set; } = 300;
        public int MaxLedgerStep { get; set; } = 1500;

        public static BptcSettings Current { get; private set; } = Load();
        static string PathOf() => System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "CC1BPTC", "settings.json");
        static BptcSettings Load()
        {
            try { var p = PathOf(); if (File.Exists(p)) return JsonSerializer.Deserialize<BptcSettings>(File.ReadAllText(p)) ?? new(); } catch { }
            return new();
        }
        public static void Save()
        {
            try { var p = PathOf(); Directory.CreateDirectory(System.IO.Path.GetDirectoryName(p)!); File.WriteAllText(p, JsonSerializer.Serialize(Current, new JsonSerializerOptions { WriteIndented = true })); } catch { }
        }

        public SystemParams Of(ScaffoldSystem s) => s == ScaffoldSystem.Wedge ? Wedge : Ringlock;

        public SectionOptions Section() => new SectionOptions
        {
            PrimaryW = PrimaryW, PrimaryH = PrimaryH, SecondaryW = SecondaryW, SecondaryH = SecondaryH, SecondarySpacing = SecondarySpacing,
            PlyThickness = PlyThickness, Overhang = Overhang, MaxLedgerStep = MaxLedgerStep,
        };

        public LayoutOptions Layout(ScaffoldSystem s)
        {
            var p = Of(s);
            return new LayoutOptions
            {
                System = s, PitchX = p.PitchX, PitchY = p.PitchY, EdgeOffset = p.EdgeOffset, AngleDeg = p.AutoAngle ? null : 0,
                BlockX = p.BlockX, BlockY = p.BlockY, WalkBays = p.WalkBays, PrimaryAlongX = p.PrimaryAlongX, DrawSecondary = p.DrawSecondary,
                BeamAcross = p.BeamAcross, BeamAlong = p.BeamAlong, BeamEnd = p.BeamEnd, Section = Section(),
            };
        }
    }
}
