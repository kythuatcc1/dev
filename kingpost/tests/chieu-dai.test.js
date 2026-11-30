// Đối chiếu khối D (αε, lε), F (chiều dài từng đoạn), G (tổng hợp theo Story) và toàn bộ chuỗi tính
// (nội lực ETABS → bảng kiểm tra → tổng hợp giai đoạn → so sánh các trường hợp lệch tâm) với Excel CC1.
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/data/he-so-phi-e.js');
['on-dinh', 'tiet-dien', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca'].forEach((f) => require(`../js/calc/${f}.js`));
const KP = globalThis.KP;
const REF = require('./excel-tham-chieu.json');

function gan(a, e, msg) {
  assert.ok(Math.abs(a - e) <= 1e-9 * Math.max(1, Math.abs(e)), `${msg}: app=${a} excel=${e}`);
}

// Cao độ đúng như lúc macro dựng các khối D/F/G trong file (B4 = −19,0; đào sâu thêm 2,0 m dưới cốt sàn).
// Ô nhập hiện tại của file đã lệch (B4 bị xoá, cột E = 0,6 m) – xem docs/01-phan-tich-excel.md.
const A = REF.khoiA;
const HINH_HOC = {
  tang: [
    { ten: 'L1 (T1)', story: 'T1', cote: 0, hDam: 0.5 },
    { ten: 'B1', story: 'B1', cote: -5.3, hDam: 0.5, daoThem: 2.0 },
    { ten: 'B2', story: 'B2', cote: -10.3, hDam: 0.5, daoThem: 2.0 },
    { ten: 'B3', story: 'B3', cote: -14.8, hDam: 0.5, daoThem: 2.0 },
    { ten: 'B4', story: 'B4', cote: -19.0, hDam: 0.5 }
  ],
  dayDai: A.dayDai, betongLot: A.betongLot,
  lop: REF.khoiC.map((l) => ({ dinh: l.dinh, day: l.day, k: l.k })),
  E: A.E_kNm2, tdAlpha: { Ix: A.Ix, Iy: A.Iy, dX: A.dX, dY: A.dY },
  muBo: REF.muBo, giaiDoanCuoi: 'ngam-coc'
};

test('Khối D: cao độ đáy đào, k, αε, lε từng trường hợp khớp Excel', () => {
  const r = KP.calc.chieuDai.tinh(HINH_HOC);
  assert.equal(r.hopLe, true);
  assert.equal(r.truongHopDao.length, REF.khoiD.length);
  REF.khoiD.forEach((e, i) => {
    const a = r.truongHopDao[i];
    ['caoDoDao', 'k1', 'aX1', 'aY1', 'leX1', 'leY1', 'hk', 'kTB', 'k', 'aX', 'aY', 'leX', 'leY']
      .forEach((k) => gan(a[k], e[k], `${e.ten}.${k}`));
  });
});

test('Khối F: L, lε, L0, μ, Ltt từng đoạn hở khớp Excel (giai đoạn cuối lε = 0)', () => {
  const r = KP.calc.chieuDai.tinh(HINH_HOC);
  REF.khoiF.forEach((e, i) => {
    const a = r.doan[i];
    ['dinh', 'day', 'hDam', 'L', 'leX', 'leY', 'L0X', 'L0Y', 'mu', 'LttX', 'LttY'].forEach((k) => gan(a[k], e[k], `${e.ten}.${k}`));
  });
});

test('Khối G: Ltt và L0 theo Story / giai đoạn khớp Excel', () => {
  const r = KP.calc.chieuDai.tinh(HINH_HOC);
  REF.khoiG.forEach((e, j) => {
    const gd = r.giaiDoan[j];
    assert.equal(gd.story, e.story);
    // cột Excel: B,C = bao; D..K = Ltt-X/Y GĐ1..4; M..T = L0-X/Y GĐ1..4 (mảng bắt đầu từ cột B)
    gan(gd.LttX, e.cot[2 + 2 * j], `${e.story} LttX`);
    gan(gd.LttY, e.cot[3 + 2 * j], `${e.story} LttY`);
    gan(gd.L0X, e.cot[11 + 2 * j], `${e.story} L0X`);
    gan(gd.L0Y, e.cot[12 + 2 * j], `${e.story} L0Y`);
  });
});

function trangThaiExcel(lechTam) {
  const td = {};
  REF.tietDien.forEach((t) => { if (!(t.ten in td)) td[t.ten] = KP.calc.tietDien.hoanThien(Object.assign({}, t)); });
  return {
    vatLieu: { E: REF.vatLieu.E, f: REF.vatLieu.f, gammaC: REF.vatLieu.gammaC, n: REF.vatLieu.n, mLechTam: REF.vatLieu.mLechTam },
    tietDien: td, ganTietDien: REF.ganTietDien, noiLuc: REF.noiLuc, hinhHoc: HINH_HOC,
    lechTam, cheDo: 'excel', alphaTheoTietDien: false
  };
}

test('Chuỗi tính đầy đủ (lệch tâm theo M2 như file): từng dòng P, M2, M3, Lx, Ly, KT bền, KT ổn định khớp Excel', () => {
  const r = KP.calc.tinhTatCa(trangThaiExcel('M2'));
  assert.equal(r.hopLe, true, r.loi.join('; '));
  assert.equal(r.dong.length, REF.kiemTra.length);
  const theoNL = new Map(r.dong.map((d) => [d.iNoiLuc, d]));
  REF.kiemTra.forEach((e) => {
    const a = theoNL.get(e.dongNoiLuc);
    const m = `dòng ${e.dong}`;
    assert.equal(a.tietDien, e.tietDien, `${m} tiết diện`);
    gan(a.P, e.P, `${m} P`); gan(a.M2, e.M2, `${m} M2`); gan(a.M3, e.M3, `${m} M3`);
    gan(a.Lx, e.Lx, `${m} Lx`); gan(a.Ly, e.Ly, `${m} Ly`);
    gan(a.ktBen, e.KTben, `${m} KT bền`); gan(a.ktOd, e.KTod, `${m} KT ổn định`);
  });
  gan(r.max.ktBen.giaTri, REF.tongHop.KTbenMax, 'max bền');
  assert.equal(r.max.ktBen.label, REF.tongHop.cayBen);
  gan(r.max.ktOd.giaTri, REF.tongHop.KTodMax, 'max ổn định');
  assert.equal(r.max.ktOd.label, REF.tongHop.cayOd);
});

test('Tổng hợp theo giai đoạn (sheet TH giai doan): |P|, M2, M3, KT bền, KT ổn định, kết luận khớp Excel', () => {
  const r = KP.calc.tinhTatCa(trangThaiExcel('M2'));
  assert.equal(r.tongHop.length, REF.tongHopGiaiDoan.length);
  REF.tongHopGiaiDoan.forEach((e) => {
    const a = r.tongHop.find((t) => t.story === e.story && t.label === e.kp);
    const m = `${e.story}/${e.kp}`;
    gan(a.P, e.P, `${m} P`); gan(a.M2, e.M2, `${m} M2`); gan(a.M3, e.M3, `${m} M3`);
    gan(a.ktBen, e.KTben, `${m} KT bền`); gan(a.ktOd, e.KTod, `${m} KT ổn định`);
    assert.equal(a.dat ? 'ĐẠT' : 'KHÔNG ĐẠT', e.ketLuan, m);
  });
});

test('So sánh các trường hợp lệch tâm thi công (khối J của Excel) khớp', () => {
  const ss = REF.soSanhLechTam;
  const ten = Object.keys(ss);
  const th = { M2: ten[0], M3: ten[1], 'ca-hai': ten[2], khong: ten[3], bao: ten[4] };
  Object.keys(th).forEach((k) => {
    const r = KP.calc.tinhTatCa(trangThaiExcel(k));
    gan(r.max.ktBen.giaTri, ss[th[k]][0], `${k} bền`);
    gan(r.max.ktOd.giaTri, ss[th[k]][1], `${k} ổn định`);
  });
});
