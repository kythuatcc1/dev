using CadToEtabs.Core;
using Xunit;

public enum eMat { All = 0, Concrete = 2 }
public enum eUnits { kN_m_C = 6 }

public class FakeApi
{
    public int GetNameList(ref int n, ref string[] names, eMat t = eMat.All) { n = 2; names = new[] { "4000Psi", "A615Gr60" }; return 0; }
    public int SetPresentUnits(eUnits u) => (int)u == 6 ? 0 : 1;
    public int AddByCoord(double x, double y, double z, double x2, double y2, double z2, ref string name, string prop = "Default", string user = "", string cs = "Global")
    { name = "7"; return 0; }
    public int Fail() => 5;
}

public class ComInteropTests
{
    [Fact]
    public void Tham_so_ref_tuy_chon_va_enum_hoat_dong()
    {
        var api = new FakeApi();
        var a = new object[] { 0, new string[0] };
        ComInterop.Call(api, "GetNameList", a, 0, 1);
        Assert.Equal(new[] { "4000Psi", "A615Gr60" }, (string[])a[1]);
        ComInterop.Call(api, "SetPresentUnits", new object[] { 6 });
        var b = new object[] { 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, "", "C400x800", "", "Global" };
        ComInterop.Call(api, "AddByCoord", b, 6);
        Assert.Equal("7", (string)b[6]);
        var c = new object[] { 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, "" }; // thiếu tham số tuỳ chọn
        ComInterop.Call(api, "AddByCoord", c, 6);
        Assert.Equal("7", (string)c[6]);
        Assert.Throws<System.InvalidOperationException>(() => ComInterop.Call(api, "Fail", new object[0]));
    }
}
