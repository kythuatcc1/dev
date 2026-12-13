using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using Autodesk.AutoCAD.Colors;

namespace CC1Scaffold.Acad
{
    /// <summary>Nap block tu CC1_Library.dxf (nam canh DLL, thu muc "library") vao ban ve hien hanh.</summary>
    public static class Library
    {
        public static string FindFile()
        {
            string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location)!;
            foreach (var p in new[]
            {
                Path.Combine(dir, "library", "CC1_Library.dxf"),
                Path.Combine(dir, "..", "library", "CC1_Library.dxf"),
                Path.Combine(dir, "CC1_Library.dxf"),
            })
                if (File.Exists(p)) return Path.GetFullPath(p);
            throw new FileNotFoundException("Khong thay CC1_Library.dxf canh CC1Scaffold.dll (thu muc 'library').");
        }

        /// <summary>Tra ve danh sach block chua co trong thu vien.</summary>
        public static string? FindUiDir()
        {
            string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location)!;
            foreach (var p in new[] { Path.Combine(dir, "..", "ui"), Path.Combine(dir, "ui") })
                if (File.Exists(Path.Combine(p, "index.html"))) return Path.GetFullPath(p);
            return null;
        }

        public static List<string> EnsureBlocks(Database db, IEnumerable<string> names)
        {
            var missing = new List<string>();
            var wanted = new List<string>(names);
            using var src = new Database(false, true);
            src.DxfIn(FindFile(), null);
            var ids = new ObjectIdCollection();
            using (var trS = src.TransactionManager.StartTransaction())
            using (var trD = db.TransactionManager.StartTransaction())
            {
                var btS = (BlockTable)trS.GetObject(src.BlockTableId, OpenMode.ForRead);
                var btD = (BlockTable)trD.GetObject(db.BlockTableId, OpenMode.ForRead);
                foreach (var n in wanted)
                {
                    if (btD.Has(n)) continue;
                    if (btS.Has(n)) ids.Add(btS[n]); else missing.Add(n);
                }
                trS.Commit(); trD.Commit();
            }
            if (ids.Count > 0)
            {
                var map = new IdMapping();
                db.WblockCloneObjects(ids, db.BlockTableId, map, DuplicateRecordCloning.Ignore, false);
            }
            return missing;
        }

        public static List<string> AllNames()
        {
            var r = new List<string>();
            using var src = new Database(false, true);
            src.DxfIn(FindFile(), null);
            using var tr = src.TransactionManager.StartTransaction();
            var bt = (BlockTable)tr.GetObject(src.BlockTableId, OpenMode.ForRead);
            foreach (ObjectId id in bt)
            {
                var b = (BlockTableRecord)tr.GetObject(id, OpenMode.ForRead);
                if (!b.IsLayout && !b.IsAnonymous && !b.Name.StartsWith("_")) r.Add(b.Name);
            }
            tr.Commit();
            r.Sort(StringComparer.Ordinal);
            return r;
        }

        /// <summary>Doc Contents/library/cc1_config.json (layer, vat lieu, tai trong). Chua co thi tao file mac dinh.</summary>
        public static string LoadConfig()
        {
            string dir = Path.GetDirectoryName(FindFile())!, path = Path.Combine(dir, "cc1_config.json");
            try
            {
                if (File.Exists(path)) Core.Cc1Config.Set(Core.Cc1Config.Parse(File.ReadAllText(path)));
                else { Core.Cc1Config.Set(new Core.Cc1Config()); File.WriteAllText(path, Core.Cc1Config.Current.ToJson()); }
                return path;
            }
            catch (System.Exception ex) { Core.Cc1Config.Set(new Core.Cc1Config()); return path + " (loi doc, dung mac dinh: " + ex.Message + ")"; }
        }

        /// <summary>Tao layer theo mau chuan CC1 (cc1_config.json); layer la thi mau 7.</summary>
        public static void EnsureLayer(Database db, string name) => EnsureLayer(db, name, Core.CC1Layers.Current.ColorOf(name));

        public static void EnsureLayer(Database db, string name, short aci)
        {
            using var tr = db.TransactionManager.StartTransaction();
            var lt = (LayerTable)tr.GetObject(db.LayerTableId, OpenMode.ForRead);
            if (!lt.Has(name))
            {
                lt.UpgradeOpen();
                var rec = new LayerTableRecord { Name = name, Color = Color.FromColorIndex(ColorMethod.ByAci, aci) };
                lt.Add(rec); tr.AddNewlyCreatedDBObject(rec, true);
            }
            tr.Commit();
        }
    }
}
