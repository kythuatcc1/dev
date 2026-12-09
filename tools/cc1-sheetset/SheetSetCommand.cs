// Lệnh CC1TAOSS: tạo Sheet Set (.dst) bên trong AutoCAD / accoreconsole.
// Đọc sheetset.json nằm cùng thư mục với DLL. Gọi API AcSm (COM) qua các interface của
// assembly interop Interop.ACSMCOMPONENTS*Lib.dll (tạo từ AcSmComponents*.tlb, cũng nằm cùng thư mục)
// bằng reflection, nên không phụ thuộc kiểu cụ thể của từng hàm.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Text.Json;
using Autodesk.AutoCAD.Runtime;
using CoreApp = Autodesk.AutoCAD.ApplicationServices.Core.Application;

[assembly: CommandClass(typeof(Cc1SheetSet.Commands))]

namespace Cc1SheetSet
{
    public class Commands
    {
        static string logFile;
        static string dir;

        static void Log(string m)
        {
            try { if (logFile != null) File.AppendAllText(logFile, m + Environment.NewLine, new UTF8Encoding(false)); } catch { }
            try { CoreApp.DocumentManager.MdiActiveDocument?.Editor.WriteMessage("\n[CC1SS] " + m); } catch { }
        }

        [CommandMethod("CC1TAOSS")]
        public void TaoSheetSet()
        {
            dir = Path.GetDirectoryName(typeof(Commands).Assembly.Location);
            string cfgFile = Path.Combine(dir, "sheetset.json");
            string doneFile = Path.Combine(dir, "sheetset.done");
            try { File.Delete(doneFile); } catch { }
            JsonElement cfg;
            try
            {
                cfg = JsonDocument.Parse(File.ReadAllText(cfgFile, Encoding.UTF8).TrimStart('﻿')).RootElement;
                logFile = Str(cfg, "log");
                if (string.IsNullOrEmpty(logFile)) logFile = Path.Combine(dir, "sheetset.log");
            }
            catch (System.Exception e)
            {
                logFile = Path.Combine(dir, "sheetset.log");
                Log("LOI doc " + cfgFile + ": " + e.Message);
                return;
            }
            bool ok = false;
            try { ok = new Builder(cfg).Run(); }
            catch (System.Exception e) { Log("LOI: " + e); }
            string dst = Str(cfg, "dst");
            if (ok && File.Exists(dst)) { Log("XONG"); File.WriteAllText(doneFile, "OK"); }
            else Log("LOI: khong tao duoc Sheet Set.");
        }

        internal static string Str(JsonElement e, string k)
        {
            return e.ValueKind == JsonValueKind.Object && e.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : "";
        }

        class Builder
        {
            readonly JsonElement cfg;
            string ver;
            List<Type> ifaces;
            public Builder(JsonElement c) { cfg = c; }

            // ---------------------------------------------------------- COM
            object New(string cls)
            {
                Type t = Type.GetTypeFromProgID("AcSmComponents." + cls + ver, false);
                if (t == null) throw new System.Exception("Khong co ProgID AcSmComponents." + cls + ver);
                return Activator.CreateInstance(t);
            }

            object C(object o, string m, params object[] a)
            {
                if (o == null) throw new System.Exception("Doi tuong rong khi goi " + m);
                System.Exception last = null;
                foreach (Type t in ifaces)
                {
                    foreach (MethodInfo mi in t.GetMethods())
                    {
                        if (mi.Name != m) continue;
                        ParameterInfo[] ps = mi.GetParameters();
                        if (ps.Length != a.Length) continue;
                        if (!t.IsInstanceOfType(o)) break;
                        object[] args = new object[a.Length];
                        for (int i = 0; i < a.Length; i++)
                        {
                            Type pt = ps[i].ParameterType;
                            object v = a[i];
                            if (v != null && pt.IsEnum && !(v is Enum)) v = Enum.ToObject(pt, v);
                            else if (v is IConvertible && pt.IsPrimitive && pt != v.GetType()) v = Convert.ChangeType(v, pt);
                            args[i] = v;
                        }
                        try { return mi.Invoke(o, args); }
                        catch (TargetInvocationException e) { throw e.InnerException ?? e; }
                        catch (ArgumentException e) { last = e; }
                    }
                }
                throw new System.Exception("Khong goi duoc " + m + (last != null ? ": " + last.Message : " (khong tim thay ham)"));
            }

            void SetProp(object owner, string key, string val, int flag)
            {
                object bag = C(owner, "GetCustomPropertyBag");
                object pv = New("AcSmCustomPropertyValue");
                C(pv, "InitNew", owner);
                C(pv, "SetFlags", flag);
                C(pv, "SetValue", val);
                C(bag, "SetProperty", key, pv);
            }

            // ---------------------------------------------------------- chuan bi
            void Init()
            {
                for (int v = 60; v >= 18 && ver == null; v--)
                    if (Type.GetTypeFromProgID("AcSmComponents.AcSmSheetSetMgr." + v, false) != null) ver = "." + v;
                if (ver == null && Type.GetTypeFromProgID("AcSmComponents.AcSmSheetSetMgr", false) != null) ver = "";
                if (ver == null) throw new System.Exception("Khong tim thay ProgID AcSmComponents.AcSmSheetSetMgr");
                Log("ProgID: AcSmComponents.AcSmSheetSetMgr" + ver);

                string interop = Directory.GetFiles(dir, "Interop.ACSMCOMPONENTS*Lib.dll").OrderByDescending(f => f).FirstOrDefault();
                if (interop == null) throw new System.Exception("Khong thay Interop.ACSMCOMPONENTS*Lib.dll trong " + dir);
                AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
                {
                    string f = Path.Combine(dir, new AssemblyName(e.Name).Name + ".dll");
                    return File.Exists(f) ? Assembly.LoadFrom(f) : null;
                };
                Assembly asm = Assembly.LoadFrom(interop);
                Type[] types;
                try { types = asm.GetTypes(); }
                catch (ReflectionTypeLoadException e) { types = e.Types.Where(t => t != null).ToArray(); }
                ifaces = types.Where(t => t.IsInterface && t.Name.StartsWith("IAcSm") && !t.Name.Contains("_Internal")).ToList();
                ifaces.AddRange(types.Where(t => t.IsInterface && !ifaces.Contains(t)));
                Log("Interop: " + Path.GetFileName(interop) + " (" + ifaces.Count + " interface)");
            }

            // ---------------------------------------------------------- tao
            public bool Run()
            {
                Init();
                string dst = Str(cfg, "dst"), name = Str(cfg, "name"), desc = Str(cfg, "desc");
                Log("Tao CSDL: " + dst);
                if (File.Exists(dst)) File.Delete(dst);
                string step = "AcSmSheetSetMgr";
                object mgr = null, db = null;
                bool ok = false;
                try
                {
                    mgr = New("AcSmSheetSetMgr");
                    step = "CreateDatabase";
                    db = C(mgr, "CreateDatabase", dst, "", true);
                    step = "LockDb";
                    C(db, "LockDb", db);
                    step = "GetSheetSet";
                    object ss = C(db, "GetSheetSet");
                    step = "SetName/SetDesc";
                    C(ss, "SetName", name);
                    C(ss, "SetDesc", desc);
                    Log("  Sheet Set: " + name);

                    if (cfg.TryGetProperty("props", out var props))
                        foreach (var p in props.EnumerateArray())
                        {
                            string k = Str(p, "key"), v = Str(p, "value");
                            try { SetProp(ss, k, v, 1); Log("  thuoc tinh du an [" + k + "] = " + v); }
                            catch (System.Exception e) { Log("  CANH BAO: thuoc tinh du an [" + k + "]: " + e.Message); }
                        }

                    var sheets = cfg.GetProperty("sheets").EnumerateArray().ToList();
                    // khai bao truoc cac thuoc tinh cua tung to (flag 2) o cap sheet set
                    var keys = new List<string>();
                    foreach (var sh in sheets)
                        if (sh.TryGetProperty("props", out var sp))
                            foreach (var p in sp.EnumerateArray()) { string k = Str(p, "key"); if (k != "" && !keys.Contains(k)) keys.Add(k); }
                    foreach (string k in keys)
                    {
                        try { SetProp(ss, k, "", 2); } catch (System.Exception e) { Log("  CANH BAO: khai bao thuoc tinh to [" + k + "]: " + e.Message); }
                    }

                    var subs = new Dictionary<string, object>();
                    int n = 0;
                    foreach (var sh in sheets)
                    {
                        string subName = Str(sh, "subset"), layout = Str(sh, "layout"), sdesc = Str(sh, "desc");
                        step = "CreateSubset [" + subName + "]";
                        if (!subs.TryGetValue(subName, out object sub))
                        {
                            sub = C(ss, "CreateSubset", subName, Str(sh, "subsetDesc"));
                            subs[subName] = sub;
                            Log("  Subset [" + subName + "]");
                        }
                        step = "Layout [" + layout + "]";
                        object r = New("AcSmAcDbLayoutReference");
                        C(r, "InitNew", sub);
                        C(r, "SetFileName", Str(sh, "dwg"));
                        C(r, "SetName", layout);
                        step = "ImportSheet [" + layout + "]";
                        object sheet;
                        try
                        {
                            sheet = C(sub, "ImportSheet", r);
                            step = "InsertComponent [" + layout + "]";
                            C(sub, "InsertComponent", sheet, null);
                        }
                        catch (System.Exception e)
                        {
                            Log("  ImportSheet loi (" + e.Message + ") -> AddNewSheet + SetLayout");
                            step = "AddNewSheet [" + layout + "]";
                            sheet = C(sub, "AddNewSheet", layout, sdesc);
                            C(sub, "InsertComponent", sheet, null);
                            step = "SetLayout [" + layout + "]";
                            C(sheet, "SetLayout", r);
                        }
                        step = "SetNumber/SetTitle [" + layout + "]";
                        C(sheet, "SetNumber", Str(sh, "number"));
                        C(sheet, "SetTitle", Str(sh, "title"));
                        try { C(sheet, "SetDesc", sdesc); } catch (System.Exception e) { Log("  CANH BAO: SetDesc: " + e.Message); }
                        if (sh.TryGetProperty("props", out var sp))
                            foreach (var p in sp.EnumerateArray())
                            {
                                string k = Str(p, "key");
                                if (k == "") continue;
                                try { SetProp(sheet, k, Str(p, "value"), 2); } catch (System.Exception e) { Log("  CANH BAO: thuoc tinh to [" + k + "]: " + e.Message); }
                            }
                        n++;
                        Log("  To " + Str(sh, "number") + " | " + Str(sh, "title"));
                    }
                    ok = true;
                    Log("  Da them " + n + " to.");
                }
                catch (System.Exception e)
                {
                    Log("  LOI o buoc [" + step + "]: " + e.GetType().Name + ": " + e.Message);
                }
                finally
                {
                    if (db != null)
                    {
                        try { C(db, "UnlockDb", db, ok); } catch (System.Exception e) { Log("  (UnlockDb: " + e.Message + ")"); }
                        try { C(mgr, "Close", db); } catch (System.Exception e) { Log("  (Close: " + e.Message + ")"); }
                    }
                }
                return ok;
            }
        }
    }
}
