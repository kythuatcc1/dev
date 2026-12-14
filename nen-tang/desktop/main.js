// Vỏ chương trình Windows (Electron) DÙNG CHUNG cho các module tính toán CC1: màn hình chọn module → mở trang module
// (mong-cau-thap/index.html, kingpost/index.html…) trong cùng cửa sổ, chạy offline; kết nối ETABS qua cầu nối MctEtabs (.NET 8).
// Lấy từ vỏ riêng của móng cẩu tháp (mong-cau-thap/desktop/main.js) – cùng giấy phép Supabase, cùng cách gọi cầu nối, chụp ETABS, F9.
// Các file dùng lại của mong-cau-thap/desktop (giay-phep.js, huong-dan.html, icon…) tìm bằng tep(): bản đóng gói chép vào cạnh main.js.
'use strict';
const { app, BrowserWindow, Menu, shell, ipcMain, desktopCapturer, screen, nativeImage, clipboard, globalShortcut, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const { goiPlaxis } = require('./goi-plaxis.js');

// Gốc chứa các thư mục module: bản đóng gói = thư mục app (cạnh main.js); khi phát triển = gốc kho mã
const GOC = app.isPackaged ? __dirname : path.join(__dirname, '..', '..');
const TEN_CT = 'CC1 Tính toán';
// Danh sách module (thứ tự hiện trên màn hình chọn). trang: đường dẫn từ GOC.
const MODULE = [
  { id: 'mong-cau-thap', ten: 'Móng cẩu tháp', trang: 'mong-cau-thap/index.html',
    moTa: 'Thiết kế móng cọc cẩu tháp theo TCVN 10304:2025, TCVN 5574:2018: tải trọng, sức chịu tải cọc, xuyên thủng, thép đài, bulong; dựng mô hình và phân tích bằng ETABS.' },
  { id: 'kingpost', ten: 'Kingpost', trang: 'kingpost/index.html',
    moTa: 'Kiểm tra kingpost hố đào theo TCVN 5575:2024 (bền, ổn định, cắt, độ mảnh), chiều dài tính toán theo TCVN 10304:2025; lấy cột, tiết diện, nội lực thẳng từ ETABS.' },
  { id: 'tuong-vay', ten: 'Tường vây', trang: 'tuong-vay/index.html',
    moTa: 'Kiểm tra thép (mô men, lực cắt) và nứt tường vây theo TCVN 5574:2018; lấy nội lực từ PLAXIS 2D (Output) và lực dọc tường từ ETABS.' },
  { id: 'ham', ten: 'CC1 Hầm', trang: 'ham/index.html',
    moTa: 'Biện pháp thi công tầng hầm (bottom-up, semi top-down, top-down): chuỗi bài tính hệ chống, kingpost, sàn, dầm, liên kết, ổn định đáy; tổng quan 3D; lấy hình học, nội lực từ ETABS và PLAXIS; xuất thuyết minh Word, Excel kiểm soát.' },
  { id: 'on-dinh-day', ten: 'Ổn định đáy hố đào', trang: 'on-dinh-day/index.html',
    moTa: 'Ổn định đáy hố đào do nước ngầm, nhiều mặt cắt: cát sôi (gradient thuỷ lực tới hạn), bùng nền (nước có áp dưới lớp cách nước), xói ngầm chân tường; xuất thuyết minh Word.' }
];

function tep(ten) {
  const ung = [path.join(__dirname, ten), path.join(GOC, 'mong-cau-thap', 'desktop', ten)];
  return ung.find(function (f) { return fs.existsSync(f); }) || ung[0];
}

// ---------- Mã nguồn mã hoá: goi.bin (AES-256-GCM), khoá do máy chủ giấy phép trao sau khi đăng nhập hợp lệ, chỉ giữ trong bộ nhớ ----------
// Trang module nạp qua giao thức cc1app://app/<đường dẫn> (giải mã tại chỗ). Không có goi.bin (bản phát triển / --khong-bao-mat) thì đọc file thường.
// Hình 3D (WebGL): máy không có / bị chặn GPU thì Chromium không còn tự chuyển sang vẽ bằng CPU (SwiftShader) → bật lại.
// Chỉ nạp trang nội bộ của phần mềm (file: / cc1app:), trang ngoài mở bằng trình duyệt hệ thống.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
protocol.registerSchemesAsPrivileged([{ scheme: 'cc1app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
let goi = null;
function khoiTaoGoi() {
  try {
    const f = path.join(__dirname, 'goi.bin');
    if (fs.existsSync(f)) goi = require('./ma-hoa.js').moGoi(f);
    else if (!app.isPackaged && process.env.CC1_THU_GOI) goi = require('./ma-hoa.js').moGoi(process.env.CC1_THU_GOI);   // chỉ thử nghiệm
  } catch (e) { goi = null; }
}
function khoaGoi() { return (giayPhep && giayPhep.khoaMa) || (!app.isPackaged && process.env.CC1_THU_KHOA) || null; }
function coTep(p) { return goi ? goi.co(p) : fs.existsSync(path.join(GOC, p)); }
const KIEU = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function dangKyGiaoThuc() {
  protocol.handle('cc1app', function (req) {
    try {
      const p = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
      const k = khoaGoi();
      if (!goi || !k || /\.\./.test(p)) return new Response('Chưa có giấy phép', { status: 403 });
      const b = goi.doc(p, k);
      if (!b) return new Response('Không có', { status: 404 });
      return new Response(b, { headers: { 'Content-Type': KIEU[path.extname(p).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' } });
    } catch (e) { return new Response('Lỗi', { status: 500 }); }
  });
}

let cuaSo = null;
let cuaSoDangNhap = null;
let giayPhep = null;
let moduleHienTai = null;

// ---------- Giấy phép (Supabase) – như vỏ móng cẩu tháp ----------
function docCauHinhGiayPhep() {
  const doc = function (f) { try { return JSON.parse(fs.readFileSync(tep(f), 'utf8')); } catch (e) { return null; } };
  const cfg = doc('supabase-config.json'), khoa = doc('giay-phep-khoa.json');
  if (!app.isPackaged && process.env.MCT_GIAY_PHEP_THU) {
    try { return JSON.parse(fs.readFileSync(process.env.MCT_GIAY_PHEP_THU, 'utf8')); } catch (e) { return null; }
  }
  if (!app.isPackaged && process.env.CC1_KHONG_GIAY_PHEP) return null;   // chỉ khi phát triển / thử tự động
  if (!cfg || !cfg.url || !cfg.anonKey) return null;
  return { url: cfg.url, anonKey: cfg.anonKey, khoa: (khoa && khoa.khoa) || {} };
}
function khoiTaoGiayPhep() {
  const c = docCauHinhGiayPhep();
  if (!c) return null;
  const { GiayPhep } = require(tep('giay-phep.js'));
  const tepLuu = path.join(app.getPath('userData'), 'giay-phep.bin');
  const { safeStorage } = require('electron');
  const luu = {
    doc: function () {
      try {
        const b = fs.readFileSync(tepLuu);
        return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString('utf8');
      } catch (e) { return null; }
    },
    ghi: function (s) {
      try { fs.writeFileSync(tepLuu, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(s) : Buffer.from(s, 'utf8')); } catch (e) { /* bỏ qua */ }
    }
  };
  return new GiayPhep({ url: c.url, anonKey: c.anonKey, khoaCongKhai: c.khoa, maMay: c.maMay, luu: luu });
}
function baoGiayPhep() {
  const gp = giayPhep ? giayPhep.thongTin() : null;
  if (cuaSo && !cuaSo.isDestroyed()) cuaSo.webContents.send('giay-phep-doi', gp);
  return gp;
}
function hienDangNhap(thongBao) {
  if (cuaSoDangNhap && !cuaSoDangNhap.isDestroyed()) { cuaSoDangNhap.focus(); if (thongBao) cuaSoDangNhap.webContents.send('dang-nhap-trang-thai', { thongBao: thongBao }); return; }
  cuaSoDangNhap = new BrowserWindow({
    width: 480, height: 460, resizable: false, minimizable: true, maximizable: false, autoHideMenuBar: true,
    title: TEN_CT + ' – đăng nhập', icon: tep('icon.png'), backgroundColor: '#f5f6f5',
    webPreferences: { preload: tep('preload-dang-nhap.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  cuaSoDangNhap.setMenu(null);
  cuaSoDangNhap.loadFile(path.join(__dirname, 'dang-nhap.html'));
  cuaSoDangNhap.webContents.once('did-finish-load', function () { if (thongBao) cuaSoDangNhap.webContents.send('dang-nhap-trang-thai', { thongBao: thongBao }); });
  cuaSoDangNhap.on('closed', function () { cuaSoDangNhap = null; if (!cuaSo) app.quit(); });
}
async function vaoPhanMem() {
  if (!giayPhep) { taoCuaSo(); return; }
  const r = await giayPhep.lamMoi();
  if (r.ok) { dungKiemTraDinhKy(); batKiemTraDinhKy(); taoCuaSo(); return; }
  hienDangNhap(r.thongBao);
}
let hanKiemTra = null;
function batKiemTraDinhKy() {
  dungKiemTraDinhKy();
  hanKiemTra = setInterval(async function () {
    if (!giayPhep) return;
    const r = await giayPhep.lamMoi();
    if (r.ok) { baoGiayPhep(); return; }
    if (r.loi === 'mang') return;
    khoaPhanMem(r.thongBao || 'Giấy phép không còn hiệu lực.');
  }, Math.min(15, Number(process.env.MCT_KIEM_TRA_PHUT) || 15) * 60 * 1000);
}
function dungKiemTraDinhKy() { if (hanKiemTra) { clearInterval(hanKiemTra); hanKiemTra = null; } }
function khoaPhanMem(thongBao) {
  dungKiemTraDinhKy();
  if (giayPhep) giayPhep.dangXuat();
  const cu = cuaSo; cuaSo = null;
  hienDangNhap(thongBao);
  if (cu && !cu.isDestroyed()) cu.destroy();
}

function moNgoai(url) { if (/^https?:/i.test(url)) shell.openExternal(url); }

// ---------- Màn hình chọn module ----------
function veTrangChu() {
  if (!cuaSo) return;
  moduleHienTai = null;
  cuaSo.loadFile(path.join(__dirname, 'trang-chu.html'));
}
function moModule(id) {
  const m = MODULE.find(function (x) { return x.id === id; });
  if (!m || !cuaSo) return false;
  if (!coTep(m.trang)) return false;
  moduleHienTai = m.id;
  if (goi) { if (!khoaGoi()) return false; cuaSo.loadURL('cc1app://app/' + m.trang); } else cuaSo.loadFile(path.join(GOC, m.trang));
  return true;
}

function taoMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Tệp', submenu: [
      { label: 'Màn hình chọn module', accelerator: 'CmdOrCtrl+M', click: veTrangChu },
      { type: 'separator' },
      ...MODULE.map(function (m) { return { label: 'Mở ' + m.ten, click: function () { moModule(m.id); } }; }),
      { type: 'separator' },
      { role: 'reload', label: 'Tải lại' },
      { type: 'separator' },
      { role: 'quit', label: 'Thoát' }
    ] },
    { label: 'Sửa', submenu: [
      { role: 'undo', label: 'Hoàn tác' }, { role: 'redo', label: 'Làm lại' }, { type: 'separator' },
      { role: 'cut', label: 'Cắt' }, { role: 'copy', label: 'Sao chép' }, { role: 'paste', label: 'Dán' }, { role: 'selectAll', label: 'Chọn tất cả' }
    ] },
    { label: 'Xem', submenu: [
      { role: 'zoomIn', label: 'Phóng to' }, { role: 'zoomOut', label: 'Thu nhỏ' }, { role: 'resetZoom', label: 'Cỡ mặc định' }, { type: 'separator' },
      { role: 'togglefullscreen', label: 'Toàn màn hình' }, { role: 'toggleDevTools', label: 'Công cụ kiểm tra (DevTools)' }
    ] }
  ]));
}

// ---------- Kết nối ETABS (chỉ Windows) – cầu nối MctEtabs (C#, .NET 8), trao đổi qua file JSON tạm ----------
function thuMucCauNoi() {
  if (process.env.MCT_CAU_NOI_ETABS) return process.env.MCT_CAU_NOI_ETABS;   // chỉ dùng khi thử nghiệm
  return app.isPackaged ? path.join(process.resourcesPath, 'cau-noi-etabs') : path.join(GOC, 'mong-cau-thap', 'desktop', 'etabs', 'cau-noi-etabs');
}
function timDotnet() {
  const win = process.platform === 'win32';
  const ung = [];
  if (process.env.DOTNET_ROOT) ung.push(path.join(process.env.DOTNET_ROOT, win ? 'dotnet.exe' : 'dotnet'));
  if (win) for (const goc of [process.env.ProgramW6432, process.env.ProgramFiles, 'C:\\Program Files']) if (goc) ung.push(path.join(goc, 'dotnet', 'dotnet.exe'));
  return ung.find(function (f) { return fs.existsSync(f); }) || (win ? 'dotnet.exe' : 'dotnet');
}
function chayCauNoi(dotnet, thamSo, thuMuc, thoiGian) {
  return new Promise(function (traVe) {
    execFile(dotnet, thamSo, {
      cwd: thuMuc, windowsHide: true, timeout: thoiGian, maxBuffer: 16 * 1024 * 1024,
      env: Object.assign({}, process.env, { DOTNET_NOLOGO: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1' })
    }, function (loi, stdout, stderr) { traVe({ loi: loi, stdout: String(stdout || ''), stderr: String(stderr || '') }); });
  });
}
async function goiEtabs(yeuCau) {
  const giaLap = process.env.MCT_ETABS_GIA_LAP;   // thư mục ETABSv1.dll giả lập – chỉ để thử trên máy không có ETABS
  if (process.platform !== 'win32' && !giaLap) return { ok: false, buocLoi: 'he-dieu-hanh', loi: 'Kết nối ETABS chỉ chạy trên Windows.', buoc: [] };
  const thuMuc = thuMucCauNoi();
  const dll = path.join(thuMuc, 'MctEtabs.dll');
  if (!fs.existsSync(dll)) return { ok: false, buocLoi: 'cau-noi', loi: 'Không tìm thấy cầu nối ' + dll, buoc: [] };
  const duLieu = Object.assign({}, yeuCau || {});
  if (giaLap) { duLieu.thuNghiem = true; duLieu.duongDanEtabs = giaLap; }
  const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'cc1-etabs-'));
  const vao = path.join(tam, 'yeu-cau.json'), ra = path.join(tam, 'ket-qua.json');
  const dotnet = timDotnet();
  const thoiGian = Math.min((yeuCau && yeuCau.thoiGianToiDa) || 10 * 60 * 1000, 30 * 60 * 1000);
  try {
    fs.writeFileSync(vao, JSON.stringify(duLieu), 'utf8');
    let r = await chayCauNoi(dotnet, [dll, '--yeu-cau', vao, '--ket-qua', ra], thuMuc, thoiGian);
    let duPhong = false;
    if (!fs.existsSync(ra) && /Microsoft\.WindowsDesktop\.App/.test(r.stdout + r.stderr)) {   // thiếu .NET Desktop Runtime
      duPhong = true;
      r = await chayCauNoi(dotnet, ['exec', '--runtimeconfig', path.join(thuMuc, 'MctEtabs.coban.runtimeconfig.json'), dll, '--yeu-cau', vao, '--ket-qua', ra], thuMuc, thoiGian);
    }
    if (fs.existsSync(ra)) {
      const kq = JSON.parse(fs.readFileSync(ra, 'utf8').replace(/^\uFEFF/, ''));
      if (duPhong) kq.ghiChuChay = 'Chạy bằng .NET cơ bản (máy chưa có .NET Desktop Runtime)';
      return kq;
    }
    if (r.loi && r.loi.killed) {
      return { ok: false, buocLoi: 'cau-noi', goiY: 'het-gio', buoc: [], loi: 'ETABS không phản hồi sau ' + Math.round(thoiGian / 1000) + ' giây.',
        stdout: r.stdout.slice(0, 4000), stderr: r.stderr.slice(0, 4000) };
    }
    const thieuNet = (r.loi && r.loi.code === 'ENOENT') || /install or update \.NET|framework/i.test(r.stdout + r.stderr);
    return { ok: false, buocLoi: thieuNet ? 'net8' : 'cau-noi', goiY: thieuNet ? 'net8' : null, buoc: [],
      loi: thieuNet ? 'Không chạy được .NET 8 trên máy này.' : 'Cầu nối không trả kết quả' + (r.loi ? ': ' + r.loi.message : '.'),
      dotnet: dotnet, stdout: r.stdout.slice(0, 4000), stderr: r.stderr.slice(0, 4000) };
  } catch (e) {
    return { ok: false, buocLoi: 'cau-noi', loi: e.message, buoc: [] };
  } finally {
    fs.rmSync(tam, { recursive: true, force: true });
  }
}

// ---------- Kết nối PLAXIS 2D (Python plxscripting, chạy plaxis_doc.py) ----------
function duongScriptPlaxis() {
  return app.isPackaged ? path.join(process.resourcesPath, 'cau-noi-plaxis', 'plaxis_doc.py') : path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'plaxis_doc.py');
}
function goiPlaxisVo(yeuCau) {
  const giaLap = process.env.CC1_PLAXIS_GIA_LAP_DIR;   // thư mục plxscripting giả lập – chỉ để thử
  const nhung = app.isPackaged ? path.join(process.resourcesPath, 'python-nhung', 'python.exe') : path.join(GOC, 'tuong-vay', 'desktop', 'plaxis', 'python-nhung', 'python.exe');
  return goiPlaxis(yeuCau, { script: duongScriptPlaxis(), pythonNhung: nhung, bienMoiTruong: giaLap ? { PYTHONPATH: giaLap } : {} });
}

// ---- Chụp ảnh từ ETABS cho thuyết minh (móng cẩu tháp) ----
function doi(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
async function chupEtabs(yc) {
  try {
    const cach = yc && yc.cach === 'man-hinh' ? 'man-hinh' : 'cua-so';
    if (process.env.MCT_CHUP_GIA_LAP) {
      const b = fs.readFileSync(process.env.MCT_CHUP_GIA_LAP), kt = nativeImage.createFromBuffer(b).getSize();
      return { ok: true, ten: 'ETABS (giả lập)', cach: cach, png: b, w: kt.width, h: kt.height };
    }
    const man = screen.getPrimaryDisplay();
    const kichThuoc = { width: Math.round(man.size.width * man.scaleFactor), height: Math.round(man.size.height * man.scaleFactor) };
    if (cach === 'man-hinh') {
      if (cuaSo) cuaSo.minimize();
      await doi(Math.max(500, Math.min(10000, Number(yc && yc.doiMs) || 2500)));
      try {
        const ds = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: kichThuoc });
        const chon = ds.find(function (x) { return String(x.display_id) === String(man.id); }) || ds[0];
        if (!chon || chon.thumbnail.isEmpty()) return { ok: false, loi: 'Không chụp được màn hình.' };
        const kt = chon.thumbnail.getSize();
        return { ok: true, ten: 'Màn hình chính', cach: cach, png: chon.thumbnail.toPNG(), w: kt.width, h: kt.height };
      } finally {
        if (cuaSo) { cuaSo.restore(); cuaSo.focus(); }
      }
    }
    const ds = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: kichThuoc, fetchWindowIcons: false });
    const cuaApp = cuaSo ? cuaSo.getMediaSourceId() : '';
    const etabs = ds.filter(function (x) { return /ETABS/i.test(x.name) && x.id !== cuaApp; });
    if (!etabs.length) {
      return { ok: false, loi: 'Không thấy cửa sổ ETABS đang mở. Mở ETABS (không thu nhỏ) rồi chụp lại. Các cửa sổ đang có: ' +
        ds.map(function (x) { return x.name; }).filter(Boolean).slice(0, 8).join('; ') };
    }
    const chon = etabs.map(function (x) { const kt = x.thumbnail.getSize(); return { x: x, dt: x.thumbnail.isEmpty() ? 0 : kt.width * kt.height }; })
      .sort(function (a, b) { return b.dt - a.dt; })[0];
    if (!chon.dt) return { ok: false, loi: 'Cửa sổ ETABS đang thu nhỏ – mở to cửa sổ ETABS rồi chụp lại (hoặc dùng "Chụp màn hình").' };
    const kt = chon.x.thumbnail.getSize();
    return { ok: true, ten: chon.x.name, cach: cach, png: chon.x.thumbnail.toPNG(), w: kt.width, h: kt.height };
  } catch (e) {
    return { ok: false, loi: e.message };
  }
}
async function tuChupEtabs(yc) {
  const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'cc1-chup-'));
  try {
    const ten = String((yc && yc.khoa) || 'etabs').replace(/[^\w.-]/g, '_');
    const kq = await goiEtabs({
      lenh: 'tu-chup', thoiGianToiDa: 3 * 60 * 1000,
      duLieu: { thaoTac: (yc && yc.thaoTac) || [], chuanBi: !!(yc && yc.chuanBi), thamDo: !!(yc && yc.thamDo), file: (yc && yc.file) || '',
        chup: yc && yc.chup === false ? false : true, thuMucAnh: tam, tenAnh: ten }
    });
    const anh = kq && kq.thongTin && kq.thongTin.anh;
    let png = null;
    if (anh && anh.file && fs.existsSync(anh.file)) png = fs.readFileSync(anh.file);
    return { ok: !!(kq && kq.ok && png), png: png, w: anh ? anh.w : 0, h: anh ? anh.h : 0, kq: kq };
  } catch (e) {
    return { ok: false, loi: e.message };
  } finally {
    fs.rmSync(tam, { recursive: true, force: true });
  }
}
function cuaSoApp(yc) {
  if (!cuaSo) return false;
  if (yc && yc.thuNho) {
    if (!globalShortcut.isRegistered('F10')) globalShortcut.register('F10', function () { if (cuaSo) cuaSo.webContents.send('f9', 'dung'); });
    cuaSo.minimize();
  } else {
    if (globalShortcut.isRegistered('F10')) globalShortcut.unregister('F10');
    if (cuaSo.isMinimized()) cuaSo.restore();
    cuaSo.show(); cuaSo.focus();
  }
  return true;
}
let cuaSoHuongDan = null;
function f9Bat(nd) {
  if (!globalShortcut.isRegistered('F9')) globalShortcut.register('F9', function () { anHuongDan(); if (cuaSo) cuaSo.webContents.send('f9', 'chup'); });
  if (!cuaSoHuongDan || cuaSoHuongDan.isDestroyed()) {
    const vung = screen.getPrimaryDisplay().workArea;
    cuaSoHuongDan = new BrowserWindow({
      width: 520, height: 210, x: vung.x + vung.width - 540, y: vung.y + vung.height - 230,
      alwaysOnTop: true, frame: false, resizable: true, skipTaskbar: true, focusable: true, show: false,
      title: 'Hướng dẫn chụp ETABS', backgroundColor: '#ffffff',
      webPreferences: { preload: tep('preload-huong-dan.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    cuaSoHuongDan.setAlwaysOnTop(true, 'screen-saver');
    cuaSoHuongDan.loadFile(tep('huong-dan.html'));
    cuaSoHuongDan.once('ready-to-show', function () { cuaSoHuongDan.showInactive(); cuaSoHuongDan.webContents.send('noi-dung', nd || {}); });
    cuaSoHuongDan.on('closed', function () { cuaSoHuongDan = null; if (cuaSo) cuaSo.webContents.send('f9', 'dung'); });
  } else {
    cuaSoHuongDan.webContents.send('noi-dung', nd || {});
    if (!cuaSoHuongDan.isVisible()) cuaSoHuongDan.showInactive();
  }
  return true;
}
function anHuongDan() { if (cuaSoHuongDan && !cuaSoHuongDan.isDestroyed()) cuaSoHuongDan.hide(); }
function f9Tat() {
  if (globalShortcut.isRegistered('F9')) globalShortcut.unregister('F9');
  if (cuaSoHuongDan && !cuaSoHuongDan.isDestroyed()) { cuaSoHuongDan.removeAllListeners('closed'); cuaSoHuongDan.close(); }
  cuaSoHuongDan = null;
  return true;
}
async function anhClipboard() {
  const KHONG = { ok: false, loi: 'Clipboard không có ảnh. Trong ETABS dùng File → Capture Picture, hoặc Snipping Tool (Win + Shift + S), rồi dán lại.' };
  try {
    let anh = null;
    if (typeof clipboard.read === 'function') {
      const ds = await clipboard.read();
      for (const muc of ds || []) {
        const kieu = (muc.types || []).find(function (t) { return /^image\//.test(t); });
        if (!kieu) continue;
        const blob = await muc.getType(kieu);
        anh = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
        if (!anh.isEmpty()) break;
      }
    } else if (typeof clipboard.readImage === 'function') {
      anh = clipboard.readImage();
    }
    if (!anh || anh.isEmpty()) return KHONG;
    const kt = anh.getSize();
    return { ok: true, png: anh.toPNG(), w: kt.width, h: kt.height };
  } catch (e) {
    return { ok: false, loi: 'Không đọc được clipboard: ' + e.message };
  }
}

// Chỉ cho điều hướng tới file trong GOC (trang module) hoặc trang chủ của vỏ
function trongGoc(url) {
  if (/^cc1app:\/\/app\//.test(url)) return true;
  try {
    const f = decodeURIComponent(new URL(url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
    const g = path.resolve(f);
    return g.startsWith(path.resolve(GOC)) || g.startsWith(path.resolve(__dirname));
  } catch (e) { return false; }
}

function taoCuaSo() {
  cuaSo = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600, show: false, title: TEN_CT, icon: tep('icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  cuaSo.once('ready-to-show', function () { cuaSo.maximize(); cuaSo.show(); });
  cuaSo.on('closed', function () { if (cuaSo && cuaSo.isDestroyed()) cuaSo = null; f9Tat(); });
  cuaSo.on('page-title-updated', function (e, tieuDe) {
    e.preventDefault();
    cuaSo.setTitle(moduleHienTai ? TEN_CT + ' – ' + tieuDe : TEN_CT);
  });
  cuaSo.webContents.on('did-finish-load', function () { baoGiayPhep(); });
  cuaSo.webContents.setWindowOpenHandler(function (d) { moNgoai(d.url); return { action: 'deny' }; });
  cuaSo.webContents.on('will-navigate', function (e, url) {
    if (!(url.startsWith('file:') || url.startsWith('cc1app:')) || !trongGoc(url)) { e.preventDefault(); moNgoai(url); }
  });
  const dau = process.env.CC1_MODULE_DAU;   // thử tự động: mở thẳng module
  if (dau && MODULE.some(function (m) { return m.id === dau; })) moModule(dau); else veTrangChu();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', function () { if (cuaSo) { if (cuaSo.isMinimized()) cuaSo.restore(); cuaSo.focus(); } });
  app.whenReady().then(function () {
    khoiTaoGoi(); dangKyGiaoThuc();
    taoMenu();
    ipcMain.handle('etabs', function (e, yeuCau) { return goiEtabs(yeuCau); });
    ipcMain.handle('plaxis', function (e, yeuCau) { return goiPlaxisVo(yeuCau); });
    ipcMain.handle('chup-etabs', function (e, yc) { return chupEtabs(yc); });
    ipcMain.handle('tu-chup-etabs', function (e, yc) { return tuChupEtabs(yc); });
    ipcMain.handle('cua-so-app', function (e, yc) { return cuaSoApp(yc); });
    ipcMain.handle('f9-bat', function (e, nd) { return f9Bat(nd); });
    ipcMain.handle('f9-tat', function () { return f9Tat(); });
    ipcMain.on('huong-dan', function (e, lenh) {
      if (lenh !== 'chup' && lenh !== 'bo-qua' && lenh !== 'dung') return;
      if (lenh === 'chup') anHuongDan();
      if (cuaSo) cuaSo.webContents.send('f9', lenh);
    });
    ipcMain.handle('anh-clipboard', function () { return anhClipboard(); });
    ipcMain.handle('ds-module', function () {
      const logo = path.join(GOC, 'nen-tang', 'css', 'img', 'cc1-logo.png');
      return { tenChuongTrinh: TEN_CT, phienBan: app.getVersion(), logo: goi ? 'cc1app://app/nen-tang/css/img/cc1-logo.png' : (fs.existsSync(logo) ? require('url').pathToFileURL(logo).href : ''),
        module: MODULE.map(function (m) { return { id: m.id, ten: m.ten, moTa: m.moTa, co: coTep(m.trang) }; }) };
    });
    // file Excel mẫu nằm sẵn trong phần mềm (kingpost/mau-excel/*.xlsm) – chỉ đọc thư mục này
    ipcMain.handle('doc-mau-excel', function () {
      try {
        let b = null, f = null;
        if (goi) {
          f = goi.danhSach().filter(function (x) { return /^kingpost\/mau-excel\/[^/]+\.xlsm$/i.test(x); })[0];
          if (f && khoaGoi()) b = goi.doc(f, khoaGoi());
        } else {
          const th = path.join(GOC, 'kingpost', 'mau-excel');
          f = fs.readdirSync(th).filter(function (x) { return /\.xlsm$/i.test(x); })[0];
          if (f) b = fs.readFileSync(path.join(th, f));
        }
        if (!b) return { ok: false, loi: 'Không thấy file Excel mẫu trong phần mềm (kingpost/mau-excel).' };
        return { ok: true, ten: f, data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
      } catch (e) { return { ok: false, loi: e.message }; }
    });
    ipcMain.handle('mo-module', function (e, id) { return moModule(String(id || '')); });
    ipcMain.handle('trang-chu', function () { veTrangChu(); return true; });
    // Lưu file: hộp thoại "Lưu thành", mặc định thư mục Documents
    require('electron').session.defaultSession.on('will-download', function (e, item) {
      const ten = item.getFilename();
      const loai = /\.mct\.json$/i.test(ten) ? ['Lưu dự án móng cẩu tháp', 'Dự án móng cẩu tháp (.mct.json)', 'json']
        : /\.kp\.json$/i.test(ten) ? ['Lưu dự án kingpost', 'Dự án kingpost (.kp.json)', 'json']
          : /\.tv\.json$/i.test(ten) ? ['Lưu dự án tường vây', 'Dự án tường vây (.tv.json)', 'json']
          : /\.ham\.json$/i.test(ten) ? ['Lưu dự án CC1 Hầm', 'Dự án CC1 Hầm (.ham.json)', 'json']
          : /\.od\.json$/i.test(ten) ? ['Lưu dự án ổn định đáy', 'Dự án ổn định đáy (.od.json)', 'json']
          : /\.json$/i.test(ten) ? ['Lưu file JSON', 'JSON', 'json'] : /\.xlsx$/i.test(ten) ? ['Lưu bảng tính', 'Excel', 'xlsx'] : ['Lưu thuyết minh', 'Word', 'docx'];
      item.setSaveDialogOptions({ title: loai[0], defaultPath: path.join(app.getPath('documents'), ten), filters: [{ name: loai[1], extensions: [loai[2]] }] });
    });
    ipcMain.handle('dang-nhap', async function (e, email, matKhau) {
      if (!giayPhep) return { ok: false, thongBao: 'Chưa cấu hình giấy phép.' };
      const r = await giayPhep.dangNhap(email, matKhau);
      if (r.ok) {
        const ds = cuaSoDangNhap; cuaSoDangNhap = null;
        batKiemTraDinhKy();
        if (!cuaSo) taoCuaSo();
        if (ds && !ds.isDestroyed()) ds.destroy();
      }
      return { ok: r.ok, thongBao: r.thongBao };
    });
    ipcMain.handle('giay-phep', function () { return giayPhep ? giayPhep.thongTin() : null; });
    ipcMain.handle('dang-xuat', function () { if (giayPhep) khoaPhanMem(''); return true; });
    giayPhep = khoiTaoGiayPhep();
    vaoPhanMem();
  });
  app.on('window-all-closed', function () { if (!cuaSoDangNhap) app.quit(); });
  app.on('will-quit', function () { globalShortcut.unregisterAll(); });
}
