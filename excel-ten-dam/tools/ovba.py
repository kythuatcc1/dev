# -*- coding: utf-8 -*-
"""Gan module VBA vao vbaProject.bin (khong can Excel).

Cach lam ("VBA purging" + them module): moi module chi con ma nguon nen (MS-OVBA 2.4.1),
MODULEOFFSET = 0, _VBA_PROJECT = CC61 FFFF 00 0000 (bo p-code/cache) va xoa __SRP_*;
Office se dich lai tu ma nguon khi mo. Them ban ghi MODULE vao dir, dong Module= vao PROJECT,
ten vao PROJECTwm. Xuat cac stream ra thu muc de node (cfb) ghi lai file OLE.

  python3 ovba.py <vbaProject.bin> <module.bas> <thu_muc_ra>
"""
import json
import os
import struct
import sys

import olefile
from oletools.olevba import decompress_stream


# ------------------------------------------------------------------ nen MS-OVBA
def _copy_token_help(diff):
    bc = 4
    while (1 << bc) < diff:
        bc += 1
    bc = max(bc, 4)
    return bc, (0xFFFF >> bc) + 3


def _compress_chunk(data):
    out = bytearray()
    pos, n = 0, len(data)
    while pos < n:
        flag_pos = len(out)
        out.append(0)
        flag = 0
        for bit in range(8):
            if pos >= n:
                break
            best_len, best_off = 0, 0
            if pos > 0:
                bc, maxlen = _copy_token_help(pos)
                lim = min(maxlen, n - pos)
                for cand in range(pos - 1, -1, -1):
                    l = 0
                    while l < lim and data[cand + l] == data[pos + l]:
                        l += 1
                    if l > best_len:
                        best_len, best_off = l, pos - cand
                        if l == lim:
                            break
            if best_len >= 3:
                bc, _ = _copy_token_help(pos)
                tok = ((best_off - 1) << (16 - bc)) | (best_len - 3)
                out += struct.pack("<H", tok)
                flag |= 1 << bit
                pos += best_len
            else:
                out.append(data[pos])
                pos += 1
        out[flag_pos] = flag
    return bytes(out)


def compress(data):
    res = bytearray(b"\x01")
    for i in range(0, max(len(data), 1), 4096):
        chunk = data[i:i + 4096]
        comp = _compress_chunk(chunk)
        if len(comp) > 4096 or (len(chunk) == 4096 and len(comp) >= 4096):
            assert len(chunk) == 4096, "chunk cuoi khong nen duoc"
            res += struct.pack("<H", 0x3FFF & 0x0FFF | 0x3000)    # raw chunk: flag 0, size 4095
            res += chunk
        else:
            res += struct.pack("<H", ((len(comp) + 2 - 3) & 0x0FFF) | 0x3000 | 0x8000)
            res += comp
    return bytes(res)


# ------------------------------------------------------------------ dir
def parse_dir(d):
    recs, p = [], 0
    while p < len(d):
        rid, size = struct.unpack_from("<HI", d, p)
        p += 6
        if rid == 0x0009:                      # PROJECTVERSION: Reserved(4)=4, Major(4), Minor(2)
            recs.append((rid, size, d[p:p + 6]))
            p += 6
            continue
        recs.append((rid, size, d[p:p + size]))
        p += size
    assert p == len(d), "dir parse lech"
    return recs


def build_dir(recs):
    return b"".join(struct.pack("<HI", rid, size) + data for rid, size, data in recs)


def rec(rid, data):
    return (rid, len(data), data)


def main(bin_path, bas_path, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    ole = olefile.OleFileIO(bin_path)
    dir_raw = bytes(decompress_stream(bytearray(ole.openstream("VBA/dir").read())))
    recs = parse_dir(dir_raw)
    codepage = next(struct.unpack("<H", r[2])[0] for r in recs if r[0] == 0x0003)
    enc = "cp%d" % codepage

    src = open(bas_path, "rb").read().decode("ascii")
    src = src.replace("\r\n", "\n").replace("\n", "\r\n")
    name = None
    for ln in src.split("\r\n"):
        if ln.startswith("Attribute VB_Name"):
            name = ln.split('"')[1]
            break
    assert name

    # module dang co
    mods, i = [], 0
    first_mod = next(k for k, r in enumerate(recs) if r[0] == 0x0019)
    cur = None
    for k, r in enumerate(recs):
        if r[0] == 0x0019:
            cur = {"name": r[2].decode(enc), "start": k}
        elif r[0] == 0x001A and cur is not None:
            cur["stream"] = r[2].decode(enc)
        elif r[0] == 0x0031 and cur is not None:
            cur["off_idx"] = k
            cur["offset"] = struct.unpack("<I", r[2])[0]
        elif r[0] == 0x0021 and cur is not None:
            cur["type"] = "std"
        elif r[0] == 0x0022 and cur is not None:
            cur["type"] = "doc"
        elif r[0] == 0x002B and cur is not None:
            cur["end"] = k
            mods.append(cur)
            cur = None
    if any(m["name"].lower() == name.lower() for m in mods):
        raise SystemExit("Da co module " + name)

    streams = {}
    sources = {}
    for m in mods:
        raw = ole.openstream("VBA/" + m["stream"]).read()
        code = bytes(decompress_stream(bytearray(raw[m["offset"]:])))
        sources[m["name"]] = code
        streams["VBA/" + m["stream"]] = compress(code)
        recs[m["off_idx"]] = rec(0x0031, struct.pack("<I", 0))

    # module moi: copy ban ghi module chuan dau tien, doi ten
    tmpl = next(m for m in mods if m.get("type") == "std")
    new = []
    for r in recs[tmpl["start"]:tmpl["end"] + 1]:
        rid = r[0]
        if rid == 0x0019:
            new.append(rec(rid, name.encode(enc)))
        elif rid == 0x0047:
            new.append(rec(rid, name.encode("utf-16-le")))
        elif rid == 0x001A:
            new.append(rec(rid, name.encode(enc)))
        elif rid == 0x0032:
            new.append(rec(rid, name.encode("utf-16-le")))
        elif rid == 0x001C:
            new.append(rec(rid, b""))
        elif rid == 0x0048:
            new.append(rec(rid, b""))
        elif rid == 0x0031:
            new.append(rec(rid, struct.pack("<I", 0)))
        elif rid == 0x001E:
            new.append(rec(rid, struct.pack("<I", 0)))
        elif rid == 0x002C:
            new.append(rec(rid, struct.pack("<H", 0xFFFF)))
        else:
            new.append(r)
    last_end = mods[-1]["end"]
    recs = recs[:last_end + 1] + new + recs[last_end + 1:]
    ci = next(k for k, r in enumerate(recs) if r[0] == 0x000F)
    cnt = struct.unpack("<H", recs[ci][2])[0]
    assert cnt == len(mods), (cnt, len(mods))
    recs[ci] = rec(0x000F, struct.pack("<H", cnt + 1))
    streams["VBA/dir"] = compress(build_dir(recs))
    streams["VBA/" + name] = compress(src.encode(enc))
    streams["VBA/_VBA_PROJECT"] = bytes([0xCC, 0x61, 0xFF, 0xFF, 0x00, 0x00, 0x00])

    # PROJECT: them Module= sau dong Module/Document cuoi; Workspace
    proj = ole.openstream("PROJECT").read().decode(enc)
    lines = proj.split("\r\n")
    li = max(k for k, l in enumerate(lines) if l.startswith("Module=") or l.startswith("Document="))
    lines.insert(li + 1, "Module=" + name)
    if "[Workspace]" in lines:
        wi = lines.index("[Workspace]")
        j = wi + 1
        while j < len(lines) and lines[j].strip():
            j += 1
        lines.insert(j, name + "=0, 0, 0, 0, C")
    streams["PROJECT"] = "\r\n".join(lines).encode(enc)

    # PROJECTwm: ten MBCS\0 + UTF16\0\0, ket thuc 0x0000
    wm = ole.openstream("PROJECTwm").read()
    assert wm.endswith(b"\x00\x00")
    streams["PROJECTwm"] = wm[:-2] + name.encode(enc) + b"\x00" + name.encode("utf-16-le") + b"\x00\x00" + b"\x00\x00"

    delete = [e for e in ("/".join(x) for x in ole.listdir()) if e.startswith("VBA/__SRP_")]
    man = {"write": {}, "delete": delete}
    for k, v in streams.items():
        fn = os.path.join(out_dir, k.replace("/", "__"))
        open(fn, "wb").write(v)
        man["write"][k] = fn
    json.dump(man, open(os.path.join(out_dir, "manifest.json"), "w"), indent=1)

    # tu kiem: giai nen lai
    assert bytes(decompress_stream(bytearray(streams["VBA/" + name]))) == src.encode(enc)
    for m in mods:
        assert bytes(decompress_stream(bytearray(streams["VBA/" + m["stream"]]))) == sources[m["name"]]
    assert parse_dir(bytes(decompress_stream(bytearray(streams["VBA/dir"])))) == recs
    print("OK: %d module cu + %s, codepage %d, xoa %d __SRP" % (len(mods), name, codepage, len(delete)))


if __name__ == "__main__":
    main(*sys.argv[1:4])
