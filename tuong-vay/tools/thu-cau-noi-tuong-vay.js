// Thử lệnh cầu nối "tuong-vay-doc" với ETABSv1.dll GIẢ LẬP (không cần ETABS), cần .NET SDK 8:
//   node tuong-vay/tools/thu-cau-noi-tuong-vay.js
// Mô hình giả lập: 4 tầng (T1 ở 0 m … B3 ở −10,5 m), tường W1, 2 tổ hợp → cầu nối đọc → nhap-so-lieu.js đổi sang kN/m theo cao độ.
'use strict';
const { execFileSync, spawnSync } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const GOC = path.join(__dirname, '..');
const ETABS_DIR = path.join(GOC, '..', 'mong-cau-thap', 'desktop', 'etabs');
const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'thu-tuong-vay-'));
const thuMucGiaLap = path.join(tam, 'ETABS 23 giả lập');
const thuMucCauNoi = path.join(tam, 'cau-noi');
const env0 = Object.assign({}, process.env, { DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'gia-lap', 'ETABSv1.csproj'), '-c', 'Release', '-o', thuMucGiaLap, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'MctEtabs', 'MctEtabs.csproj'), '-c', 'Release', '-o', thuMucCauNoi, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });
require(path.join(GOC, 'js/calc/nhap-so-lieu.js'));
const TV = globalThis.TV;

const MO_HINH = ['FILE|D:\\DuAn\\Ham.EDB', 'BASE|-10.5', 'TANG|B3|-7', 'TANG|B2|-3.5', 'TANG|B1|-0.5', 'TANG|T1|0',
  'PIER|W1', 'PIER|W2', 'TH|ULS1', 'TH|ULS2', 'LC|Dead',
  'LUC|W1|T1|ULS1|Top|-2000|1|1|0|1|1', 'LUC|W1|T1|ULS1|Bottom|-2100|1|1|0|1|1', 'LUC|W1|B1|ULS1|Top|-2150|1|1|0|1|1', 'LUC|W1|B1|ULS1|Bottom|-2300|1|1|0|1|1',
  'LUC|W1|B2|ULS2|Bottom|-2600|1|1|0|1|1', 'LUC|W2|B3|ULS1|Bottom|-3000|1|1|0|1|1'].join('\n');

function chay(duLieu, thamSo = {}) {
  const fileMoHinh = path.join(tam, 'mo-hinh.txt');
  fs.writeFileSync(fileMoHinh, MO_HINH + (thamSo.chuaPhanTich ? '\nCHUA_PHAN_TICH' : ''));
  const vao = path.join(tam, 'vao.json'), ra = path.join(tam, 'ra.json');
  fs.writeFileSync(vao, JSON.stringify({ lenh: 'tuong-vay-doc', duongDanEtabs: thuMucGiaLap, thuNghiem: true, duLieu }));
  spawnSync('dotnet', [path.join(thuMucCauNoi, 'MctEtabs.dll'), '--yeu-cau', vao, '--ket-qua', ra],
    { env: Object.assign({}, env0, { MCT_GIA_LAP_TUONG: fileMoHinh }), encoding: 'utf8' });
  return JSON.parse(fs.readFileSync(ra, 'utf8'));
}
const ok = (ten) => console.log('✔ ' + ten);

{
  const r = chay({});
  assert.strictEqual(r.ok, true, r.loi);
  assert.deepStrictEqual(r.ketQua.pier, ['W1', 'W2']);
  assert.deepStrictEqual(r.ketQua.toHopCo, ['ULS1', 'ULS2']);
  assert.deepStrictEqual(r.ketQua.tang.map((t) => t.ten), ['B3', 'B2', 'B1', 'T1']);
  assert.strictEqual(r.ketQua.cotDay, -10.5);
  assert.strictEqual(r.ketQua.luc, undefined);
  ok('đọc danh sách: pier, tổ hợp, tầng, đáy mô hình');
}
{
  const r = chay({ toHop: ['*'] });
  assert.strictEqual(r.ok, true, r.loi);
  assert.strictEqual(r.ketQua.luc.length, 6);
  const n = TV.calc.luaChonEtabs(r.ketQua, { rong: 2, pier: ['W1'] });
  // W1: T1 Top 0 m = −1000; T1 Bottom (−0,5) và B1 Top (−0,5): −1050, −1075; B1 Bottom (−3,5) = −1150; B2 Bottom (−7) = −1300
  assert.deepStrictEqual(n.map((x) => x.z), [0, -0.5, -3.5, -7]);
  assert.strictEqual(n[0].Nmin, -1000); assert.strictEqual(n[1].Nmin, -1075); assert.strictEqual(n[1].Nmax, -1050);
  assert.strictEqual(n[3].Nmin, -1300);
  const chiULS2 = TV.calc.luaChonEtabs(r.ketQua, { rong: 2, toHop: ['ULS2'] });
  assert.strictEqual(chiULS2.length, 1); assert.strictEqual(chiULS2[0].z, -7);
  ok('lấy mọi tổ hợp: 6 dòng Pier Forces → kN/m theo cao độ (Top / Bottom → cao độ tầng), lọc pier / tổ hợp');
}
{
  const r = chay({ toHop: ['ULS1'] }, { chuaPhanTich: true });
  assert.strictEqual(r.ok, false);
  assert.ok(/chua chay phan tich/i.test(r.loi), r.loi);
  const r2 = chay({ toHop: ['KHONG_CO'] });
  assert.strictEqual(r2.ok, false); assert.ok(/KHONG_CO/.test(r2.loi));
  ok('mô hình chưa phân tích / tổ hợp không có: báo lỗi rõ');
}
fs.rmSync(tam, { recursive: true, force: true });
console.log('Cầu nối tuong-vay-doc: đạt.');
