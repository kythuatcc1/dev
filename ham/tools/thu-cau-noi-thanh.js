// Thử lệnh cầu nối "thanh-doc" (mọi thanh, mọi phương) với ETABSv1.dll GIẢ LẬP (không cần ETABS), cần .NET SDK 8:
//   node ham/tools/thu-cau-noi-thanh.js [file .json để lưu kết quả cầu nối mẫu]
// Mô hình giả lập: thanh chống ngang S1 (H400), chống xiên X1 (H300), cột chống C1 (H350), dầm BTCT D1 (400×600), tổ hợp ULS / SLS / SLSDH.
// Cầu nối đọc → HAM.etabsTuDong.ap[...] điền vào các bài → tính → kiểm tra số liệu điền đúng và bài tính được.
'use strict';
const { execFileSync, spawnSync } = require('child_process');
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');

const GOC = path.join(__dirname, '..');
const ETABS_DIR = path.join(GOC, '..', 'mong-cau-thap', 'desktop', 'etabs');
const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'thu-thanh-'));
const thuMucGiaLap = path.join(tam, 'ETABS 23 giả lập'), thuMucCauNoi = path.join(tam, 'cau-noi');
const env0 = Object.assign({}, process.env, { DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'gia-lap', 'ETABSv1.csproj'), '-c', 'Release', '-o', thuMucGiaLap, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'MctEtabs', 'MctEtabs.csproj'), '-c', 'Release', '-o', thuMucCauNoi, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });

globalThis.window = globalThis;
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
for (const f of ['bien-phap', 'calc/vat-lieu', 'calc/ttgh1', 'calc/ttgh2', 'calc/bo-sung', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up', 'etabs-tu-dong']) require('../js/' + f + '.js');
const HAM = globalThis.HAM, KP = globalThis.KP, E = HAM.etabsTuDong;

// ---- mô hình giả lập (đơn vị kN, m) ----
function viet(file) {
  const d = ['FILE|D:\\Du an\\He chong mau.EDB', 'BASE|-4', 'TANG|B1|-4', 'TANG|T1|0'];
  const thanh = [
    ['S1', [0, 0, -1], [10, 0, -1], 'H400', 'S1', 'B1'],
    ['X1', [0, 5, -4], [3, 5, -1], 'H300', 'X1', 'B1'],
    ['C1', [5, 5, -4], [5, 5, 0], 'H350', 'C1', 'T1'],
    ['D1', [0, 10, 0], [8, 10, 0], 'D400x600', 'B1', 'T1']];
  for (const [t, i, j, td, lb, st] of thanh) d.push(`DIEM|${t}_I|${i.join('|')}`, `DIEM|${t}_J|${j.join('|')}`, `F|${t}|${t}_I|${t}_J|${td}|${lb}|${st}|0`);
  for (const [ten, H, B, tw, tf] of [['H400', 0.4, 0.4, 0.013, 0.021], ['H300', 0.3, 0.3, 0.01, 0.015], ['H350', 0.35, 0.35, 0.012, 0.019]]) {
    const s = KP.calc.tietDien.tinh({ ten, kieu: 'H', H: H * 1000, B: B * 1000, tw: tw * 1000, tf: tf * 1000 });
    d.push(['TD', ten, 'I', 'SS400', H, B, tf, tw, B, tf, s.A / 1e4, 0, 0, 0, s.Jy / 1e8, s.Jx / 1e8, s.Wy / 1e6, s.Wx / 1e6, 0, 0, s.iy / 100, s.ix / 100].join('|'));
  }
  d.push(['TD', 'D400x600', 'Rectangular', 'C30', 0.6, 0.4, 0, 0, 0, 0, 0.24, 0.2, 0.2, 0.005, 0.0032, 0.0072, 0.016, 0.024, 0, 0, 0.115, 0.173].join('|'));
  d.push('VL|SS400|210000000|245000|400000', 'VL|C30|32500000|17000|0');
  // ô sàn S180 (vỏ 4 nút, dày 0,18 m) – M11 âm ở mép (gối), dương ở giữa; M22 nhỏ hơn
  d.push('DIEM|A1|0|20|0', 'DIEM|A2|6|20|0', 'DIEM|A3|6|26|0', 'DIEM|A4|0|26|0', 'A|S180|A1,A2,A3,A4', 'AP|S180|SAN180', 'PS|SAN180|C30|0.18', 'GA|HE_CHONG|S180');
  [['A1', -46, -20], ['A2', -40, -18], ['A3', 30, 12], ['A4', 28, 10]].forEach(([p, m11, m22]) => {
    d.push(['NLV', 'S180', 'ULS', p, m11, m22, 0, 15, 8].join('|'), ['NLV', 'S180', 'SLS', p, m11 / 1.25, m22 / 1.25, 0, 12, 6].join('|'), ['NLV', 'S180', 'SLSDH', p, m11 / 2, m22 / 2, 0, 7, 4].join('|'));
  });
  d.push('G|HE_CHONG|S1,X1,C1,D1', 'GP|HE_CHONG|S1_I', 'CHON|D1', 'TH|ULS', 'TH|SLS', 'TH|SLSDH', 'LC|Dead');
  const nl = (t, th, sta, P, V2, V3, T, M2, M3) => d.push(['NL', t, th, sta, P, V2, V3, T, M2, M3].join('|'));
  // S1: nén 890 kN (ULS); M3 lớn nhất |−25| tại đầu J
  [[0, -890, 3, 1, 0, 5, 15], [5, -890, 0, 1, 0, 4, 20], [10, -885, -3, 1, 0, 2, -25]].forEach((r) => { nl('S1', 'ULS', ...r); nl('S1', 'SLS', r[0], r[1] * 0.75, r[2] * 0.75, r[3], 0, r[5] * 0.75, r[6] * 0.75); });
  // X1: nén 237 kN
  [[0, -237.45, 2, 0, 0, 3, 8], [4.2426, -230, -2, 0, 0, -6, -12]].forEach((r) => nl('X1', 'ULS', ...r));
  // C1: nén 598,6; kéo 20 kN ở tổ hợp SLS (để thử bao)
  [[0, -598.6, 5, 4, 0, 10, 30], [4, -590, 5, 4, 0, -12, -35]].forEach((r) => { nl('C1', 'ULS', ...r); });
  nl('C1', 'SLS', 0, 20, 0, 0, 0, 0, 0);
  // D1: dầm 8 m – ETABS M3 âm ở gối
  const dam = [[0, -180, 120], [2, 40, 60], [4, 130, 0], [6, 45, -60], [8, -170, -118]];
  dam.forEach(([x, M, V]) => { nl('D1', 'ULS', x, 0, V, 0, 0, 0, M); nl('D1', 'SLS', x, 0, V / 1.2, 0, 0, 0, M / 1.2); nl('D1', 'SLSDH', x, 0, V / 1.6, 0, 0, 0, M / 1.6); });
  fs.writeFileSync(file, d.join('\n'));
}
function chay(duLieu) {
  const fileMoHinh = path.join(tam, 'mo-hinh.txt'); viet(fileMoHinh);
  const vao = path.join(tam, 'vao.json'), ra = path.join(tam, 'ra.json');
  fs.writeFileSync(vao, JSON.stringify({ lenh: 'thanh-doc', duongDanEtabs: thuMucGiaLap, thuNghiem: true, duLieu }));
  spawnSync('dotnet', [path.join(thuMucCauNoi, 'MctEtabs.dll'), '--yeu-cau', vao, '--ket-qua', ra], { env: Object.assign({}, env0, { MCT_GIA_LAP_KINGPOST: fileMoHinh }), encoding: 'utf8' });
  return JSON.parse(fs.readFileSync(ra, 'utf8'));
}
const ok = (t) => console.log('✔ ' + t);
const gan = (a, b, e) => assert.ok(Math.abs(a - b) <= (e || 1e-6), a + ' ≠ ' + b);
const st0 = (id) => JSON.parse(JSON.stringify(HAM.bai[id].macDinh()));

// 1. đọc mọi thanh, mọi phương; tiết diện I và chữ nhật
const r = chay({ nguon: 'group', group: 'HE_CHONG', toHop: ['ULS', 'SLS', 'SLSDH'] });
assert.strictEqual(r.ok, true, r.loi);
const k = r.ketQua;
assert.strictEqual(k.vo.length, 1); assert.strictEqual(k.vo[0].tietDien, 'SAN180'); assert.strictEqual(k.vo[0].day, 0.18); assert.strictEqual(k.vo[0].diem.length, 4);
assert.strictEqual(k.noiLucVo.length, 12); assert.deepStrictEqual(k.noiLucVo[0].slice(0, 4), [0, 0, 0, -46]);
assert.strictEqual(k.cot, undefined); assert.strictEqual(k.thanh.length, 4, 'đủ 4 thanh (không bỏ thanh ngang / xiên)');
const th = Object.fromEntries(k.thanh.map((t) => [t.ten, t]));
gan(th.S1.L, 10); gan(th.X1.L, 4.2426); gan(th.C1.L, 4); gan(th.D1.L, 8); assert.strictEqual(th.X1.zJ, -1);
assert.strictEqual(k.tietDien.D400x600.T3, 0.6); assert.strictEqual(k.tietDien.D400x600.T2, 0.4); assert.strictEqual(k.tietDien.H300.Tw, 0.01);
assert.deepStrictEqual(k.toHop, ['ULS', 'SLS', 'SLSDH']);
assert.ok(r.buoc.some((b) => /4 thanh/.test(b.chiTiet)));
assert.deepStrictEqual(['S1', 'X1', 'C1', 'D1'].map((t) => E.phuong(th[t])), ['ngang', 'xien', 'dung', 'ngang']);
ok('thanh-doc: 4 thanh mọi phương, L, toạ độ, tiết diện I + chữ nhật, 3 tổ hợp');
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(r, null, 1));

// 2. hệ chống thép: S1, X1, C1 (bỏ dầm BTCT); bao nội lực; e0 = 1 %L mặc định cho cột đứng
{
  const s = st0('he-chong-thep'), a = E.ap['he-chong-thep'](s, k);
  assert.strictEqual(a.so, 3); assert.ok(a.canhBao.some((x) => /D400x600/.test(x)));
  const d = Object.fromEntries(s.dong.map((x) => [x.ten, x]));
  assert.deepStrictEqual([d['S1 B1'].H, d['S1 B1'].B, d['S1 B1'].tw, d['S1 B1'].tf, d['S1 B1'].L], [400, 400, 13, 21, 10]);
  gan(d['S1 B1'].P, 890); gan(d['S1 B1'].M3, 25); gan(d['S1 B1'].M2, 5); gan(d['S1 B1'].V2, 3);
  assert.strictEqual(d['S1 B1'].loai, 'Shoring'); assert.strictEqual(d['X1 B1'].loai, 'Chống xiên'); assert.strictEqual(d['C1 T1'].loai, 'Khác');
  gan(d['C1 T1'].P, 598.6); assert.strictEqual(d['C1 T1'].e0, 1); assert.strictEqual(d['S1 B1'].e0, '');
  const kq = HAM.bai['he-chong-thep'].tinh(s); assert.deepStrictEqual(kq.loi, []); assert.strictEqual(kq.dong.length, 3);
  assert.strictEqual(kq.dong.find((x) => x.in.ten === 'C1 T1').lechTam != null, true);
  ok('hệ chống thép: 3 thanh H, N nén = −P, bao |M|, e0 1 %L cho cột → tính được (max ' + kq.mx.heSoSd.toFixed(3) + ')');
}
// 3. liên kết hệ chống: dòng mới chưa có n → "chưa đủ số liệu", không kết luận
{
  const s = st0('lien-ket-chong'); s.u = []; s.ct = [];
  E.ap['lien-ket-chong'](s, k);
  assert.strictEqual(s.bu.length, 3, 'bỏ dầm D1 (N = 0)'); gan(s.bu.find((x) => x.ten === 'X1 B1').N, 237.45); assert.strictEqual(s.bu.find((x) => x.ten === 'X1 B1').alpha, 45);
  let kq = HAM.bai['lien-ket-chong'].tinh(s); assert.ok(kq.loi.length > 0, 'thiếu n → chưa kiểm tra');
  s.bu.forEach((x) => { x.n = 8; }); kq = HAM.bai['lien-ket-chong'].tinh(s); assert.deepStrictEqual(kq.loi, []);
  ok('liên kết hệ chống: N từ ETABS; thiếu n bố trí → chưa kiểm tra; nhập n → tính được');
}
// 4. dầm BTCT: gối trái / nhịp / gối phải; M tính toán ULS, Mtc SLS, Mdh SLSDH
{
  const s = st0('kt-dam'); s.etabsTD = { toHop: 'ULS', toHopTc: 'SLS', toHopDh: 'SLSDH' };
  const a = E.ap['kt-dam'](s, k);
  assert.strictEqual(a.so, 3);
  const d = s.dong; assert.deepStrictEqual(d.map((x) => x.viTri), ['goiT', 'nhip', 'goiP']);
  assert.deepStrictEqual([d[0].b, d[0].h], [400, 600]);
  gan(d[0].M, -180); gan(d[1].M, 130); gan(d[2].M, -170); gan(d[0].Q, 120); gan(d[2].Q, 118);
  gan(d[0].Mtc, -150); gan(d[1].Mdh, 81.25); gan(s.nhip[0].L, 8);
  assert.ok(a.canhBao.some((x) => /cốt thép/.test(x)));
  d.forEach((x) => { x.keo = '4d22'; x.nen = '2d18'; x.dai = '2d8a150'; });
  const kq = HAM.bai['kt-dam'].tinh(s); assert.deepStrictEqual(kq.loi, []);
  ok('kiểm tra dầm: 3 tiết diện, M ULS / Mtc SLS / Mdh SLSDH, Q, L nhịp → tính được');
}
// 5. đầu cọc, cọc đỡ kingpost, liên kết BCTT
{
  const s = st0('dau-coc'); E.ap['dau-coc'](s, k); assert.strictEqual(s.dong.length, 3); assert.strictEqual(s.dong[0].Rb, 17); assert.deepStrictEqual(HAM.bai['dau-coc'].tinh(s).loi, []);
  const c = { Nd: 0 }; E.ap['coc-kingpost'](c, k); gan(c.Nd, 890);
  const b = { noi: { dong: [] }, coc: { dong: [] } }; E.ap['lien-ket-bctt'](b, k); gan(b.coc.dong.find((x) => x.ten === 'C1 T1').Fp, -598.6); gan(b.noi.dong.find((x) => x.ten === 'C1 T1').M3, 35);
  ok('đầu cọc, cọc đỡ kingpost (Nd), liên kết BCTT (mối nối, Fp)');
}
// 5b. kiểm tra sàn từ lực vỏ; mối nối kingpost theo cao độ
{
  const s = st0('kt-san'); s.etabsTD = { toHop: 'ULS', toHopTc: 'SLS', toHopDh: 'SLSDH', phuongM: 'M11' };
  const a = E.ap['kt-san'](s, k); assert.strictEqual(a.so, 2);
  assert.deepStrictEqual(s.dong.map((x) => [x.ten, x.viTri, x.h, x.M, x.Mtc, x.Mdh]), [['S180 (M11)', 'goiT', 180, -46, -36.8, -23], ['S180 (M11)', 'nhip', 180, 30, 24, 15]]);
  s.dong.forEach((x) => { x.keo = '10d12'; x.nen = '5d10'; });
  assert.deepStrictEqual(HAM.bai['kt-san'].tinh(s).loi, []);
  const b = { etabsTD: { zNoi: 0 }, noi: { dong: [] }, coc: { dong: [] } }; E.ap['lien-ket-bctt'](b, k);
  const n0 = b.noi.dong.find((x) => /^C1 T1/.test(x.ten)); gan(n0.M3, 35); gan(n0.M2, 12);
  b.etabsTD.zNoi = -4; E.ap['lien-ket-bctt'](b, k); const n4 = b.noi.dong.find((x) => /^C1 T1/.test(x.ten)); gan(n4.M3, 30); gan(n4.M2, 10);
  assert.ok(b.noi.dong.every((x) => !/^S1 /.test(x.ten)), 'thanh ngang không qua cao độ mối nối');
  ok('kiểm tra sàn: M11 gối / nhịp từ lực vỏ (ULS, SLS, SLSDH), h = chiều dày vỏ; mối nối kingpost theo cao độ z');
}
// 6. đọc theo đối tượng đang chọn
{
  const r2 = chay({ nguon: 'chon', toHop: ['*'] });
  assert.strictEqual(r2.ok, true, r2.loi); assert.deepStrictEqual(r2.ketQua.thanh.map((t) => t.ten), ['D1']);
  ok('lấy theo đối tượng đang chọn, "*" = mọi tổ hợp');
}
console.log('Cầu nối thanh-doc + điền bài: đạt.');
