using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;

namespace CadToEtabs.Core
{
    /// <summary>
    /// Gọi ETABS API bằng reflection trên ETABSv1.dll của chính bản ETABS đang cài (không cần ETABSv1.dll lúc build).
    /// Hỗ trợ tham số ref/out, tham số tuỳ chọn (tự bù mặc định) và enum (truyền int).
    /// </summary>
    public static class ComInterop
    {
        public static Action<string> Log = _ => { };

        static string Unwrap(Exception ex)
        {
            while (ex is TargetInvocationException t && t.InnerException != null) ex = t.InnerException;
            return ex.GetType().Name + ": " + ex.Message;
        }

        /// <summary>Tìm ETABSv1.dll: theo tiến trình ETABS đang chạy, rồi theo thư mục cài đặt mặc định.</summary>
        public static string FindEtabsDll()
        {
            var env = Environment.GetEnvironmentVariable("ETABSV1_DLL");
            if (!string.IsNullOrEmpty(env) && File.Exists(env)) return env;
            foreach (var p in Process.GetProcessesByName("ETABS"))
            {
                try
                {
                    var f = Path.Combine(Path.GetDirectoryName(p.MainModule.FileName), "ETABSv1.dll");
                    if (File.Exists(f)) return f;
                }
                catch (Exception ex) { Log("Không đọc được đường dẫn tiến trình ETABS: " + ex.Message); }
            }
            foreach (var root in new[] { Environment.GetEnvironmentVariable("ProgramFiles"), @"C:\Program Files" }.Distinct())
            {
                if (string.IsNullOrEmpty(root)) continue;
                var dir = Path.Combine(root, "Computers and Structures");
                if (!Directory.Exists(dir)) continue;
                foreach (var d in Directory.GetDirectories(dir, "ETABS*").OrderByDescending(x => x))
                {
                    var f = Path.Combine(d, "ETABSv1.dll");
                    if (File.Exists(f)) return f;
                }
            }
            return null;
        }

        /// <summary>Lấy đối tượng ETABS (cOAPI) đang chạy qua ETABSv1.Helper.</summary>
        public static object GetEtabsObject()
        {
            var dll = FindEtabsDll();
            if (dll == null) throw new InvalidOperationException(
                "Không tìm thấy ETABSv1.dll. Hãy mở ETABS trước, hoặc đặt biến môi trường ETABSV1_DLL trỏ tới file này.");
            Log("ETABSv1.dll: " + dll);
            var asm = Assembly.LoadFrom(dll);
            var helperType = asm.GetType("ETABSv1.Helper") ?? throw new InvalidOperationException("ETABSv1.dll không có lớp Helper.");
            var helper = Activator.CreateInstance(helperType);
            var obj = Invoke(helper, "GetObject", new object[] { "CSI.ETABS.API.ETABSObject" });
            return obj ?? throw new InvalidOperationException("Không thấy ETABS đang chạy. Hãy mở ETABS và mở mô hình trước.");
        }

        static MethodInfo Find(Type t, string name, int argc)
        {
            var all = t.GetMethods(BindingFlags.Public | BindingFlags.Instance)
                .Concat(t.GetInterfaces().SelectMany(i => i.GetMethods()))
                .Where(m => m.Name == name).ToList();
            var m = all.Where(x => { var ps = x.GetParameters();
                    return ps.Length >= argc && ps.Skip(argc).All(p => p.IsOptional); })
                .OrderBy(x => x.GetParameters().Length).FirstOrDefault();
            if (m == null) throw new MissingMethodException($"{t.Name}.{name} với {argc} tham số");
            return m;
        }

        /// <summary>Gọi phương thức; tham số ref được cập nhật lại ngay trong <paramref name="args"/>.</summary>
        public static object Invoke(object target, string method, object[] args, params int[] byRef)
        {
            try
            {
                var m = Find(target.GetType(), method, args.Length);
                var ps = m.GetParameters();
                var full = new object[ps.Length];
                for (int i = 0; i < ps.Length; i++)
                {
                    if (i >= args.Length) { full[i] = Type.Missing; continue; }
                    var pt = ps[i].ParameterType; if (pt.IsByRef) pt = pt.GetElementType();
                    full[i] = pt.IsEnum && args[i] != null && !pt.IsInstanceOfType(args[i]) ? Enum.ToObject(pt, args[i]) : args[i];
                }
                var res = m.Invoke(target, full);
                for (int i = 0; i < args.Length; i++) args[i] = full[i] is Enum e ? Convert.ToInt32(e) : full[i];
                Log($"{method}({string.Join(", ", args.Select(a => a is Array ar ? $"[{ar.Length}]" : a?.ToString()))}) -> {res}");
                return res;
            }
            catch (Exception ex)
            {
                Log($"{method} LỖI: {Unwrap(ex)}");
                throw new InvalidOperationException($"ETABS API {method}: {Unwrap(ex)}", ex);
            }
        }

        public static object Get(object target, string property)
        {
            try
            {
                var p = target.GetType().GetProperty(property) ??
                    target.GetType().GetInterfaces().Select(i => i.GetProperty(property)).FirstOrDefault(x => x != null);
                if (p == null) throw new MissingMemberException(target.GetType().Name, property);
                return p.GetValue(target);
            }
            catch (Exception ex)
            {
                Log($"get {property} LỖI: {Unwrap(ex)}");
                throw new InvalidOperationException($"ETABS API .{property}: {Unwrap(ex)}", ex);
            }
        }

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
