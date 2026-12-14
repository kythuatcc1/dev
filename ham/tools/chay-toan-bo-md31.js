// Chạy toàn bộ luồng Semi top-down với số liệu mẫu MD3-1 (và mẫu Excel CC1 nơi MD3-1 không có), xuất Word + Excel + tóm tắt JSON.
// Kèm chạy lõi module Tường vây (PLAXIS → uốn, cắt, nứt) và Kingpost (bền, ổn định 288 dòng Excel) vì hai bước này còn ở module riêng.
//   node ham/tools/chay-toan-bo-md31.js [thư mục ra]
'use strict';
const fs = require('fs'), path = require('path');
const ra = process.argv[2] || path.join(__dirname, '..', 'ket-qua-md31'); fs.mkdirSync(ra, { recursive: true });
globalThis.window = globalThis;
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
for (const f of ['mac-dinh', 'calc/thuy-luc', 'calc/tinh-ung-dung', 'hinh', 'giao-dien', 'bao-cao/thuyet-minh', 'xuat/excel']) { try { require('../../on-dinh-day/js/' + f + '.js'); } catch (e) { if (f !== 'giao-dien') throw e; } }
globalThis.CC1.etabs = { coChuongTrinh: () => false };
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
for (const f of ['data/bctt-md31', 'bien-phap', 'bai/on-dinh-day', 'calc/vat-lieu', 'calc/san-chong', 'calc/ttgh2', 'calc/ttgh1', 'calc/lien-ket', 'calc/nhap-mo-hinh', 'cau-noi', 'bai/ea-san', 'bai/plaxis-tuong', 'bai/to-hop-tai', 'bai/ttgh2-dam', 'bai/ttgh1-dam', 'bai/xuyen-thung', 'bai/pmh-san', 'bai/lien-ket-kingpost', 'calc/bo-sung', 'bai/coc-kingpost', 'bai/gia-cuong-dam', 'bai/chuyen-vi-tuong', 'bai/lien-ket-bctt', 'bai/module-ngoai', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up', 'mac-dinh', 'tinh', 'xuat/thuyet-minh', 'xuat/bai-ttgh', 'xuat/bai-ttgh1', 'xuat/bai-lien-ket', 'xuat/bai-bo-sung', 'xuat/bai-kt-ck', 'xuat/bai-bottom-up', 'xuat/excel']) require('../js/' + f + '.js');
const HAM = globalThis.HAM;

function trangThaiMd31() {
  const s = HAM.macDinhUngDung(); s.bienPhap = 'semi-top-down'; s.chung = HAM.chungMau();
  // đủ bảng BCTT 2-14 (77 kingpost) và 2-18 (509 tổ hợp nối kingpost)
  s.bai['lien-ket-bctt'].coc.dong = HAM.data.bcttMd31.coc; s.bai['lien-ket-bctt'].noi.dong = HAM.data.bcttMd31.noi;
  Object.assign(s.duAn || (s.duAn = {}), { ten: 'MD3-1 (số liệu mẫu)', hangMuc: 'Biện pháp thi công tầng hầm semi top-down', tenTM: 'THUYẾT MINH KIỂM TRA BIỆN PHÁP SEMI TOP-DOWN' });
  // Bước 2 – EA sàn + tải xe (thuyết minh thẩm tra MD3-1)
  const e = s.bai['ea-san'];
  e.san = [{ ten: 'T1', N: 204, L: 51.5, delta1: 8.35, delta2: '', gamma: 0.8 }, { ten: 'B1', N: 356, L: 51.5, delta1: 4.25, delta2: 4.68, gamma: 0.9 }, { ten: 'B2', N: 436, L: 51.5, delta1: 3.05, delta2: 3.23, gamma: 0.9 }]
    .map((x) => Object.assign(JSON.parse(JSON.stringify(e.san[0])), x));
  Object.assign(e.xe, { ten: 'Xe đào 0,9 m³', L: 9.415, B: 2.78, W1: 205, W2: 14.4, gammaQ: 1.3 });
  // Bước 3 – PLAXIS (giá trị lớn nhất của thuyết minh MD3-1)
  const p = s.bai['plaxis-tuong']; Object.assign(p, { H: 14, mau: 200, msfYc: 1.4, nguon: 'MD3-1 (thuyết minh)' });
  p.rows = [{ ma: 'GD-cuoi', ten: 'Đào tới đáy móng (MD3-1)', uxMm: -58.75, uxAbsMm: 58.75, msf: 2.27, neo: [{ ten: 'T1', F: 178 }, { ten: 'B1', F: 305 }, { ten: 'B2', F: 500 }] }];
  // Bước 6 – tải & tổ hợp
  Object.assign(s.bai['to-hop-tai'], { gammaG: 1.1, gammaQ: 1.2, psi: 0.3, heSoTuoi: 1, tuoiBT: 'Bê tông dầm đủ tuổi (mẫu Excel TTGH2)' });
  s.bai['to-hop-tai'].tai = [{ ten: 'Hoạt tải người thi công trên sàn hầm', q: 2.5, gamma: 1.2 }, { ten: 'Hoạt tải thi công sàn T1', q: 20, gamma: 1.2 }];
  // Bước 7, 10 – dầm (mẫu bảng tính TTGH2 CC1: D1 220×600 B20)
  const t = s.bai['ttgh2-dam'], MTT = [-285.7, -46.1, 97.5, 145.4, 97.5, -46.1, -285.7], MHT = [-206.8, -33.2, 70.9, 105, 70.9, -33.2, -206.8], AS = [5, 3, 3, 5, 3, 3, 5];
  Object.assign(t, { betong: 'B20', thep: 'CB400-V', b: 220, h: 600, L: 8, tenDam: 'D1', nguon: 'mẫu bảng tính TTGH2 CC1' });
  t.tiet = MTT.map((m, i) => ({ ten: ['Sup,L', '1-1', '2-2', '3-3', '4-4', '5-5', 'Sup,R'][i], Mtt: m, Mht: MHT[i], Vtt: '', Vht: '', a0: 30, a0p: 30, As: { n: AS[i], d: 22 }, Asp: { n: 3, d: 22 } }));
  // Bước 8 – chọc thủng kingpost (bảng 2-17 thẩm tra MD3-1)
  Object.assign(s.bai['xuyen-thung'], { betong: 'B35', cx: 400, cy: 400, h: 600, abv: 20, D: 10, gammaV: 0.5 }); s.bai['xuyen-thung'].cot = [{ ten: 'KP (MD3-1)', F: 2220, Mx: 72, My: 196 }];
  // Bước 9 – PMH
  const pm = s.bai['pmh-san']; pm.betong = 'B20';
  pm.cot = [['C-1', '1-A', 60, 2, 197.7], ['C-2', '2-A', 60, 4, 369.4], ['C-2', '1-B', 60, 2, 336.6], ['C-2A', '2-B', 60, 3, 649.4], ['C-3', '1-C', 70, 2, 315.3], ['C-4', '3-A', 70, 4, 461.5], ['C-5', '3-B', 60, 2, 507.6]]
    .map(([ten, vt, cy, ca, P]) => ({ ten, vt, h: 20, a0: 2, cx: 150, cy, ca, P }));
  // Bước 12 – liên kết kingpost: mặc định = số liệu 3 bảng tính CC1 (MD3-1)
  // Ổn định đáy: thêm mặt cắt bùng nền theo BCTT 2.7.4 (đáy hố −12,7; MNN ngoài −0,8; đáy lớp cách nước −29,7)
  const mc = OD.matCatMoi('BCTT 2.7.4 – bùng nền', { dungChung: false });
  Object.assign(mc.hinhHoc, { chanTuong: -24.5, daiHo: -12.7, mnnNgoai: -0.8, mnnTrong: -13.7, bienKhongTham: -29.7 });
  mc.bat = { catSoi: false, bungNen: true, xoiNgam: false }; mc.giaiDoan = 'Đào tới đáy móng';
  s.bai['on-dinh-day'].matCat.push(mc);
  // Các bài bổ sung theo TM / BCTT (chuyển vị – Rankin, gia cường dầm sàn, liên kết BCTT, cọc đỡ kingpost): mặc định = số liệu MD3-1
  return s;
}

module.exports = { trangThaiMd31 };
if (require.main === module) (async () => {
  const s = trangThaiMd31(), k = HAM.tinhTatCa(s);
  const tom = { buoc: k.buoc.map((b) => ({ so: b.so, id: b.id, ten: b.ten, trangThai: b.trangThai, ghi: b.ghi })), bai: {} };
  const B = k.bai;
  tom.bai.ea = B['ea-san'].san.map((x, i) => ({ san: s.bai['ea-san'].san[i].ten, EA: x.ea.EA, gammaEA: x.ea.gammaEA })); tom.bai.xe = B['ea-san'].xe;
  tom.bai.plaxis = { uxMax: B['plaxis-tuong'].uxMax.uxAbsMm, gioiHan: B['plaxis-tuong'].gioiHan, msf: B['plaxis-tuong'].msfMin.msf, datUx: B['plaxis-tuong'].datUx, datMsf: B['plaxis-tuong'].datMsf };
  const od = B['on-dinh-day']; tom.bai.onDinhDay = { trangThai: k.buoc.find((b) => b.id === 'on-dinh-day').trangThai, tomTat: HAM.bai['on-dinh-day'].tomTat(s.bai['on-dinh-day'], od).map((x) => ({ ten: x.ten, fs: x.fs, yc: x.fsYc, dat: x.dat })) };
  const t1 = B['ttgh1-dam']; tom.bai.ttgh1 = { coCat: t1.coCat, datUon: t1.datUon, tiet: t1.tiet.map((x) => ({ ten: x.ten, M: x.Mu, Mu: x.uon.Mu, r: x.uon.heSoSd, x_h0: x.uon.xiX, kieu: x.uon.kieu })) };
  const t2 = B['ttgh2-dam']; tom.bai.ttgh2 = { vong: { f: t2.vong.f, fu: t2.vong.fu, dat: t2.vong.dat }, datNut: t2.datNut, nut: t2.nut.map((x) => ({ ten: x.ten, aDai: x.aDai, aNgan: x.aNgan, gioiHanDai: x.gioiHanDai, gioiHanNgan: x.gioiHanNgan, dat: x.dat, khongNut: x.khongNut })) };
  tom.bai.xuyenThung = B['xuyen-thung'].cot.map((x) => ({ ten: x.ten, u: x.u, Fbu: x.Fbu, Mbu: x.Mbx, r: x.heSoSd, dat: x.dat }));
  tom.bai.pmh = B['pmh-san'].cot.map((x) => ({ ten: x.ten, vt: x.vt, um: x.um, Fb: x.Fb, P: x.in.P, r: x.heSoSd, dat: x.dat }));
  for (const id of ['chuyen-vi-tuong', 'gia-cuong-dam', 'lien-ket-bctt', 'coc-kingpost']) tom.bai[id] = HAM.bai[id].tomTat(s.bai[id], B[id]).map((x) => ({ ten: x.ten, fs: x.fs, dat: x.dat }));
  const lk = B['lien-ket-kingpost']; tom.bai.lienKet = { tong: lk.san.tong, Nmax: lk.san.Nmax, han: [lk.san.han.twf, lk.san.han.tws], cat: lk.cat.V1, catN: lk.cat.bl.Nmin, mom: lk.mom.V1, momN: lk.mom.bl.Nmin, coc: lk.coc.F, dat: lk.dat };
  // Word + Excel
  const doc = HAM.xuat.thuyetMinh(s, k, { hinh: {} }); fs.writeFileSync(path.join(ra, 'MD3-1-semi-top-down.docx'), await globalThis.docx.Packer.toBuffer(doc));
  const ExcelJS = require('../../nen-tang/vendor/exceljs-4.4.0.min.js'); fs.writeFileSync(path.join(ra, 'MD3-1-semi-top-down.xlsx'), Buffer.from(await HAM.xuat.excel(s, k, ExcelJS)));
  fs.writeFileSync(path.join(ra, 'du-an-MD3-1.json'), JSON.stringify(s, null, 1));
  // Module Tường vây
  ['data/vat-lieu', 'mac-dinh', 'calc/vat-lieu', 'calc/thep', 'calc/nut', 'calc/tinh-tat-ca'].forEach((f) => require('../../tuong-vay/js/' + f + '.js'));
  const TV = globalThis.TV, FX = require('../../tuong-vay/tests/excel-tham-chieu.json'), rows = FX.rows.map((r) => ({ z: r.z, Nmin: r.Nmin, Nmax: r.Nmax, Qmin: r.Qmin, Qmax: r.Qmax, Mmin: r.Mmin, Mmax: r.Mmax }));
  tom.tuongVay = {};
  for (const cd of ['tcvn', 'excel']) {
    const st = JSON.parse(JSON.stringify(TV.macDinh)); st.cheDo = cd; const kq = TV.calc.tinhTatCa(st, { rows });
    const T = kq.tom, v = (o) => o && { v: o.v, z: o.z };
    tom.tuongVay[cd] = { soDong: T.soDong, uonNgoai: v(T.uonNgoai), uonTrong: v(T.uonTrong), cat: v(T.cat), daiNen: v(T.daiNen), nutNgoai: v(T.nutNgoai), nutTrong: v(T.nutTrong), khongDatUon: T.khongDatUon, khongDatCat: T.khongDatCat, khongDatNut: T.khongDatNut, dat: T.dat, canhBao: kq.canhBao.slice(0, 8) };
  }
  // Module Kingpost: 288 dòng kiểm tra của Excel CC1
  ['data/he-so-phi-e', 'calc/on-dinh', 'calc/tiet-dien', 'calc/kiem-tra'].forEach((f) => require('../../kingpost/js/' + f + '.js'));
  const KP = globalThis.KP, REF = require('../../kingpost/tests/excel-tham-chieu.json'), VL = { E: REF.vatLieu.E, f: REF.vatLieu.f, gammaC: REF.vatLieu.gammaC, n: REF.vatLieu.n }, TD = {};
  REF.tietDien.forEach((x) => { TD[x.ten] = KP.calc.tietDien.hoanThien(Object.assign({}, x)); });
  tom.kingpost = {};
  for (const cd of ['excel', 'tcvn']) {
    const g = {};
    REF.kiemTra.forEach((e) => {
      const r = KP.calc.kiemTra({ P: e.P, M2: e.M2, M3: e.M3, Lx: e.Lx, Ly: e.Ly }, TD[e.tietDien], VL, { cheDo: cd }), key = e.giaiDoan;
      const m = g[key] || (g[key] = { ben: { v: 0 }, od: { v: 0 }, doManh: { v: 0 }, soDong: 0, khongDat: 0 }); m.soDong++;
      const dm = r.lamMax / r.lamGH;
      if (r.ktBen > m.ben.v) m.ben = { v: r.ktBen, cot: e.label, td: e.tietDien }; if (r.ktOd > m.od.v) m.od = { v: r.ktOd, cot: e.label, td: e.tietDien }; if (dm > m.doManh.v) m.doManh = { v: dm, cot: e.label };
      if (Math.max(r.ktBen, r.ktOd, dm) > 1) m.khongDat++;
    });
    tom.kingpost[cd] = g;
  }
  fs.writeFileSync(path.join(ra, 'tom-tat.json'), JSON.stringify(tom, null, 1));
  console.log(JSON.stringify(tom, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
