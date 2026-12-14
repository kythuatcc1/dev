// Đóng gói phần mềm CC1 Tính toán (mọi module) thành chương trình Windows (.exe) bằng Electron.
//   cd nen-tang/desktop
//   npm install            (lần đầu)
//   npm run dong-goi       → dist/CC1TinhToan-win32-x64/CC1TinhToan.exe
// Gói gồm: vỏ (main.js, preload.js, trang-chu.html, dang-nhap.html) + nen-tang/ + từng module (giữ nguyên đường dẫn tương đối
// giữa các thư mục: kingpost/index.html dùng ../nen-tang, ../mong-cau-thap/js; ham/index.html dùng ../on-dinh-day/js, ../kingpost/js) + cầu nối ETABS (resources/cau-noi-etabs).
// Giấy phép Supabase: cần supabase-config.json + giay-phep-khoa.json (ở đây hoặc mong-cau-thap/desktop); --khong-bao-mat chỉ để thử nội bộ.
'use strict';
const fs = require('fs');
const path = require('path');
const { packager } = require('@electron/packager');
const { execFileSync } = require('child_process');
const { dongGoi } = require('./ma-hoa.js');

const GOC = path.resolve(__dirname, '..', '..');
const MCT_DESKTOP = path.join(GOC, 'mong-cau-thap', 'desktop');
const TAM = path.join(__dirname, 'build', 'app');
const RA = path.join(__dirname, 'dist');
const pkg = require('./package.json');

// file của vỏ: tìm ở nen-tang/desktop trước, không có thì lấy của vỏ móng cẩu tháp (dùng chung)
function tep(ten) {
  const ung = [path.join(__dirname, ten), path.join(MCT_DESKTOP, ten)];
  return ung.find(function (f) { return fs.existsSync(f); });
}

fs.rmSync(path.join(__dirname, 'build'), { recursive: true, force: true });
fs.mkdirSync(TAM, { recursive: true });
// nền tảng + module (chỉ phần chạy, không kèm tests / tools / docs / desktop / excel)
const CHEP = {
  'nen-tang': ['css', 'js', 'vendor'],
  'kingpost': ['index.html', 'js'],
  'tuong-vay': ['index.html', 'js'],
  'mong-cau-thap': ['index.html', 'css', 'js', 'vendor'],
  'ham': ['index.html', 'js'],            // dùng thêm ../on-dinh-day/js, ../kingpost/js, ../tuong-vay/ (bước ngoài)
  'on-dinh-day': ['index.html', 'js']
};
if (fs.existsSync(path.join(GOC, 'kingpost', 'mau-excel'))) CHEP.kingpost.push('mau-excel');   // file Excel mẫu (không có trong Git)
const MA = path.join(__dirname, 'build', 'ma');   // mã nguồn module: chép vào đây rồi mã hoá thành goi.bin (không để bản rõ trong gói)
const khongBaoMat0 = process.argv.includes('--khong-bao-mat');
Object.keys(CHEP).forEach(function (thuMuc) {
  CHEP[thuMuc].forEach(function (f) { fs.cpSync(path.join(GOC, thuMuc, f), path.join(khongBaoMat0 ? TAM : MA, thuMuc, f), { recursive: true }); });
});
for (const f of ['main.js', 'ma-hoa.js', 'preload.js', 'trang-chu.html', 'dang-nhap.html', 'preload-dang-nhap.js', 'giay-phep.js', 'goi-plaxis.js', 'huong-dan.html', 'preload-huong-dan.js', 'icon.png']) {
  const nguon = tep(f);
  if (!nguon) { console.error('Thiếu ' + f); process.exit(1); }
  fs.copyFileSync(nguon, path.join(TAM, f));
}
fs.writeFileSync(path.join(TAM, 'package.json'), JSON.stringify({
  name: 'cc1-tinh-toan', productName: 'CC1TinhToan', version: pkg.version, description: pkg.description, main: 'main.js', private: true
}, null, 2));

const khongBaoMat = process.argv.includes('--khong-bao-mat');
for (const f of ['supabase-config.json', 'giay-phep-khoa.json']) {
  const nguon = tep(f);
  if (nguon) fs.copyFileSync(nguon, path.join(TAM, f));
  else if (!khongBaoMat) {
    console.error('Thiếu ' + f + ' (nen-tang/desktop hoặc mong-cau-thap/desktop) – xem mong-cau-thap/supabase/README.md. ' +
      '(Chỉ thử nội bộ: thêm --khong-bao-mat để đóng gói bản KHÔNG có đăng nhập.)');
    process.exit(1);
  }
}
if (khongBaoMat) {
  ['supabase-config.json', 'giay-phep-khoa.json'].forEach(function (f) { fs.rmSync(path.join(TAM, f), { force: true }); });
  console.warn('CẢNH BÁO: bản đóng gói KHÔNG có đăng nhập / giấy phép – chỉ để thử nội bộ, không phát hành.');
}

// Khoá mã hoá mã nguồn: lấy từ bảng khoa_ma của Supabase (chỉ service_role đọc được) qua Management API; hoặc biến môi trường CC1_KHOA_MA.
function layKhoaMa() {
  if (process.env.CC1_KHOA_MA) return process.env.CC1_KHOA_MA.trim();
  const cfg = JSON.parse(fs.readFileSync(path.join(TAM, 'supabase-config.json'), 'utf8'));
  const ref = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(cfg.url)[1];
  const hd = ['-s', '-m', '40', '-X', 'POST', 'https://api.supabase.com/v1/projects/' + ref + '/database/query', '-H', 'Content-Type: application/json'];
  if (process.env.SUPABASE_ACCESS_TOKEN) hd.push('-H', 'Authorization: Bearer ' + process.env.SUPABASE_ACCESS_TOKEN);
  hd.push('-d', JSON.stringify({ query: "select khoa from public.khoa_ma where id='ma-nguon-v1'" }));
  const kq = JSON.parse(execFileSync('curl', hd, { encoding: 'utf8' }));
  if (!Array.isArray(kq) || !kq[0] || !kq[0].khoa) throw new Error('Không lấy được khoá mã hoá (đặt SUPABASE_ACCESS_TOKEN hoặc CC1_KHOA_MA)');
  return kq[0].khoa;
}
if (!khongBaoMat) {
  try {
    const n = dongGoi(MA, path.join(TAM, 'goi.bin'), layKhoaMa());
    console.log('Đã mã hoá ' + n + ' file mã nguồn vào goi.bin');
  } catch (e) { console.error('Lỗi mã hoá mã nguồn: ' + e.message); process.exit(1); }
}

// cầu nối PLAXIS: thư mục chỉ có plaxis_doc.py (Python chạy ngoài asar)
fs.rmSync(path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'cau-noi-plaxis'), { recursive: true, force: true });
fs.mkdirSync(path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'cau-noi-plaxis'), { recursive: true });
fs.copyFileSync(path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'plaxis_doc.py'), path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'cau-noi-plaxis', 'plaxis_doc.py'));
// Python nhúng (kèm plxscripting) để kết nối PLAXIS tự động; dựng lần đầu cần mạng
const PY_NHUNG = path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'python-nhung');
if (!fs.existsSync(path.join(PY_NHUNG, 'python.exe'))) execFileSync('node', [path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'dung-python-nhung.js')], { stdio: 'inherit' });
const CAU_NOI = path.join(MCT_DESKTOP, 'etabs', 'cau-noi-etabs');
if (!fs.existsSync(path.join(CAU_NOI, 'MctEtabs.dll'))) {
  console.error('Chưa biên dịch cầu nối ETABS: cd mong-cau-thap/desktop && npm run build-cau-noi (cần .NET SDK 8).');
  process.exit(1);
}

const linux = process.argv.includes('--linux');
packager({
  dir: TAM, out: RA, overwrite: true, platform: linux ? 'linux' : 'win32', arch: 'x64',
  electronVersion: require('electron/package.json').version, asar: true,
  name: 'CC1TinhToan', executableName: 'CC1TinhToan', icon: path.join(MCT_DESKTOP, 'icon.ico'),
  extraResource: [CAU_NOI, path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'cau-noi-plaxis'), PY_NHUNG],   // → resources/cau-noi-etabs/, cau-noi-plaxis/, python-nhung/
  appVersion: pkg.version, appCopyright: 'CC1',
  win32metadata: { CompanyName: 'CC1', FileDescription: 'CC1 Tính toán', ProductName: 'CC1 Tính toán', InternalName: 'CC1TinhToan', OriginalFilename: 'CC1TinhToan.exe' }
}).then(async function (thuMuc) {
  // Cầu chì Electron: tắt chạy như Node, biến môi trường / tham số gỡ lỗi; chỉ nạp mã từ asar
  const { flipFuses, FuseVersion, FuseV1Options } = require('@electron/fuses');
  for (const d of thuMuc) {
    const exe = path.join(d, linux ? 'CC1TinhToan' : 'CC1TinhToan.exe');
    await flipFuses(exe, { version: FuseVersion.V1, resetAdHocDarwinSignature: false,
      [FuseV1Options.RunAsNode]: false, [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false, [FuseV1Options.OnlyLoadAppFromAsar]: true, [FuseV1Options.EnableCookieEncryption]: true });
  }
  thuMuc.forEach(function (d) {
    const loc = path.join(d, 'locales');   // chỉ giữ tiếng Việt, tiếng Anh
    if (fs.existsSync(loc)) fs.readdirSync(loc).forEach(function (f) { if (!/^(en-US|vi)\.pak$/.test(f)) fs.rmSync(path.join(loc, f)); });
    console.log('Đã đóng gói: ' + path.relative(process.cwd(), d));
  });
}).catch(function (e) {
  console.error('Lỗi đóng gói: ' + e.message);
  process.exit(1);
});
