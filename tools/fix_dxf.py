"""Sua loi LibreDWG: INSERT tro toi block an danh '*U' -> doi sang ten '*Un' dung (theo handle block_header trong JSON)."""
import json, ezdxf

def fix(dxf_path, json_path):
    d = ezdxf.readfile(dxf_path)
    j = json.load(open(json_path)); O = j['OBJECTS']
    H = {o['handle'][-1]: o for o in O if o.get('handle')}
    by_handle = {int(b.block_record.dxf.handle, 16): b.name for b in d.blocks}
    layouts = [(b.name, b, int(b.block_record.dxf.handle, 16)) for b in d.blocks]
    bad = 0; fixed = 0
    for name, blk, h in layouts:
        bh = H.get(h)
        if not bh: continue
        jins = [H[r[-1]] for r in (bh.get('entities') or []) if r[-1] in H and H[r[-1]].get('entity') == 'INSERT']
        dins = [e for e in blk if e.dxftype() == 'INSERT']
        if len(jins) != len(dins):
            bad += 1; continue
        for je, de in zip(jins, dins):
            if de.dxf.name == '*U':
                tgt = by_handle.get(je['block_header'][-1])
                if tgt: de.dxf.name = tgt; fixed += 1
    # model space
    ms = d.modelspace()
    bh = [o for o in O if o.get('object') == 'BLOCK_HEADER' and o['name'] == '*Model_Space'][0]
    jins = [H[r[-1]] for r in bh['entities'] if r[-1] in H and H[r[-1]].get('entity') == 'INSERT']
    dins = [e for e in ms if e.dxftype() == 'INSERT']
    if len(jins) == len(dins):
        for je, de in zip(jins, dins):
            if de.dxf.name == '*U':
                tgt = by_handle.get(je['block_header'][-1])
                if tgt: de.dxf.name = tgt; fixed += 1
    else: bad += 1
    return d, fixed, bad
