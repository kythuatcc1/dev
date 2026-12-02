// ETABS GIẢ LẬP cho module Tường vây (lệnh cầu nối "tuong-vay-doc": Pier Forces).
// MCT_GIA_LAP_TUONG = file văn bản mô tả mô hình đã phân tích (kN, m), mỗi dòng một bản ghi, phân cách "|":
//   FILE|tên file .EDB   BASE|cao độ đáy   TANG|tên|cao độ đỉnh (từ dưới lên)   PIER|tên   TH|tên tổ hợp   LC|load case
//   LUC|pier|story|tổ hợp|Top hoặc Bottom|P|V2|V3|T|M2|M3        CHUA_PHAN_TICH (nếu có: mô hình chưa chạy)
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace ETABSv1
{
    internal sealed class DuLieuTuongVay
    {
        public List<string> Pier = new List<string>();
        public List<string[]> Luc = new List<string[]>();
    }

    internal sealed partial class MoHinh
    {
        public DuLieuTuongVay Tv;

        public static MoHinh NapTuongVay(string file)
        {
            var m = new MoHinh { DaMo = true, MoiTao = false, SoDiemCu = 0, SoThanhCu = 0, SoVoCu = 0, Tv = new DuLieuTuongVay(), TenTang = new List<string>(), DaPhanTich = true };
            var tang = new List<(string, double)>();
            foreach (string dong in System.IO.File.ReadAllLines(file))
            {
                if (dong.Length == 0) continue;
                string[] x = dong.Split('|');
                switch (x[0])
                {
                    case "FILE": m.File = x[1]; break;
                    case "BASE": m.CaoDoDay = double.Parse(x[1], CultureInfo.InvariantCulture); break;
                    case "TANG": tang.Add((x[1], double.Parse(x[2], CultureInfo.InvariantCulture))); break;
                    case "PIER": m.Tv.Pier.Add(x[1]); break;
                    case "TH": m.ToHop[x[1]] = new List<string>(); break;
                    case "LC": m.Mau.Add(x[1]); break;
                    case "CHUA_PHAN_TICH": m.DaPhanTich = false; break;
                    case "LUC": m.Tv.Luc.Add(x.Skip(1).ToArray()); break;
                }
            }
            foreach (var (ten, z) in tang.OrderBy(t => t.Item2)) { m.TenTang.Add(ten); m.CaoTang.Add(z); }
            return m;
        }
    }

    public partial class wSapModel
    {
        public cPierLabel PierLabel { get { _ = M; return this; } }
        int cPierLabel.GetNameList(ref int NumberNames, ref string[] MyName)
        {
            if (M.Tv == null) return 1;
            MyName = M.Tv.Pier.ToArray(); NumberNames = MyName.Length; return 0;
        }
        public int PierForce(ref int NumberResults, ref string[] StoryName, ref string[] PierName, ref string[] LoadCase, ref string[] Location, ref double[] P, ref double[] V2,
                             ref double[] V3, ref double[] T, ref double[] M2, ref double[] M3)
        {
            if (M.Tv == null || !M.DaPhanTich) return 1;
            var ds = M.Tv.Luc.Where(r => M.ToHopXuat.Contains(r[2])).ToList();
            int n = ds.Count;
            NumberResults = n; StoryName = new string[n]; PierName = new string[n]; LoadCase = new string[n]; Location = new string[n];
            P = new double[n]; V2 = new double[n]; V3 = new double[n]; T = new double[n]; M2 = new double[n]; M3 = new double[n];
            double d(string v) => double.Parse(v, CultureInfo.InvariantCulture);
            for (int i = 0; i < n; i++)
            {
                var r = ds[i];
                PierName[i] = r[0]; StoryName[i] = r[1]; LoadCase[i] = r[2]; Location[i] = r[3];
                P[i] = d(r[4]); V2[i] = d(r[5]); V3[i] = d(r[6]); T[i] = d(r[7]); M2[i] = d(r[8]); M3[i] = d(r[9]);
            }
            return 0;
        }
    }
}
