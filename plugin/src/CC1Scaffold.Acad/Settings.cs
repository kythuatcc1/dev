using CC1Scaffold.Core;
namespace CC1Scaffold.Acad
{
    /// <summary>Thong so dung chung giua bang cong cu va cac lenh.</summary>
    public static class Settings
    {
        public static string Spans = "1200*4";
        public static double SoffitHeight = 3500, SlabThickness = 200, PlyThickness = 18;
        public static double PrimaryW = 50, PrimaryH = 100, SecondaryW = 50, SecondaryH = 100, SecondarySpacing = 300;
        public static readonly System.Collections.Generic.List<(string Name, UiParams P)> PendingRows = new();
        public static double RowGap = 1500; public static bool RowVertical;
        public static int MaxLedgerStep = 1500;
        public static bool PrimaryPerpendicular = false;
        public static bool Wedge = false;
        public static int BraceEvery = 3;

        public static void ApplyFrom(UiParams u)
        {
            Spans = u.Spans; SoffitHeight = u.SoffitHeight; SlabThickness = u.SlabThickness; PlyThickness = u.PlyThickness;
            PrimaryW = u.PrimaryW; PrimaryH = u.PrimaryH; SecondaryW = u.SecondaryW; SecondaryH = u.SecondaryH;
            SecondarySpacing = u.SecondarySpacing; MaxLedgerStep = u.MaxLedgerStep; PrimaryPerpendicular = u.PrimaryPerpendicular; Wedge = u.Wedge; BraceEvery = u.BraceEvery;
        }

        public static SectionOptions ToSectionOptions() => new SectionOptions
        {
            SoffitHeight = SoffitHeight, SlabThickness = SlabThickness, PlyThickness = PlyThickness,
            PrimaryW = PrimaryW, PrimaryH = PrimaryH, SecondaryW = SecondaryW, SecondaryH = SecondaryH,
            SecondarySpacing = SecondarySpacing, MaxLedgerStep = MaxLedgerStep, PrimaryPerpendicular = PrimaryPerpendicular, Wedge = Wedge, BraceEvery = BraceEvery,
        };
    }
}
