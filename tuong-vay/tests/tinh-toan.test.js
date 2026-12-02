// Lõi tính tường vây: đối chiếu số liệu Excel (NUT_TUONG_VAY_5574_2018…xlsm) ở chế độ 'excel' và giá trị theo TCVN 5574:2018 ở chế độ 'tcvn'.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

['data/vat-lieu', 'mac-dinh', 'calc/vat-lieu', 'calc/thep', 'calc/nut', 'calc/tinh-tat-ca'].forEach((f) => require(`../js/${f}.js`));
const TV = globalThis.TV;
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'excel-tham-chieu.json'), 'utf8'));
const sao = (o) => JSON.parse(JSON.stringify(o));
const gan = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= (tol === undefined ? 1e-6 : tol) * Math.max(1, Math.abs(b)), `${msg || ''} ${a} ≠ ${b}`);

// Bố trí thép như Excel (mỗi vùng kéo dài tới dòng kế; dòng cuối lặp để phủ tới đáy)
function trangThaiExcel(cheDo) {
  const st = sao(TV.macDinh);
  st.cheDo = cheDo;
  st.thep.ngoai = [{ z: 0, l1: 'T28a100', l2: '' }, { z: -14.9, l1: 'T20a100', l2: '' }];
  st.thep.trong = [{ z: 0, l1: 'T18a200', l2: '' }, { z: -6, l1: 'T16a200', l2: '' }, { z: -9.1, l1: 'T16a200', l2: 'T16a200' }, { z: -20.8, l1: 'T16a200', l2: '' }];
  return st;
}
const rows = FX.rows.map((r) => ({ z: r.z, Nmin: r.Nmin, Nmax: r.Nmax, Qmin: r.Qmin, Qmax: r.Qmax, Mmin: r.Mmin, Mmax: r.Mmax }));

test('Đọc bố trí thép T28a100 và quy đổi diện tích, trọng tâm', () => {
  const t = TV.calc.docThep('T28a100');
  gan(t.As, 6157.5216010359945); assert.equal(t.d, 28);
  assert.equal(TV.calc.docThep(''), null);
  assert.throws(() => TV.calc.docThep('abc'), /Không đọc được/);
  const l = TV.calc.lopThep('T16a200', 'T16a200', 75, 30);   // 2 lớp: ϕ16a200 + ϕ16a200
  gan(l.As, 2 * 1005.309649148734); gan(l.a, (75 + 8 + (75 + 16 + 30 + 8)) / 2);
});

test('Excel – khả năng mô men, lực cắt khớp từng vùng thép (sheet Kiểm tra thép)', () => {
  const kq = TV.calc.tinhTatCa(trangThaiExcel('excel'), { rows });
  assert.deepEqual(kq.loi, []);
  const n = kq.vung.ngoai, tr = kq.vung.trong;
  gan(kq.vl.xiR, 0.4952238854381213);
  gan(n[0].M, 2177.3319989571855); gan(n[1].M, 1182.0230425825816);
  assert.equal(n[0].cat.Qsw, 1181); assert.equal(n[0].cat.Qb, 711); assert.equal(n[0].Q, 1892);
  assert.equal(n[1].cat.Qsw, 1184); assert.equal(n[1].cat.Qb, 714);
  [-495.7577510777193, -394.00787266486464, -753.889259585624, -394.00787266486464].forEach((m, i) => gan(tr[i].M, -m, 1e-9, 'mặt trong ' + i));
  assert.equal(tr[0].Q, 1898); assert.equal(tr[2].Q, 1867);
});

test('Excel – kiểm tra nứt khớp sheet "Kiểm tra nứt TCVN 2018" (65 dòng đầu; dòng 99+ của Excel còn công thức cũ)', () => {
  const kq = TV.calc.tinhTatCa(trangThaiExcel('excel'), { rows });
  let so = 0;
  FX.rows.slice(0, 65).forEach((r, i) => {
    const n = kq.dong[i].nutNgoai, e = r.exp;
    gan(n.Mcrc, e.Mcrc, 1e-9, 'Mcrc z=' + r.z); gan(n.Ls, e.Ls, 1e-9, 'Ls'); gan(n.sigma, e.sig, 1e-9, 'σs'); gan(n.psi, e.psi, 1e-9, 'ψs');
    gan(n.a2, e.a2, 1e-9, 'acrc2'); gan(n.a3, e.a3, 1e-9, 'acrc3'); gan(n.a1, e.a1, 1e-9, 'acrc1'); gan(n.aNgan, e.ac, 1e-9, 'acrc ngắn hạn');
    assert.equal(n.ketLuan, e.kl, 'kết luận z=' + r.z); so++;
  });
  assert.equal(so, 65);
  // 15 dòng cuối (z −19,85 … −24,5): Excel dùng ψs = 1 − 0,8·Mcrc/M và σs ≤ Rs – phần mềm dùng (175) thống nhất; kết luận vẫn như Excel
  FX.rows.slice(65).forEach((r, i) => assert.equal(kq.dong[65 + i].nutNgoai.ketLuan, r.exp.kl, 'kết luận z=' + r.z));
});

test('TCVN 5574:2018 – ξR theo (31), Qb,min = 0,5·Rbt·b·h0, Eb theo cấp bền, Rbt giảm 0,7', () => {
  const v = TV.calc.vatLieu(TV.macDinh.vatLieu, 'tcvn');
  gan(v.xiR, 0.8 / (1 + 435 / 200000 / 0.0035));
  assert.equal(v.Rb, 19.5 * 0.7); assert.equal(v.Rbt, 1.3 * 0.7); assert.equal(v.Eb, 34500); assert.equal(v.EbNut, 34500);
  const ex = TV.calc.vatLieu(TV.macDinh.vatLieu, 'excel');
  gan(ex.EbNut, 29150, 1e-12);                       // Ebtn của Excel
  // Qb,min và công thức (90)–(92) với h0 = 911 mm, Rbt = 1,3 (chưa giảm), 5 nhánh ϕ10a200
  const c = TV.calc.khaNangCat({ Rbt: 1.3, Rb: 19.5, Rsw: 300, b: 1000, h0: 911, Asw: 5 * Math.PI * 25, s: 200, cheDo: 'tcvn', phuongPhap: 'nghieng' });
  gan(c.qsw, 300 * 392.699081698724 / 200, 1e-9); assert.equal(c.duCotNgang, true);
  gan(c.C, 1.822, 1e-9);                             // C0 = 2,10·h0 > 2·h0 → lấy 2·h0
  gan(c.Q, 1.5 * 1300 * 0.911 * 0.911 / 1.822 + 0.75 * c.qsw * 1.822, 1e-9);
  assert.ok(c.Q < 1892, 'thấp hơn công thức Excel (1892 kN)');
  const d = TV.calc.khaNangCat({ Rbt: 1.3, Rb: 19.5, Rsw: 300, b: 1000, h0: 911, Asw: 5 * Math.PI * 25, s: 200, cheDo: 'tcvn', phuongPhap: 'don-gian' });
  gan(d.Q, 0.5 * 1300 * 0.911 + c.qsw * 0.911, 1e-9);
  gan(d.Qmax, 0.3 * 19500 * 0.911, 1e-9);
});

test('TCVN 5574:2018 – kết quả toàn tường: số liệu Excel, hệ số 0,7 áp cho cả Rbt, cắt thấp hơn Excel', () => {
  const ex = TV.calc.tinhTatCa(trangThaiExcel('excel'), { rows });
  const tc = TV.calc.tinhTatCa(trangThaiExcel('tcvn'), { rows });
  assert.deepEqual(tc.loi, []);
  assert.ok(tc.vung.ngoai[0].Q < ex.vung.ngoai[0].Q * 0.8);       // Rbt 0,91 và tiết diện nghiêng
  assert.ok(Math.abs(tc.vung.ngoai[0].M - ex.vung.ngoai[0].M) / ex.vung.ngoai[0].M < 0.001);   // ξR khác chỉ ~0,3 %, mô men không bị chặn bởi ξR
  assert.equal(tc.dong.length, 80);
  assert.ok(tc.tom.nutNgoai.v > 1, 'có mặt cắt nứt vượt giới hạn (Excel: 4 mặt cắt NOT OK)');
  assert.equal(tc.tom.dat, false);
});

test('Vùng thép theo cao độ như LOOKUP của Excel; lực dọc ETABS thay / bao Plaxis', () => {
  const ds = [{ z: 0 }, { z: -14.9 }, { z: -25.7 }];
  assert.equal(TV.calc.vungTai(ds, -2), 0); assert.equal(TV.calc.vungTai(ds, -14.9), 1); assert.equal(TV.calc.vungTai(ds, -15), 1);
  assert.equal(TV.calc.vungTai(ds, -30), 2);
  const st = trangThaiExcel('tcvn'); st.etabs.nguonN = 'etabs'; st.etabs.deltaZ = 0;
  const kq = TV.calc.tinhTatCa(st, { rows: rows.slice(0, 3), etabsN: [{ z: 0, Nmin: -300, Nmax: -100 }, { z: -4, Nmin: -100, Nmax: 0 }] });
  gan(kq.dong[0].Nmin, -200); gan(kq.dong[0].N, -200);              // z = −2: nội suy tuyến tính
  st.etabs.nguonN = 'bao';
  const kq2 = TV.calc.tinhTatCa(st, { rows: rows.slice(0, 3), etabsN: [{ z: 0, Nmin: -300, Nmax: -100 }, { z: -4, Nmin: -100, Nmax: 0 }] });
  assert.ok(kq2.dong[0].Nmin <= -200);
});
