using System;
using System.Reflection;
using System.Runtime.InteropServices;

namespace CadToEtabs.Core
{
    /// <summary>Gọi COM kiểu late-binding (không cần ETABSv1.dll lúc build), hỗ trợ tham số ref/out.</summary>
    public static class ComInterop
    {
        [DllImport("ole32.dll")] static extern int CLSIDFromProgID([MarshalAs(UnmanagedType.LPWStr)] string progId, out Guid clsid);
        [DllImport("oleaut32.dll")] static extern int GetActiveObject(ref Guid rclsid, IntPtr pvReserved, [MarshalAs(UnmanagedType.IUnknown)] out object ppunk);

        /// <summary>Lấy đối tượng COM đang chạy (ví dụ ETABS đang mở). Null nếu chưa chạy.</summary>
        public static object GetRunning(string progId)
        {
            if (CLSIDFromProgID(progId, out var clsid) != 0) return null;
            return GetActiveObject(ref clsid, IntPtr.Zero, out var o) == 0 ? o : null;
        }

        public static Action<string> Log = _ => { };

        /// <summary>Gọi phương thức; các chỉ số trong <paramref name="byRef"/> là tham số ref/out, giá trị trả về nằm lại trong args.</summary>
        public static object Invoke(object target, string method, object[] args, params int[] byRef)
        {
            var mods = new ParameterModifier(args.Length);
            foreach (var i in byRef) mods[i] = true;
            try
            {
                var res = target.GetType().InvokeMember(method, BindingFlags.InvokeMethod, null, target, args,
                    new[] { mods }, null, null);
                Log($"{method}({string.Join(", ", args)}) -> {res}");
                return res;
            }
            catch (TargetInvocationException ex)
            {
                Log($"{method} LỖI: {ex.InnerException?.Message}");
                throw new InvalidOperationException($"ETABS API {method}: {ex.InnerException?.Message}", ex.InnerException);
            }
        }

        public static object Get(object target, string property)
            => target.GetType().InvokeMember(property, BindingFlags.GetProperty, null, target, null);

        /// <summary>Gọi hàm ETABS (trả mã int, 0 = OK); ném lỗi nếu khác 0.</summary>
        public static object[] Call(object target, string method, object[] args, params int[] byRef)
        {
            var ret = Invoke(target, method, args, byRef);
            if (ret is int rc && rc != 0)
                throw new InvalidOperationException($"ETABS API {method} trả mã lỗi {rc}.");
            return args;
        }
    }
}
