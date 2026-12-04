// ETABS GIẢ LẬP cho module Kingpost (lệnh cầu nối "kingpost-doc").
// MCT_GIA_LAP_KINGPOST = file văn bản mô tả mô hình đã phân tích (đơn vị kN, m), mỗi dòng một bản ghi, phân cách "|":
//   FILE|tên file .EDB          BASE|cao độ đáy          TANG|tên|cao độ (từ dưới lên)
//   DIEM|tên|x|y|z              F|thanh|điểm I|điểm J|tiết diện|label|story|góc
//   TD|tên|loại (I, General…)|vật liệu|T3|T2|Tf|Tw|T2b|Tfb|A|As2|As3|J|I22|I33|S22|S33|Z22|Z33|R22|R33
//   VL|tên|E|Fy|Fu              G|group|thanh1,thanh2,…  CHON|thanh1,…  TH|tổ hợp  LC|load case
//   NL|thanh|tổ hợp|trạm|P|V2|V3|T|M2|M3                  CHUA_PHAN_TICH (nếu có: mô hình chưa chạy)
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace ETABSv1
{
    internal sealed class DuLieuKingpost
    {
        public Dictionary<string, string[]> Nhan = new Dictionary<string, string[]>();          // thanh → [label, story, góc]
        public Dictionary<string, string[]> TietDien = new Dictionary<string, string[]>();      // tên → các trường TD
        public Dictionary<string, double[]> VatLieu = new Dictionary<string, double[]>();       // tên → E, Fy, Fu
        public Dictionary<string, List<string>> Group = new Dictionary<string, List<string>>();
        public Dictionary<string, List<string>> DiemGroup = new Dictionary<string, List<string>>();   // group → các điểm (GP|group|p1,p2)
        public List<string> Chon = new List<string>();
        public Dictionary<string, List<double[]>> NoiLuc = new Dictionary<string, List<double[]>>();  // thanh → [chỉ số tổ hợp, trạm, P, V2, V3, T, M2, M3]
        public List<string> TenToHop = new List<string>();
    }

    internal sealed partial class MoHinh
    {
        public DuLieuKingpost Kp;
        public List<string> TenTang;

        public static MoHinh NapKingpost(string file)
        {
            var m = new MoHinh { DaMo = true, MoiTao = false, SoDiemCu = 0, SoThanhCu = 0, SoVoCu = 0, Kp = new DuLieuKingpost(), TenTang = new List<string>(), DaPhanTich = true };
            double so(string v) => double.Parse(v, CultureInfo.InvariantCulture);
            var tang = new List<(string, double)>();
            foreach (string dong in System.IO.File.ReadAllLines(file))
            {
                if (dong.Length == 0) continue;
                string[] x = dong.Split('|');
                switch (x[0])
                {
                    case "FILE": m.File = x[1]; break;
                    case "BASE": m.CaoDoDay = so(x[1]); break;
                    case "TANG": tang.Add((x[1], so(x[2]))); break;
                    case "DIEM": m.Diem[x[1]] = new[] { so(x[2]), so(x[3]), so(x[4]) }; break;
                    case "F": m.Thanh.Add(new[] { x[1], x[2], x[3], x[4] }); m.TietDienThanh.Add(x[4]); m.Kp.Nhan[x[1]] = new[] { x[5], x[6], x[7] }; break;
                    case "TD": m.Kp.TietDien[x[1]] = x.Skip(2).ToArray(); break;
                    case "VL": m.Kp.VatLieu[x[1]] = new[] { so(x[2]), so(x[3]), so(x[4]) }; m.VatLieu.Add(x[1]); break;
                    case "G": m.Kp.Group[x[1]] = x[2].Split(',').ToList(); break;
                    case "GP": m.Kp.DiemGroup[x[1]] = x[2].Split(',').ToList(); if (!m.Kp.Group.ContainsKey(x[1])) m.Kp.Group[x[1]] = new List<string>(); break;
                    case "CHON": m.Kp.Chon = x[1].Split(',').ToList(); break;
                    case "TH": m.ToHop[x[1]] = new List<string>(); m.Kp.TenToHop.Add(x[1]); break;
                    case "LC": m.Mau.Add(x[1]); m.Kp.TenToHop.Add(x[1]); break;
                    case "CHUA_PHAN_TICH": m.DaPhanTich = false; break;
                    case "NL":
                        if (!m.Kp.NoiLuc.TryGetValue(x[1], out var ds)) m.Kp.NoiLuc[x[1]] = ds = new List<double[]>();
                        ds.Add(new[] { m.Kp.TenToHop.IndexOf(x[2]), so(x[3]), so(x[4]), so(x[5]), so(x[6]), so(x[7]), so(x[8]), so(x[9]) });
                        break;
                }
            }
            foreach (var (ten, z) in tang.OrderBy(t => t.Item2)) { m.TenTang.Add(ten); m.CaoTang.Add(z); }
            return m;
        }
    }

    public partial class wSapModel
    {
        DuLieuKingpost KP => M.Kp ?? throw new NotImplementedException("Mo hinh gia lap khong co du lieu kingpost");
        public cGroup GroupDef { get { _ = M; return this; } }
        public cSelect SelectObj { get { _ = M; return this; } }
        public cLoadCases LoadCases { get { _ = M; return this; } }

        int cGroup.GetNameList(ref int NumberNames, ref string[] MyName) { MyName = KP.Group.Keys.ToArray(); NumberNames = MyName.Length; return 0; }
        int cGroup.GetAssignments(string Name, ref int NumberItems, ref int[] ObjectType, ref string[] ObjectName)
        {
            string khoa = KP.Group.Keys.FirstOrDefault(k => string.Equals(k, Name, StringComparison.OrdinalIgnoreCase));
            if (khoa == null) return 1;
            // trả kèm vài điểm (ObjectType 1) như ETABS thật – cầu nối phải lọc chỉ lấy thanh (2)
            var ten = KP.Group[khoa];
            var diemG = KP.DiemGroup.TryGetValue(khoa, out var dg) ? dg : new List<string>();
            ObjectName = ten.Concat(new[] { "P_LE" }).Concat(diemG).ToArray();
            ObjectType = ten.Select(_ => 2).Concat(new[] { 1 }).Concat(diemG.Select(_ => 1)).ToArray();
            NumberItems = ObjectName.Length;
            return 0;
        }
        int cSelect.GetSelected(ref int NumberItems, ref int[] ObjectType, ref string[] ObjectName)
        {
            ObjectName = KP.Chon.ToArray(); ObjectType = KP.Chon.Select(_ => 2).ToArray(); NumberItems = ObjectName.Length; return 0;
        }
        int cLoadCases.GetNameList(ref int NumberNames, ref string[] MyName) { MyName = M.Mau.ToArray(); NumberNames = MyName.Length; return 0; }

        public int GetLabelFromName(string Name, ref string Label, ref string Story)
        {
            if (!KP.Nhan.TryGetValue(Name, out string[] n)) return 1;
            Label = n[0]; Story = n[1]; return 0;
        }
        public int GetSection(string Name, ref string PropName, ref string SAuto)
        {
            var t = M.Thanh.FirstOrDefault(x => x[0] == Name);
            if (t == null) return 1;
            PropName = t[3]; SAuto = ""; return 0;
        }
        public int GetLocalAxes(string Name, ref double Ang, ref bool Advanced)
        {
            if (!KP.Nhan.TryGetValue(Name, out string[] n)) return 1;
            Ang = double.Parse(n[2], CultureInfo.InvariantCulture); Advanced = false; return 0;
        }

        // đơn vị: số liệu giả lập lưu bằng kN, m – chỉ trả đúng khi đơn vị hiện hành là kN_m_C (như ETABS đổi theo đơn vị)
        double DV(double v, int luyThuaM) => M.DonVi == eUnits.kN_m_C ? v : M.DonVi == eUnits.kN_mm_C ? v * Math.Pow(1000, luyThuaM) : double.NaN;

        public int GetTypeOAPI(string Name, ref eFramePropType PropType)
        {
            if (!KP.TietDien.TryGetValue(Name, out string[] t)) return 1;
            PropType = (eFramePropType)Enum.Parse(typeof(eFramePropType), t[0]); return 0;
        }
        public int GetISection(string Name, ref string FileName, ref string MatProp, ref double T3, ref double T2, ref double Tf, ref double Tw, ref double T2b, ref double Tfb,
                               ref int Color, ref string Notes, ref string GUID)
        {
            if (!KP.TietDien.TryGetValue(Name, out string[] t) || t[0] != "I") return 1;
            double so(int i) => DV(double.Parse(t[i], CultureInfo.InvariantCulture), 1);
            FileName = ""; MatProp = t[1]; T3 = so(2); T2 = so(3); Tf = so(4); Tw = so(5); T2b = so(6); Tfb = so(7); Color = 0; Notes = ""; GUID = "";
            return 0;
        }
        public int GetSectProps(string Name, ref double Area, ref double As2, ref double As3, ref double Torsion, ref double I22, ref double I33, ref double S22, ref double S33,
                                ref double Z22, ref double Z33, ref double R22, ref double R33)
        {
            if (!KP.TietDien.TryGetValue(Name, out string[] t)) return 1;
            double so(int i, int lt) => DV(double.Parse(t[i], CultureInfo.InvariantCulture), lt);
            Area = so(8, 2); As2 = so(9, 2); As3 = so(10, 2); Torsion = so(11, 4); I22 = so(12, 4); I33 = so(13, 4);
            S22 = so(14, 3); S33 = so(15, 3); Z22 = so(16, 3); Z33 = so(17, 3); R22 = so(18, 1); R33 = so(19, 1);
            return 0;
        }
        public int GetRectangle(string Name, ref string FileName, ref string MatProp, ref double T3, ref double T2, ref int Color, ref string Notes, ref string GUID)
        {
            if (!KP.TietDien.TryGetValue(Name, out string[] t) || t[0] != "Rectangular") return 1;
            double so(int i) => DV(double.Parse(t[i], CultureInfo.InvariantCulture), 1);
            FileName = ""; MatProp = t[1]; T3 = so(2); T2 = so(3); Color = 0; Notes = ""; GUID = ""; return 0;
        }
        public int GetOConcrete_1(string Name, ref double Fc, ref bool IsLightweight, ref double FcsFactor, ref int SSType, ref int SSHysType, ref double StrainAtFc,
                                  ref double StrainUltimate, ref double FinalSlope, ref double FrictionAngle, ref double DilatationalAngle, double Temp = 0)
        {   // giả lập: cột Fy của dòng VL chứa fc (kN/m²)
            if (!KP.VatLieu.TryGetValue(Name, out double[] v)) return 1;
            Fc = DV(v[1], -2); IsLightweight = false; FcsFactor = 1; SSType = 1; SSHysType = 1; StrainAtFc = 0.002; StrainUltimate = 0.005; FinalSlope = -0.1; FrictionAngle = 0; DilatationalAngle = 0; return 0;
        }
        public int GetMaterial(string Name, ref string MatProp)
        {
            if (!KP.TietDien.TryGetValue(Name, out string[] t)) return 1;
            MatProp = t[1]; return 0;
        }
        public int GetMPIsotropic(string Name, ref double E, ref double U, ref double A, double Temp = 0)
        {
            if (!KP.VatLieu.TryGetValue(Name, out double[] v)) return 1;
            E = DV(v[0], -2); U = 0.3; A = 1.17e-5; return 0;
        }
        public int GetOSteel_1(string Name, ref double Fy, ref double Fu, ref double EFy, ref double EFu, ref int SSType, ref int SSHysType, ref double StrainAtHardening,
                               ref double StrainAtMaxStress, ref double StrainAtRupture, ref double FinalSlope, double Temp = 0)
        {
            if (!KP.VatLieu.TryGetValue(Name, out double[] v)) return 1;
            Fy = DV(v[1], -2); Fu = DV(v[2], -2); EFy = Fy * 1.1; EFu = Fu * 1.1; SSType = 1; SSHysType = 1;
            StrainAtHardening = 0.02; StrainAtMaxStress = 0.14; StrainAtRupture = 0.2; FinalSlope = -0.1; return 0;
        }
        public int GetCaseStatus(ref int NumberItems, ref string[] CaseName, ref int[] Status)
        {
            CaseName = M.Mau.Count > 0 ? M.Mau.ToArray() : new[] { "Dead" };
            Status = CaseName.Select(_ => M.DaPhanTich ? 4 : 1).ToArray(); NumberItems = CaseName.Length; return 0;
        }

        int KpFrameForce(string Name, eItemTypeElm ItemTypeElm, ref int NumberResults, ref string[] Obj, ref double[] ObjSta, ref string[] Elm, ref double[] ElmSta,
                         ref string[] LoadCase, ref string[] StepType, ref double[] StepNum, ref double[] P, ref double[] V2, ref double[] V3, ref double[] T, ref double[] M2, ref double[] M3)
        {
            if (!M.DaPhanTich || ItemTypeElm != eItemTypeElm.ObjectElm || !M.Thanh.Any(x => x[0] == Name)) return 1;
            var ds = (KP.NoiLuc.TryGetValue(Name, out var x0) ? x0 : new List<double[]>())
                .Where(r => r[0] >= 0 && M.ToHopXuat.Contains(KP.TenToHop[(int)r[0]])).ToList();
            int n = ds.Count;
            NumberResults = n; Obj = new string[n]; ObjSta = new double[n]; Elm = new string[n]; ElmSta = new double[n]; LoadCase = new string[n];
            StepType = new string[n]; StepNum = new double[n]; P = new double[n]; V2 = new double[n]; V3 = new double[n]; T = new double[n]; M2 = new double[n]; M3 = new double[n];
            for (int i = 0; i < n; i++)
            {
                double[] r = ds[i];
                Obj[i] = Name; Elm[i] = Name + "-1"; ObjSta[i] = r[1]; ElmSta[i] = r[1]; LoadCase[i] = KP.TenToHop[(int)r[0]]; StepType[i] = "";
                P[i] = r[2]; V2[i] = r[3]; V3[i] = r[4]; T[i] = r[5]; M2[i] = r[6]; M3[i] = r[7];
            }
            return 0;
        }
    }
}
