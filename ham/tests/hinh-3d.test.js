'use strict';
const test = require('node:test');
const assert = require('node:assert');
const H = require('../../nen-tang/js/hinh-3d.js');

test('mauTheoHeSo: xanh khi thấp, cam tại 1, đỏ khi vượt, xám khi chưa có', () => {
  assert.strictEqual(H.mauTheoHeSo(0), '#1f8a4c');
  assert.strictEqual(H.mauTheoHeSo(1), '#f08c00');
  assert.strictEqual(H.mauTheoHeSo(1.01), '#c4300b');
  assert.strictEqual(H.mauTheoHeSo(undefined), H.MAU_CHUA_CO);
  assert.strictEqual(H.mauTheoHeSo(Infinity), H.MAU_CHUA_CO);
  assert.match(H.mauTheoHeSo(0.7), /^#[0-9a-f]{6}$/);
});

test('hopBao bỏ qua chữ và điểm không hợp lệ', () => {
  const b = H.hopBao([
    { loai: 'hop', tam: [0, 0, 0], kt: [2, 4, 6] },
    { loai: 'thanh', a: [5, 0, -1], b: [5, 1, -1] },
    { loai: 'chu', vt: [100, 100, 100], text: 'x' },
    { loai: 'tam', diem: [[0, 0, NaN]] }
  ]);
  assert.deepStrictEqual(b, { min: [-1, -2, -3], max: [5, 2, 3] });
  assert.strictEqual(H.hopBao([]), null);
});

test('trucThanh theo quy ước ETABS', () => {
  const ngang = H.trucThanh([0, 0, 0], [3, 0, 0], 0);
  assert.deepStrictEqual(ngang.e2.map(Math.round), [0, 0, 1]);
  assert.deepStrictEqual(ngang.e3.map(Math.round), [0, -1, 0]);
  assert.strictEqual(ngang.L, 3);
  const dung = H.trucThanh([0, 0, 0], [0, 0, 5], 90);
  assert.deepStrictEqual(dung.e1.map(Math.round), [0, 0, 1]);
  assert.deepStrictEqual(dung.e2.map(Math.round), [0, 1, 0]);
});

test('hopTietDien: H gồm 2 cánh + bụng, chữ nhật 1 hộp, tròn → null', () => {
  const h = H.hopTietDien({ kieu: 'H', H: 0.4, B: 0.4, tw: 0.013, tf: 0.021 });
  assert.strictEqual(h.length, 3);
  assert.ok(Math.abs(h[0].lech2 - 0.1895) < 1e-9);
  assert.ok(Math.abs(h[2].h2 - 0.358) < 1e-9);
  assert.strictEqual(H.hopTietDien({ kieu: 'chuNhat', H: 0.6, B: 0.4 }).length, 1);
  assert.strictEqual(H.hopTietDien({ kieu: 'tron', D: 1 }), null);
});

test('HAM.hinh3d: hệ số tomTat, cảnh hố đào, hình ETABS', () => {
  require('./../js/bien-phap.js');
  require('../js/hinh-3d-ho-dao.js');
  const K = globalThis.HAM.hinh3d;
  // ≥ (ΣMsf 2,27 ≥ 1,4 đạt) → 1,4/2,27; ≤ (0,9 ≤ 1) → 0,9; FS không đạt → >1
  assert.ok(Math.abs(K.heSoTomTat({ gh: true, fs: 2.27, fsYc: 1.4, dat: true }) - 1.4 / 2.27) < 1e-12);
  assert.strictEqual(K.heSoTomTat({ gh: true, fs: 0.9, fsYc: 1, dat: true }), 0.9);
  assert.ok(K.heSoTomTat({ fs: 1.1, fsYc: 1.5, dat: false }) > 1);
  assert.strictEqual(K.heSoTomTat({ fs: 0, fsYc: 1 }), null);
  const s = { bienPhap: 'bottom-up', chung: { hinhHoc: { daiHo: -8.3, chanTuong: -13, mnnNgoai: -4 }, mb: { dai: 36, rong: 20, dayTuong: 0.6, luoiKP: 7, caoDoChong: '-1,5; -5' } }, bai: {} };
  const c = K.canhHoDao(s, { bai: {} });
  assert.deepStrictEqual(c.thieu, []);
  assert.strictEqual(c.khoi.filter((k) => k.lop === 'tuong').length, 4);
  assert.ok(c.khoi.some((k) => k.id === 'wale-1-b'));
  assert.strictEqual(c.soKingpost, 4 * 2);
  const md = K.canhHoDao({ bienPhap: 'semi-top-down', chung: {}, bai: {} }, { bai: {} });
  assert.ok(md.thieu.includes('chiều dài hố') && md.khoi.some((k) => /^san-/.test(k.id || '')));
  const hinh = K.rutGonHinh(require('./du-lieu/thanh-doc-mau.json').ketQua);
  assert.ok(hinh.thanh.length >= 4 && hinh.vo.length === 1);
  assert.strictEqual(hinh.thanh.find((t) => /^S1/.test(t.ten)).tiet.kieu, 'H');
});
