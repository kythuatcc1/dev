"""Tach thu vien Ringlock / Giao nem -> CC1_Library.dxf (block tinh, ten chuan) + catalog.json
Dung: python3 build_library.py <ring.dxf> <ring.json> <nem.dxf> <nem.json> <out_dir>
(.dxf/.json lay tu DWG bang LibreDWG: dwg2dxf, dwgread -O json)"""
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
import ezdxf
from ezdxf import bbox
from ezdxf.addons import Importer
from ezdxf.entities import factory
from fix_dxf import fix
from catalog_def import CAT

ring_dxf, ring_json, nem_dxf, nem_json, out = sys.argv[1:6]
os.makedirs(out, exist_ok=True)
src = {'ring': fix(ring_dxf, ring_json)[0], 'nem': fix(nem_dxf, nem_json)[0]}
tgt = ezdxf.new('R2013', setup=False)
tgt.header['$INSUNITS'] = 4
tgt.units = 4

rename = {}          # (file, old) -> new
for f, old, new, *_ in CAT: rename[(f, old)] = new

# import tung block (kem block long nhau)
for f in ('ring', 'nem'):
    imp = Importer(src[f], tgt)
    for (ff, old), new in rename.items():
        if ff == f: imp.import_block(old, rename_policy=None) if False else imp.import_block(old)
    imp.finalize()

# doi ten block chinh; block phu (*Un, ten khac) -> _SUBn
name_map = {}
for (f, old), new in rename.items():
    name_map[old] = new
sub = 0
for b in list(tgt.blocks):
    n = b.name
    if n in name_map: continue
    if n.startswith('*U') or n.startswith('*D'):
        sub += 1; name_map[n] = f"_SUB{sub:03d}"
def apply_renames():
    for blk in tgt.blocks:
        for e in blk:
            if e.dxftype() == 'INSERT' and e.dxf.name in name_map:
                e.dxf.name = name_map[e.dxf.name]
apply_renames()
for old, new in name_map.items():
    if old in [b.name for b in tgt.blocks] and old != new:
        tgt.blocks.rename_block(old, new)

# --- giang MB 300: tong hop tu giang 600 (thu vien goc khong co) ---
def make_ledger_0300():
    srcb = tgt.blocks.get('RL_P_LEDGER_0600')
    nb = tgt.blocks.new('RL_P_LEDGER_0300')
    CUT, SHIFT = -270.0, 300.0           # phan dau xa (y < CUT) doi len 300 mm
    for e in srcb:
        c = e.copy()
        if c.dxftype() == 'LINE':
            for att in ('start', 'end'):
                v = c.dxf.get(att)
                if v.y < CUT: c.dxf.set(att, (v.x, v.y + SHIFT, v.z))
        else:
            b2 = bbox.extents([e], fast=True)
            if not b2.has_data: continue
            if b2.extmin.y < CUT < b2.extmax.y:
                raise RuntimeError('entity %s cat qua mat cat' % e.dxftype())
            if b2.extmax.y < CUT: c.translate(0, SHIFT, 0)
        factory.bind(c, tgt)
        nb.add_entity(c)
make_ledger_0300()
CAT.append(("ring", "RL 0.6", "RL_P_LEDGER_0300", "RINGLOCK", "P", "Giang ngang (MB)",
            "TONG HOP: suy ra tu RL_P_LEDGER_0600 (rut ngan 300), can xac nhan", "?"))

# chuan hoa diem chen khung mat bang: tam cot goc trai-duoi (margin = ban kinh dia/cot)
for f, old, new, he, view, loai, note, conf in CAT:
    if new.split('_')[1] == 'P' and 'FRAME' in new:
        blk = tgt.blocks.get(new); bb = bbox.extents(blk, fast=True)
        m = 60 if new.startswith('RL') else 50
        blk.base_point = (round(bb.extmin.x + m), round(bb.extmin.y + m))

# danh muc
cat = []
for f, old, new, he, view, loai, note, conf in CAT:
    blk = tgt.blocks.get(new)
    bb = bbox.extents(blk, fast=True)
    e = {"name": new, "system": he, "view": view, "category": loai,
         "source_file": {"ring": "GianGiaoRinglock.dwg", "nem": "GianGiaoNem.dwg"}[f],
         "source_block": old, "note": note, "confidence": conf,
         "base_point": [round(blk.base_point[0]), round(blk.base_point[1])], "bbox_min": None, "bbox_max": None, "size": None,
         "mass_kg": None, "allowable_load_kN": None}
    if bb.has_data:
        bx, by = e["base_point"]   # bbox tinh quanh diem chen (sau khi tru base_point)
        e["bbox_min"] = [round(bb.extmin.x - bx, 1), round(bb.extmin.y - by, 1)]
        e["bbox_max"] = [round(bb.extmax.x - bx, 1), round(bb.extmax.y - by, 1)]
        e["size"] = [round(bb.size.x, 1), round(bb.size.y, 1)]
    cat.append(e)
json.dump({"units": "mm", "blocks": cat}, open(os.path.join(out, "catalog.json"), "w"), ensure_ascii=False, indent=1)
tgt.saveas(os.path.join(out, "CC1_Library.dxf"))
print("blocks chuan:", len(cat), " block phu:", sub)
