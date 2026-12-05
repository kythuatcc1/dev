// Bottom-up: ghim số liệu theo hồ sơ Tân Phong / thuyết minh BPTC bottom-up (xem huongDan từng bước).
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
for (const f of ['bien-phap', 'calc/vat-lieu', 'calc/ttgh1', 'calc/ttgh2', 'calc/bo-sung', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up']) require('../js/' + f + '.js');
const HAM = globalThis.HAM, BU = HAM.calc.bottomUp;
const gan = (a, b, e) => assert.ok(Math.abs(a - b) <= (e || 0.01), a + ' ≠ ' + b);
const chay = (id, sua) => { const st = JSON.parse(JSON.stringify(HAM.bai[id].macDinh())); if (sua) sua(st); return HAM.bai[id].tinh(st); };

test('cừ larsen: σ, τ, σtđ khớp Tân Phong; f = fy/γM tăng hệ số 5 %', () => {
  const k = chay('cu-larsen');
  gan(k.dong[0].s, 137.41); gan(k.dong[0].t, 6.11); gan(k.dong[0].std, 137.81);
  gan(k.dong[0].heSoSd, 0.687, 0.001); gan(k.hoSo[0].heSoSd, 0.654, 0.001); assert.equal(k.dat, true);
});

test('cọc vây D350: biểu đồ tương tác – Mu 108,86 (M dương), 58,95 (M ngược chiều)', () => {
  const k = chay('coc-vay');
  gan(k.As, 2324.8, 0.1); gan(k.dong[0].Mu, 108.86); gan(k.dong[0].heSoSd, 0.904, 0.001);
  gan(k.dong[1].M, -33.37); gan(k.dong[1].Mu, 58.95); assert.equal(k.dat, true);
  // D400 – MC 4-4
  const o = { D: 400, Rb: 7.735, Rs: 365, Rsc: 365, Es: 200000, lop: [{ n: 2, d: 22, y: 150 }, { n: 2, d: 16, y: 0 }, { n: 3, d: 22, y: -150 }] };
  gan(BU.cocTron(o, [{ ten: '4-4', M: 195.21, N: 45.03, s: 0.6 }]).dong[0].Mu, 136.36);
  // điểm nén / kéo đúng tâm
  const r = BU.cocTron(o, []); gan(r.N0, (7.735 * Math.PI * 200 * 200 + 365 * r.As) / 1000, 1e-6);
});

test('hệ chống thép: shoring φx 0,853; wale bền 0,815, ổn định ngoài mặt phẳng 0,671', () => {
  const k = chay('he-chong-thep');
  gan(k.dong[0].k.phiEx, 0.853, 0.001); gan(k.dong[1].k.ktBen, 0.815, 0.001); gan(k.dong[1].k.ktOd, 0.671, 0.001);
  assert.equal(k.dat, true);
  const c = BU.cucBo({ H: 350, B: 350, tw: 12, tf: 19 }, 1, 210000, 200);
  gan(c.gBung, 1.45 * Math.sqrt(1050), 1e-9); gan(c.gCanh, 0.46 * Math.sqrt(1050), 1e-9);
});

test('liên kết hệ chống (Tân Phong): bu lông 6,58 / 3,17 / 0; ụ bê tông d20 cần 8,19 > 7 thanh → không đạt', () => {
  let k = chay('lien-ket-chong');
  gan(k.bu[0].Ncb, 93.85); gan(k.bu[0].Nvb, 109.48); gan(k.bu[0].nCan, 6.58); gan(k.bu[1].nCan, 3.17); gan(k.bu[2].nCan, 0);
  gan(k.u[0].Q1, 60.46); gan(k.u[0].nCan, 8.19); assert.equal(k.u[0].dat, false); assert.equal(k.dat, false);
  assert.equal(k.ct.length, 0);
  k = chay('lien-ket-chong', (st) => { st.u[0].n = 9; }); assert.equal(k.dat, true);
});

test('semi top-down (thuyết minh barrette W800): shoring, chống xiên, shoring gia cường sàn', () => {
  const k = chay('he-chong-semi'), d = k.dong;
  gan(d[0].heSoSd, 0.878, 0.001); gan(d[2].heSoSd, 0.812, 0.001); gan(d[3].heSoSd, 0.606, 0.001);
  // chống xiên H200: bền đàn hồi 1,087 nhưng me = 2,78 ≤ 20 → không bắt buộc (TCVN 5575), ổn định 0,742 → đạt như hồ sơ
  gan(d[1].k.ktBen, 1.087, 0.001); assert.equal(d[1].benBatBuoc, false); gan(d[1].heSoSd, 0.742, 0.001); assert.equal(k.dat, true);
  gan(d[1].k.lx, 40.6, 0.05); gan(d[1].k.ly, 68.9, 0.05);
  // My = 0: không ra NaN
  assert.ok(isFinite(d[2].k.ktDoManh) && isFinite(d[2].heSoSd));
  const b = chay('he-chong-semi', (st) => { st.luonBen = true; }); assert.equal(b.dong[1].dat, false);
  // trạng thái riêng, không dùng chung với bottom-up
  assert.notEqual(HAM.bai['he-chong-semi'].macDinh().dong[0].P, HAM.bai['he-chong-thep'].macDinh().dong[0].P);
});

test('semi top-down: bu lông KV1–KV6, sàn T1/H1/H2 khớp hồ sơ; chọc thủng vách 2122,37, sàn 499,8', () => {
  const k = chay('lien-ket-semi');
  [9.1, 13.5, 14.9, 9.0, 4.0, 6.7, 8.3, 4.4, 1.0, 10.6, 9.2, 2.7].forEach((n, i) => gan(k.bu[i].nCan, n, 0.06));
  gan(k.bu[0].Nmin, 109.48); gan(k.bu[11].Nmin, 65.03); gan(k.bu[10].Ncb, 164.24);
  gan(k.ct[0].Fb, 2122.365, 0.001); gan(k.ct[1].um, 2800, 1e-9); gan(k.ct[1].Fb, 499.8, 0.001);
  // ụ bê tông chống xiên: [N] = As·Rsw = 114,04 kN/nhánh × 6 = 684,24 kN > 167,9 kN
  gan(k.u[0].Q1, 114.04); gan(k.u[0].Q1 * 6, 684.24); assert.equal(k.u[0].dat, true);
  // mũ nấm: 14.1 Fb 976,32 + Fsw 517,23 = 1 493,55 đạt; 14.2 Fsw 931,02 > Fb 472,23 → lấy Fsw = Fb, Fu = 944,46 < 1 192,5 → không đạt (hồ sơ 1 403,25)
  gan(k.ct[2].Fb, 976.32); gan(k.ct[2].Fsw, 517.23); gan(k.ct[2].Fu, 1493.55); assert.equal(k.ct[2].dat, true);
  gan(k.ct[3].Fb, 472.23); gan(k.ct[3].Fsw0, 931.02); gan(k.ct[3].Fu, 944.46); assert.equal(k.ct[3].dat, false); assert.equal(k.dat, false);
  // Fsw < 0,25Fb → bỏ qua
  const r = BU.chocThung({ F: 100, a: 300, b: 300, h: 300, a0: 30, Rbt: 1, nsw: 1, dsw: 8, Rsw: 210 }); assert.equal(r.Fsw, 0); assert.equal(r.boSw, true);
});

test('semi top-down: sàn thao tác (mục 15.1) và cột chống H350 Q345', () => {
  const k = chay('san-thao-tac');
  gan(k.dong[0].M, 3.65); gan(k.dong[0].sg, 85.6, 0.1); gan(k.dong[0].fv, 4.45, 0.01);
  gan(k.dong[1].M, 160.02); gan(k.dong[1].sg, 62.75); gan(k.dong[1].fv, 7.31, 0.01);
  gan(k.dong[2].M, 421.97); gan(k.dong[2].sg, 115, 0.03); gan(k.dong[2].fv, 11.64, 0.01); assert.equal(k.dat, true);
  const c = chay('he-chong-semi').dong[4]; gan(c.f, 325 / 1.05, 1e-9); gan(c.k.lx, 26.2, 0.05); gan(c.k.ly, 44.7, 0.05);
  // lệch tâm thi công e0 = 1 %L (người dùng chốt 05/12/2026): ΔM = 598,6·0,01·5,7 = 34,12 kN·m vào trục khoẻ (bất lợi hơn)
  assert.equal(c.lechTam, 'M3'); gan(c.dM, 34.1202, 1e-6); gan(c.M3, 134.1202, 1e-6); gan(c.k.ktOd, 0.4738, 1e-3);
});

test('đầu cọc cắm kingpost (EN 1994): βc giới hạn 2,5; F 4585,5 ≥ 3466', () => {
  const k = chay('dau-coc'), d = k.dong[0];
  gan(d.As, 35610, 1e-6); gan(d.betaC0, 4.54, 0.001); gan(d.betaC, 2.5, 1e-9);
  gan(d.Fp, 1904, 1e-9); gan(d.Fs, 2670.75, 1e-9); gan(d.F, 4585.48); gan(d.heSoSd, 0.756, 0.001);
});

test('nền dưới coppha (TCVN 9362): R dầm 118,511, sàn 112,541; h tính từ đáy đào → R ≈ 33,85, phải tính lún', () => {
  const k = chay('nen-coppha');
  gan(k.dong[0].R, 118.511, 0.001); gan(k.dong[1].R, 112.541, 0.001); gan(k.dong[2].R, 33.85);
  assert.equal(k.dong[0].khongLun, true); assert.equal(k.dong[2].khongLun, false);
  assert.equal(k.dong[2].datS, null, 'chưa nhập lớp đất → chưa kiểm tra lún, không được ghi ĐẠT');
  const a = BU.heSoABD(0); gan(a.A, 0, 1e-9); gan(a.B, 1, 1e-9); gan(a.D, Math.PI, 1e-9);
  gan(BU.kGoc(1, 1, 1e-9), 0.25, 1e-6);
  const r = BU.nen9362({ b: 1, L: 1, h: 0, m1: 1, m2: 1, ktc: 1, phi: 10, c: 0, gII: 18, gIIp: 18, p: 100, pd: 0, lop: [{ ten: 'đất', day: 2, g: 18, E: 10000 }], beta: 0.8 });
  assert.ok(r.s > 0 && r.lun.length > 0);
});

test('phân biện pháp: bottom-up theo Tân Phong; đầu cọc, nền coppha, chống xiên thuộc semi top-down', () => {
  const ids = HAM.bienPhap['bottom-up'].buoc.map((b) => b.bai).filter(Boolean);
  ['cu-larsen', 'coc-vay', 'he-chong-thep', 'lien-ket-chong', 'kt-dam'].forEach((id) => { assert.ok(ids.includes(id), id); assert.ok(HAM.bai[id], id); });
  ['dau-coc', 'nen-coppha', 'kt-san'].forEach((id) => assert.ok(!ids.includes(id), id + ' thuộc semi top-down'));
  const semi = HAM.bienPhap['semi-top-down'].buoc.map((b) => b.bai).filter(Boolean);
  ['he-chong-semi', 'lien-ket-semi', 'dau-coc', 'nen-coppha', 'kt-dam', 'kt-san'].forEach((id) => assert.ok(semi.includes(id), id));
});
