"""Trích số liệu từ file Excel kingpost CC1 để ghim test đối chiếu.

Cách chạy (từ thư mục kingpost):
    python3 -I tools/trich-du-lieu-excel.py <duong-dan>/<file-kingpost>.xlsm

Sinh ra:
    js/data/he-so-phi-e.js       bảng φe (sheet "Hệ số phi" – Bảng D.3 TCVN 5575:2024, đã có hàng/cột chặn biên)
    tests/excel-tham-chieu.json  số liệu đầu vào + kết quả Excel đã tính sẵn (chỉ số liệu, không có tên dự án)

File Excel KHÔNG đưa vào Git (kho công khai, file có thông tin dự án / chủ đầu tư).
"""
import json
import os
import re
import sys
import warnings

import openpyxl

warnings.filterwarnings('ignore')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def so(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def main(path):
    wf = openpyxl.load_workbook(path, data_only=False)
    wv = openpyxl.load_workbook(path, data_only=True)
    kt, ktf = wv['Kiem tra'], wf['Kiem tra']
    ts = wv['Thong so tinh toan']
    nl = wv['Noi luc']
    td = wv['Tiet dien']
    th = wv['TH giai doan']
    phi = wv['Hệ số phi']

    # ---- bảng φe (A4:AC26): hàng 1 = mef, cột 1 = λ̄, giá trị ‰ -------------------------
    bang = [[(c if c is not None else 0) for c in r]
            for r in phi.iter_rows(min_row=4, max_row=26, min_col=1, max_col=29, values_only=True)]
    js = ('// Bảng φe – hệ số ổn định khi nén lệch tâm (Bảng D.3 Phụ lục D TCVN 5575:2024),\n'
          '// trích từ sheet "Hệ số phi" file Excel kingpost CC1 (tools/trich-du-lieu-excel.py).\n'
          '// Hàng 0 = mef (cột 0 bỏ trống), cột 0 = độ mảnh quy ước λ̄; giá trị tính bằng ‰.\n'
          '// Hàng/cột đầu và cuối (1e-7, 1e12) là giá trị chặn biên có sẵn trong Excel.\n'
          '(function (KP) {\n  \'use strict\';\n  KP.data = KP.data || {};\n  KP.data.bangPhiE = ' +
          json.dumps(bang) + ';\n})(globalThis.KP = globalThis.KP || {});\n')
    with open(os.path.join(ROOT, 'js', 'data', 'he-so-phi-e.js'), 'w', encoding='utf-8') as f:
        f.write(js)

    ref = {}
    ref['vatLieu'] = {
        'E': kt['F11'].value, 'fy': kt['F12'].value, 'gammaM': kt['F13'].value,
        'gammaC': kt['N11'].value, 'mLechTam': kt['N12'].value, 'n': kt['N13'].value,
        'lamC': kt['V11'].value, 'phiC': kt['V12'].value, 'f': kt['F14'].value,
    }

    # ---- bảng tiết diện (Kiem tra B21:S41) -------------------------------------------------
    cols = ['H', 'B', 'tw', 'tf', 'Af', 'Aw', 'A', 'AfAw', 'Jx', 'Jy', 'Wx', 'Wy', 'ix', 'iy']
    tiet = []
    for r in range(21, 42):
        ten = kt.cell(r, 2).value
        if not ten or so(kt.cell(r, 5).value) is None:
            continue
        d = {'ten': str(ten), 'quyCach': ktf.cell(r, 3).value, 'dong': r}
        for i, c in enumerate(cols):
            d[c] = kt.cell(r, 5 + i).value
        # ô nhập tay (không phải công thức) ở các cột đặc trưng
        d['nhapTay'] = [c for i, c in enumerate(cols)
                        if i >= 4 and not (isinstance(ktf.cell(r, 5 + i).value, str)
                                           and ktf.cell(r, 5 + i).value.startswith('='))]
        tiet.append(d)
    ref['tietDien'] = tiet

    # ---- thông số: khối A (cao độ), C (địa chất), D, F, G -----------------------------------
    ref['khoiA'] = {
        'tang': [{'ten': ts.cell(r, 1).value, 'cote': so(ts.cell(r, 2).value), 'hDam': so(ts.cell(r, 3).value),
                  'daoThem': so(ts.cell(r, 5).value)} for r in range(8, 14)],
        'cotMatDat': ts['B14'].value,
        'dayDai': [so(ts.cell(r, 36).value) for r in range(4, 8) if so(ts.cell(r, 36).value) is not None],
        'betongLot': ts['AJ8'].value,
        'tietDienKP': ts['B17'].value, 'E_kNm2': ts['B18'].value, 'Ix': ts['B19'].value, 'Iy': ts['B20'].value,
        'dX': ts['B21'].value, 'dY': ts['B22'].value, 'bpX': ts['B24'].value, 'bpY': ts['B25'].value,
    }
    ref['khoiC'] = [{'ten': ts.cell(r, 2).value, 'loai': ts.cell(r, 3).value, 'dinh': so(ts.cell(r, 4).value),
                     'day': so(ts.cell(r, 5).value), 'IL': so(ts.cell(r, 6).value), 'e': so(ts.cell(r, 7).value),
                     'k': so(ts.cell(r, 8).value)}
                    for r in range(33, 48) if so(ts.cell(r, 4).value) is not None and so(ts.cell(r, 5).value) is not None]
    dcols = ['caoDoDao', 'k1', 'aX1', 'aY1', 'leX1', 'leY1', 'hk', 'kTB', 'kTay', 'k', 'aX', 'aY', 'leX', 'leY']
    ref['khoiD'] = [dict({'ten': ts.cell(r, 1).value}, **{c: so(ts.cell(r, 2 + i).value) for i, c in enumerate(dcols)})
                    for r in range(52, 58)]
    fcols = ['dinh', 'day', 'hDam', 'L', 'leX', 'leY', 'L0X', 'L0Y', 'lienKet', 'mu', 'LttX', 'LttY']
    ref['khoiF'] = [dict({'ten': ts.cell(r, 1).value, 'giaiDoan': ts.cell(r, 2).value},
                         **{c: ts.cell(r, 3 + i).value for i, c in enumerate(fcols)}) for r in range(72, 78)]
    ref['khoiG'] = [{'story': ts.cell(r, 1).value, 'cot': [so(ts.cell(r, c).value) or 0 for c in range(2, 21)]}
                    for r in range(81, 85)]
    ref['muTable'] = {ts.cell(r, 1).value: [ts.cell(r, 2).value, ts.cell(r, 3).value] for r in range(64, 68)}
    ref['muBo'] = ts['B68'].value
    ref['momSW'] = ts['B100'].value

    # ---- nội lực ETABS (Noi luc A4:K) + gán tiết diện (Tiet dien) --------------------------
    noiLuc = []
    r = 4
    while nl.cell(r, 1).value:
        noiLuc.append({'story': nl.cell(r, 1).value, 'label': nl.cell(r, 2).value, 'combo': nl.cell(r, 4).value,
                       'station': nl.cell(r, 5).value, 'P': nl.cell(r, 6).value, 'V2': nl.cell(r, 7).value,
                       'V3': nl.cell(r, 8).value, 'T': nl.cell(r, 9).value, 'M2': nl.cell(r, 10).value,
                       'M3': nl.cell(r, 11).value})
        r += 1
    ref['noiLuc'] = noiLuc
    gan = []
    r = 4
    while td.cell(r, 2).value:
        gan.append({'story': td.cell(r, 1).value, 'label': td.cell(r, 2).value, 'tietDien': td.cell(r, 6).value})
        r += 1
    ref['ganTietDien'] = gan

    # ---- bảng kiểm tra (Kiem tra dòng 54..) --------------------------------------------------
    outc = {'P': 'C', 'M2': 'D', 'M3': 'E', 'tietDien': 'F', 'KTben': 'L', 'Lx': 'N', 'Ly': 'O', 'lx': 'P',
            'ly': 'Q', 'mx': 'R', 'my': 'S', 'phiX': 'T', 'phiY': 'U', 'phiB': 'Y', 'c': 'Z', 'etaX': 'AD',
            'etaY': 'AE', 'phiEx': 'AH', 'phiEy': 'AI', 'phiExy': 'AJ', 'kt': ['AK', 'AL', 'AM', 'AN', 'AO', 'AP'],
            'KTuon': 'AQ', 'KTod': 'AR', 'cmax': 'AW', 'dang': 'AY', 'lamMax': 'CF', 'alphaLam': 'CG',
            'lamGH': 'CH'}
    dong = []
    gd = None
    for r in range(53, kt.max_row + 1):
        a = ktf.cell(r, 1).value
        if isinstance(a, str) and re.match(r'^GĐ\d+$', a):
            gd = a
            continue
        m = re.match(r"^='Noi luc'!A(\d+)$", str(a or ''))
        if not m or kt.cell(r, 6).value is None:
            continue
        d = {'dong': r, 'giaiDoan': gd, 'dongNoiLuc': int(m.group(1)) - 4, 'story': kt.cell(r, 1).value,
             'label': kt.cell(r, 2).value}
        for k, c in outc.items():
            d[k] = [kt[f'{x}{r}'].value for x in c] if isinstance(c, list) else kt[f'{c}{r}'].value
        dong.append(d)
    ref['kiemTra'] = dong
    ref['tongHop'] = {'KTbenMax': kt['L50'].value, 'cayBen': kt['M50'].value,
                      'KTodMax': kt['AR50'].value, 'cayOd': kt['AX50'].value}
    ref['soSanhLechTam'] = {ts.cell(r, 35).value: [ts.cell(r, 36).value, ts.cell(r, 37).value]
                            for r in (23, 24, 25, 26, 27)}

    # ---- sheet tổng hợp theo giai đoạn ------------------------------------------------------
    tong = []
    for r in range(1, th.max_row + 1):
        if so(th.cell(r, 1).value) is not None and th.cell(r, 2).value and th.cell(r, 16).value:
            tong.append({'kp': th.cell(r, 2).value, 'doan': th.cell(r, 3).value, 'story': th.cell(r, 16).value,
                         'tietDien': th.cell(r, 4).value, 'Lx': th.cell(r, 5).value, 'Ly': th.cell(r, 6).value,
                         'P': th.cell(r, 9).value, 'M2': th.cell(r, 10).value, 'M3': th.cell(r, 11).value,
                         'KTben': th.cell(r, 12).value, 'KTod': th.cell(r, 13).value, 'ketLuan': th.cell(r, 14).value})
    ref['tongHopGiaiDoan'] = tong

    with open(os.path.join(ROOT, 'tests', 'excel-tham-chieu.json'), 'w', encoding='utf-8') as f:
        json.dump(ref, f, ensure_ascii=False, indent=1)
    print('tiết diện', len(tiet), '| nội lực', len(noiLuc), '| dòng kiểm tra', len(dong), '| tổng hợp', len(tong))


if __name__ == '__main__':
    main(sys.argv[1])
