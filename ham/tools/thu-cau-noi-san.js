// Thử lệnh cầu nối "san-doc" (ETABS) với ETABSv1.dll GIẢ LẬP, cần .NET SDK 8:   node ham/tools/thu-cau-noi-san.js
// Mô hình giả lập có mô men đúng bảng tính võng Excel → cầu nối → nhapMoHinh → HAM.calc.ttgh2.vong phải ra f = 18,713 mm như Excel.
'use strict';
const { execFileSync, spawnSync } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
globalThis.window = globalThis;
const GOC = path.join(__dirname, '..'), ETABS_DIR = path.join(GOC, '..', 'mong-cau-thap', 'desktop', 'etabs');
const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'thu-san-'));
const giaLapDir = path.join(tam, 'ETABS 23 giả lập'), cauNoiDir = path.join(tam, 'cau-noi');
const env0 = Object.assign({}, process.env, { DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'gia-lap', 'ETABSv1.csproj'), '-c', 'Release', '-o', giaLapDir, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'MctEtabs', 'MctEtabs.csproj'), '-c', 'Release', '-o', cauNoiDir, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });
for (const f of ['vat-lieu', 'san-chong', 'ttgh2', 'nhap-mo-hinh']) require(path.join(GOC, 'js/calc', f + '.js'));
const HAM = globalThis.HAM, { viet, MTT, MHT } = require('./gia-lap-san.js');

function chay(duLieu, tuyChon = {}) {
  const fileMoHinh = path.join(tam, 'mo-hinh-' + Math.random().toString(36).slice(2) + '.txt');
  viet(fileMoHinh, tuyChon);
  const vao = path.join(tam, 'vao.json'), ra = path.join(tam, 'ra.json');
  fs.writeFileSync(vao, JSON.stringify({ lenh: 'san-doc', duongDanEtabs: giaLapDir, thuNghiem: true, duLieu }));
  spawnSync('dotnet', [path.join(cauNoiDir, 'MctEtabs.dll'), '--yeu-cau', vao, '--ket-qua', ra], { env: Object.assign({}, env0, { MCT_GIA_LAP_KINGPOST: fileMoHinh }), encoding: 'utf8' });
  return JSON.parse(fs.readFileSync(ra, 'utf8'));
}
const ok = (t) => console.log('✔ ' + t);
const gan = (a, e, m) => assert.ok(Math.abs(a - e) <= 1e-6 * Math.max(1, Math.abs(e)), `${m}: ${a} ≠ ${e}`);

// 1. đọc danh sách (chưa chọn tổ hợp)
let r = chay({ muc: 'dam', nguon: 'group', group: 'DAM' });
assert.ok(r.ok, JSON.stringify(r.loi)); assert.deepStrictEqual(r.ketQua.group.sort(), ['DAM', 'DAM_RONG', 'MEP']);
assert.strictEqual(r.ketQua.dam.length, 2); assert.ok(r.ketQua.dam.every((d) => !/C1/.test(d.ten)), 'thanh đứng phải bị bỏ');
assert.deepStrictEqual(r.ketQua.loadCase, ['DEAD', 'LIVE']); assert.ok(r.ketQua.toHopCo.includes('Comb1'));
ok('đọc danh sách: group, tổ hợp, load case; 2 dầm, bỏ thanh đứng');

// 2. nội lực dầm → 7 tiết diện → võng
r = chay({ muc: 'dam', nguon: 'group', group: 'DAM', toHop: ['DEAD', 'LIVE'] });
assert.ok(r.ok, JSON.stringify(r.loi)); const k = r.ketQua;
assert.strictEqual(k.noiLuc.length, 2 * 2 * 7); gan(k.dam[0].L, 8, 'L'); gan(k.tietDien.CN220x600.b, 0.22, 'b'); gan(k.tietDien.CN220x600.h, 0.6, 'h');
gan(k.vatLieu.BT.fc, 15000, 'fc'); gan(k.vatLieu.BT.E, 27500000, 'E');
if (process.env.XUAT_THU) fs.writeFileSync(path.join(process.env.XUAT_THU, 'etabs-dam.json'), JSON.stringify(r));
const nh = HAM.calc.nhapMoHinh.damTuEtabs(k, 'D1', { tt: ['DEAD'], ht: ['LIVE'] });
assert.deepStrictEqual(nh.loi, []); assert.strictEqual(nh.tietDien.length, 7);
nh.tietDien.forEach((t, i) => { gan(t.Mtt, MTT[i], 'Mtt ' + i); gan(t.Mht, MHT[i], 'Mht ' + i); });
gan(nh.b, 220, 'b mm'); gan(nh.h, 600, 'h mm');
const AS = [5, 3, 3, 5, 3, 3, 5];
const vong = HAM.calc.ttgh2.vong({ cheDo: 'excel', betong: 'B20', thep: 'CB400-V', b: nh.b, h: nh.h, L: nh.L, psi: 0.3, doAm: 'Lớn hơn 75',
  tietDien: nh.tietDien.map((t, i) => ({ ten: t.ten, Mtt: t.Mtt, Mht: t.Mht, a0: 30, a0p: 30, As: { n: AS[i], d: 22 }, Asp: { n: 3, d: 22 } })) });
gan(vong.f, 18.713105701803503, 'f'); assert.ok(vong.dat);
ok('ETABS giả lập → cầu nối → 7 tiết diện → võng f = ' + vong.f.toFixed(3) + ' mm (đúng bảng tính Excel)');

// 3. đảo dấu và cảnh báo dấu
const dao = HAM.calc.nhapMoHinh.damTuEtabs(k, 'D1', { tt: ['DEAD'], ht: ['LIVE'], dauM3: -1 });
gan(dao.tietDien[3].Mtt, -MTT[3], 'đảo dấu'); assert.ok(dao.canhBao, 'phải nhắc kiểm tra dấu'); assert.ok(!nh.canhBao, 'dấu đúng thì không cảnh báo');
ok('đảo dấu M3 và cảnh báo dấu bất thường');

// 4. chuyển vị điểm (độ cứng sàn)
r = chay({ muc: 'chuyen-vi', nguon: 'group', group: 'MEP', toHop: ['LIVE'] });
assert.ok(r.ok, JSON.stringify(r.loi)); assert.strictEqual(r.ketQua.diem.length, 5);   // 4 điểm của group + điểm lẻ P_LE do giả lập luôn trả kèm
if (process.env.XUAT_THU) fs.writeFileSync(path.join(process.env.XUAT_THU, 'etabs-chuyen-vi.json'), JSON.stringify(r));
const cv = HAM.calc.nhapMoHinh.chuyenViTuEtabs(r.ketQua, 'LIVE', 'U1'); assert.deepStrictEqual(cv.loi, []); assert.strictEqual(cv.soDiem, 5);
ok('chuyển vị 5 điểm của group MEP: Δ = ' + cv.delta.toFixed(3) + ' mm');

// 5. lỗi
r = chay({ muc: 'dam', nguon: 'group', group: 'KHONG_CO', toHop: ['DEAD'] });
assert.ok(!r.ok && /KHONG_CO/.test(r.loi) && r.danhSach && r.danhSach.group.length === 3, JSON.stringify(r.loi));
r = chay({ muc: 'dam', nguon: 'group', group: 'DAM', toHop: ['DEAD'] }, { chuaPhanTich: true });
assert.ok(!r.ok && /phan tich/.test(r.loi), JSON.stringify(r.loi));
r = chay({ muc: 'dam', nguon: 'group', group: 'DAM_RONG', toHop: ['DEAD'] });
assert.ok(!r.ok && /dam/.test(r.loi), JSON.stringify(r.loi));
r = chay({ muc: 'dam', nguon: 'group', group: 'DAM', toHop: ['XYZ'] });
assert.ok(!r.ok && /XYZ/.test(r.loi), JSON.stringify(r.loi));
r = chay({ muc: 'san', nguon: 'group', group: 'DAM' }); assert.ok(!r.ok);
ok('lỗi: group không có (trả danh sách), chưa phân tích, group chỉ có thanh đứng, tổ hợp không có, muc sai');
console.log('Tất cả tình huống cầu nối san-doc đạt');
