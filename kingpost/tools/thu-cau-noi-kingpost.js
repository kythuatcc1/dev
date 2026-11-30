// Thử lệnh cầu nối "kingpost-doc" với ETABSv1.dll GIẢ LẬP (không cần ETABS), cần .NET SDK 8:
//   node kingpost/tools/thu-cau-noi-kingpost.js
// Mô hình giả lập dựng từ chính số liệu Excel (tests/excel-tham-chieu.json: 24 cây × 4 Story, tổ hợp Comb1)
// → cầu nối đọc → etabs-nhap.js → tinh-tat-ca.js (chế độ excel) → phải khớp từng dòng kết quả Excel.
'use strict';
const { execFileSync, spawnSync } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const GOC = path.join(__dirname, '..');
const ETABS_DIR = path.join(GOC, '..', 'mong-cau-thap', 'desktop', 'etabs');
const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'thu-kingpost-'));
const thuMucGiaLap = path.join(tam, 'ETABS 23 giả lập');
const thuMucCauNoi = path.join(tam, 'cau-noi');
const env0 = Object.assign({}, process.env, { DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'gia-lap', 'ETABSv1.csproj'), '-c', 'Release', '-o', thuMucGiaLap, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });
execFileSync('dotnet', ['build', path.join(ETABS_DIR, 'MctEtabs', 'MctEtabs.csproj'), '-c', 'Release', '-o', thuMucCauNoi, '--nologo', '-v', 'q'], { stdio: 'inherit', env: env0 });

require(path.join(GOC, 'js/data/he-so-phi-e.js'));
require(path.join(GOC, 'js/data/thep.js'));
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap'].forEach((f) => require(path.join(GOC, 'js/calc', f + '.js')));
const KP = globalThis.KP;
const REF = require(path.join(GOC, 'tests/excel-tham-chieu.json'));

const { viet, DAY } = require('./gia-lap-kingpost.js');   // mô hình ETABS giả lập từ số liệu Excel

function chay(duLieu, tuyChon = {}) {
  const fileMoHinh = path.join(tam, 'mo-hinh-' + Math.random().toString(36).slice(2) + '.txt');
  viet(fileMoHinh, tuyChon);
  const vao = path.join(tam, 'vao.json'), ra = path.join(tam, 'ra.json');
  fs.writeFileSync(vao, JSON.stringify({ lenh: 'kingpost-doc', duongDanEtabs: thuMucGiaLap, thuNghiem: true, duLieu }));
  spawnSync('dotnet', [path.join(thuMucCauNoi, 'MctEtabs.dll'), '--yeu-cau', vao, '--ket-qua', ra],
    { env: Object.assign({}, env0, { MCT_GIA_LAP_KINGPOST: fileMoHinh }), encoding: 'utf8' });
  return JSON.parse(fs.readFileSync(ra, 'utf8'));
}

const ok = (ten) => console.log('✔ ' + ten);
function gan(a, e, msg) { assert.ok(Math.abs(a - e) <= 1e-6 * Math.max(1, Math.abs(e)), `${msg}: app=${a} excel=${e}`); }

// 1. Chỉ đọc danh sách (chưa chọn tổ hợp)
{
  const r = chay({ nguon: 'group', group: 'KINGPOST' });
  assert.strictEqual(r.ok, true, r.loi);
  const k = r.ketQua;
  assert.deepStrictEqual(k.group.sort(), ['KHAC', 'KINGPOST']);
  assert.deepStrictEqual(k.toHopCo, ['Comb1', 'Comb2']);
  assert.deepStrictEqual(k.tang.map((t) => t.ten), ['B3', 'B2', 'B1', 'T1']);
  assert.strictEqual(k.cotDay, DAY);
  assert.strictEqual(k.cot.length, 96, 'chỉ lấy 96 cột đứng, bỏ dầm D1 và điểm trong group');
  assert.ok(r.buoc.some((b) => /bo qua 1 thanh khong dung/.test(b.chiTiet)));
  assert.strictEqual(k.tietDien.H400.T3, 0.4); assert.strictEqual(k.tietDien.H400.Tf, 0.021);
  assert.strictEqual(k.vatLieu.SS400.E, 210000000);
  assert.strictEqual(k.noiLuc, undefined);
  assert.ok(r.thuHam.some((h) => h.ten === 'SapModel.SetPresentUnits (tra lai)' && h.ok));
  ok('đọc danh sách: Story, group, tổ hợp, 96 cột đứng (bỏ dầm), tiết diện I, vật liệu; trả lại đơn vị');
}

// 2. Lấy nội lực Comb1 theo group → nhập → tính chế độ excel (bảng tay H400 = hàng 2H của Excel) → khớp từng dòng Excel
let nhap;
{
  const r = chay({ nguon: 'group', group: 'KINGPOST', toHop: ['Comb1'] });
  assert.strictEqual(r.ok, true, r.loi);
  assert.strictEqual(r.ketQua.noiLuc.length, 288);
  const h400Excel = REF.tietDien.find((t) => t.ten === 'H400');
  nhap = KP.calc.nhapTuEtabs(r.ketQua, { bangTay: { H400: Object.assign({ kieu: 'tay' }, h400Excel) } });
  assert.strictEqual(nhap.hopLe, true, nhap.loi.join('; '));
  const A = REF.khoiA;
  const st = {
    vatLieu: { E: REF.vatLieu.E, f: REF.vatLieu.f, gammaC: REF.vatLieu.gammaC, n: REF.vatLieu.n, mLechTam: REF.vatLieu.mLechTam },
    tietDien: nhap.tietDien, ganTietDien: nhap.ganTietDien, noiLuc: nhap.noiLuc,
    hinhHoc: {
      tang: [{ ten: 'L1', story: 'T1', cote: 0, hDam: 0.5 }, { ten: 'B1', story: 'B1', cote: -5.3, hDam: 0.5, daoThem: 2 },
        { ten: 'B2', story: 'B2', cote: -10.3, hDam: 0.5, daoThem: 2 }, { ten: 'B3', story: 'B3', cote: -14.8, hDam: 0.5, daoThem: 2 },
        { ten: 'B4', story: 'Base', cote: nhap.goiYTang.find((t) => t.ten === 'Base').cote, hDam: 0.5 }],
      dayDai: A.dayDai, betongLot: A.betongLot, lop: REF.khoiC.map((l) => ({ dinh: l.dinh, day: l.day, k: l.k })),
      E: A.E_kNm2, tdAlpha: { Ix: A.Ix, Iy: A.Iy, dX: A.dX, dY: A.dY }, muBo: REF.muBo
    },
    lechTam: 'M2', cheDo: 'excel', alphaTheoTietDien: false
  };
  const kq = KP.calc.tinhTatCa(st);
  assert.strictEqual(kq.hopLe, true, kq.loi.join('; '));
  assert.strictEqual(kq.dong.length, 288);
  // so theo (story, label, station)
  const khoa = (s, l, t) => s + '|' + l + '|' + (+t).toFixed(3);
  const theo = new Map(kq.dong.map((d) => [khoa(d.story, d.label, d.station), d]));
  REF.kiemTra.forEach((e) => {
    const nl = REF.noiLuc[e.dongNoiLuc];
    const a = theo.get(khoa(nl.story, nl.label, nl.station));
    gan(a.ktBen, e.KTben, `dòng ${e.dong} KT bền`); gan(a.ktOd, e.KTod, `dòng ${e.dong} KT ổn định`);
  });
  gan(kq.max.ktBen.giaTri, REF.tongHop.KTbenMax, 'max bền'); gan(kq.max.ktOd.giaTri, REF.tongHop.KTodMax, 'max ổn định');
  ok('ETABS giả lập → cầu nối → nhập → tính: 288/288 dòng khớp Excel (bảng tay H400 = 2H như Excel)');
}

// 3. Không có bảng tay: H400 lấy đúng chữ I 400x400x13x21 từ ETABS
{
  const r = chay({ nguon: 'group', group: 'KINGPOST', toHop: ['Comb1', 'Comb2'] });
  assert.strictEqual(r.ok, true, r.loi);
  assert.strictEqual(r.ketQua.noiLuc.length, 576);
  const n = KP.calc.nhapTuEtabs(r.ketQua);
  const s = n.tietDien.H400;
  assert.strictEqual(s.kieu, 'H'); assert.strictEqual(s.nguon, 'etabs-I'); assert.strictEqual(s.quyCach, 'H-400x400x13x21');
  assert.ok(Math.abs(s.A - 214.54) < 0.01, 'A = ' + s.A);
  assert.deepStrictEqual([...new Set(n.noiLuc.map((x) => x.combo))], ['Comb1', 'Comb2']);
  ok('hai tổ hợp, H400 đọc đúng chữ I đơn từ ETABS (A = 214,5 cm²)');
}

// 4. Lấy theo đối tượng đang chọn
{
  const r = chay({ nguon: 'chon', toHop: ['Comb1'] });
  assert.strictEqual(r.ok, true, r.loi);
  assert.strictEqual(r.ketQua.cot.length, 24);
  assert.ok(r.ketQua.cot.every((c) => c.story === 'B2'));
  ok('lấy cột đang chọn trong ETABS (24 cột Story B2)');
}

// 5. Lỗi có hướng dẫn
{
  let r = chay({ nguon: 'group', group: 'KHONG_CO' });
  assert.strictEqual(r.ok, false); assert.match(r.loi, /khong co group "KHONG_CO"/);
  r = chay({ nguon: 'group', group: 'KINGPOST', toHop: ['Comb1'] }, { chuaPhanTich: true });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.buocLoi, 'trang-thai-phan-tich'); assert.match(r.loi, /chua chay phan tich/);
  r = chay({ nguon: 'group', group: 'KINGPOST', toHop: ['ULS_KHONG_CO'] });
  assert.strictEqual(r.ok, false); assert.match(r.loi, /Khong co to hop/);
  assert.ok(r.thuHam.some((h) => h.ten === 'SapModel.SetPresentUnits (tra lai)' && h.ok), 'lỗi vẫn trả lại đơn vị');
  ok('lỗi: group không có, mô hình chưa phân tích, tổ hợp không có – báo rõ, vẫn trả lại đơn vị');
}

// 5b. Nút "lấy tự động" của app: toHop ["*"] = mọi tổ hợp; mô hình chưa phân tích thì tự chạy; lỗi vẫn trả danh sách để chọn lại
{
  let r = chay({ nguon: 'group', group: 'kingpost', toHop: ['*'], chayPhanTich: true }, { chuaPhanTich: true });
  assert.strictEqual(r.ok, true, r.loi);
  assert.deepStrictEqual(r.ketQua.toHop, ['Comb1', 'Comb2']);
  assert.strictEqual(r.ketQua.noiLuc.length, 576);
  assert.ok(r.buoc.some((b) => b.ten === 'trang-thai-phan-tich' && /Da chay phan tich/.test(b.chiTiet)), 'phải tự chạy phân tích');
  assert.ok(r.buoc.some((b) => b.ten === 'chon-cot' && /group KINGPOST/.test(b.chiTiet)), 'tên group không phân biệt hoa thường');
  r = chay({ nguon: 'group', group: 'KP', toHop: ['*'], chayPhanTich: true });
  assert.strictEqual(r.ok, false);
  assert.match(r.loi, /Cac group dang co: .*KINGPOST/);
  assert.deepStrictEqual(r.danhSach.group.sort(), ['KHAC', 'KINGPOST']);
  assert.deepStrictEqual(r.danhSach.toHopCo, ['Comb1', 'Comb2']);
  ok('lấy tự động: mọi tổ hợp (*), tự chạy phân tích khi chưa có kết quả; sai group → báo các group đang có + trả danh sách');
}

// 6. Chạy tay (như chay-thu.bat / cmd): --ghi tên file TƯƠNG ĐỐI phải ghi vào thư mục đang đứng,
//    không phải thư mục ETABS (cầu nối đổi thư mục làm việc khi nạp ETABSv1.dll – lỗi gặp trên máy thật:
//    UnauthorizedAccessException ghi vào C:\Program Files\…\ETABS 23\ket-qua-1.json)
{
  const fileMoHinh = path.join(tam, 'mo-hinh-tay.txt');
  viet(fileMoHinh);
  const dangDung = path.join(tam, 'thu muc nguoi dung');
  fs.mkdirSync(dangDung);
  const r = spawnSync('dotnet', [path.join(thuMucCauNoi, 'MctEtabs.dll'), '--lenh', 'kingpost-doc', '--thu-nghiem', '--etabs', thuMucGiaLap,
    '--group', 'KINGPOST', '--to-hop', 'Comb1', '--ghi', 'ket-qua-1.json'],
    { cwd: dangDung, env: Object.assign({}, env0, { MCT_GIA_LAP_KINGPOST: fileMoHinh }), encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /KET QUA: KET NOI THANH CONG/);
  assert.match(r.stdout, /soDongNoiLuc = 288/);
  assert.ok(r.stdout.indexOf('KET QUA:') < r.stdout.indexOf('DA GHI KET QUA DAY DU'), 'in kết quả trước, ghi file sau');
  assert.ok(fs.existsSync(path.join(dangDung, 'ket-qua-1.json')), 'file phải nằm ở thư mục đang đứng');
  assert.ok(!fs.existsSync(path.join(thuMucGiaLap, 'ket-qua-1.json')), 'không được ghi vào thư mục ETABS');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dangDung, 'ket-qua-1.json'), 'utf8')).ketQua.noiLuc.length, 288);
  ok('chạy tay: --ghi tên tương đối ghi đúng thư mục đang đứng (không vào thư mục ETABS), in màn hình trước');
}

fs.rmSync(tam, { recursive: true, force: true });
console.log('Tất cả tình huống cầu nối kingpost đạt');
