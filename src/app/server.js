'use strict';
// Máy chủ cục bộ cho giao diện: chỉ nghe 127.0.0.1. Mở bằng Chay-ThuVien.bat.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { scanLibrary } = require('../core/library');
const dwg = require('../core/dwg-merge');

const ROOT = path.join(__dirname, '..', '..');
const CFG_FILE = process.env.CC1_CFG || path.join(ROOT, 'cau-hinh.json');
const PUB = path.join(__dirname, 'public');
const DEFAULT_ACCORE = 'C:\\Program Files\\Autodesk\\AutoCAD 2027\\accoreconsole.exe';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

const DEF_INFO = { LoaiDuAn: 'Nhà nước', DuAn: '', GoiThau: '', ChuDauTu: '', NhaThau: 'TỔNG CÔNG TY XÂY DỰNG SỐ 1 - CTCP', DiaDiem: '', NgayThang: '', LoaiHoSo: 'DỰ THẦU' };
function loadCfg() {
  let c = {};
  try { c = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')); } catch { /* chưa có */ }
  c.acCore = c.acCore || DEFAULT_ACCORE;
  c.info = { ...DEF_INFO, ...(c.info || {}) };
  if (!c.libraryDir) { // đoán: thư mục cạnh ứng dụng có chứa 1.BanVe / 2.ThuyetMinh
    for (const d of [ROOT, path.join(ROOT, '..', 'ThuVienBienPhapCC1'), path.join(ROOT, '..')]) {
      const l = scanLibrary(d); if (l.banVeDir || l.thuyetMinhDir) { c.libraryDir = d; break; }
    }
  }
  return c;
}
const saveCfg = (c) => fs.writeFileSync(CFG_FILE, JSON.stringify(c, null, 2));
const linkFile = (lib) => path.join(lib, 'lien-ket.json');
function loadLinks(lib) { try { return JSON.parse(fs.readFileSync(linkFile(lib), 'utf8')); } catch { return {}; } }

function state() {
  const cfg = loadCfg();
  const lib = scanLibrary(cfg.libraryDir);
  const links = { ...lib.tuGhep, ...(cfg.libraryDir && fs.existsSync(cfg.libraryDir) ? loadLinks(cfg.libraryDir) : {}) };
  const outDir = cfg.outDir || (cfg.libraryDir ? path.join(cfg.libraryDir, 'Ra') : '');
  const frame = cfg.frame || (lib.khung[0] && lib.khung[0].file) || '';
  return { cfg: { ...cfg, outDir, frame }, lib: { ...lib, tuGhep: undefined }, links, acCoreOk: fs.existsSync(cfg.acCore), platform: process.platform };
}

const slug = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };

function ps(script) { // PowerShell STA (hộp thoại chọn thư mục/tệp)
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', script], { windowsHide: false });
    let out = ''; p.stdout.on('data', (d) => (out += d)); p.on('error', () => resolve('')); p.on('close', () => resolve(out.trim()));
  });
}
const PS_HEAD = '[Console]::OutputEncoding=[Text.Encoding]::UTF8;Add-Type -AssemblyName System.Windows.Forms;';
const pickFolder = () => ps(PS_HEAD + '$d=New-Object System.Windows.Forms.FolderBrowserDialog;if($d.ShowDialog() -eq "OK"){$d.SelectedPath}');
const pickFile = (filter) => ps(PS_HEAD + `$d=New-Object System.Windows.Forms.OpenFileDialog;$d.Filter="${filter}";if($d.ShowDialog() -eq "OK"){$d.FileName}`);

const api = {
  'GET /api/state': async () => state(),
  'POST /api/config': async (b) => { const c = loadCfg(); Object.assign(c, b); saveCfg(c); return state(); },
  'POST /api/link': async (b) => {
    const c = loadCfg(); if (!c.libraryDir) throw new Error('Chưa chọn thư viện.');
    const l = loadLinks(c.libraryDir); if (b.bv) l[b.tm] = b.bv; else delete l[b.tm];
    fs.writeFileSync(linkFile(c.libraryDir), JSON.stringify(l, null, 2)); return state();
  },
  'POST /api/pick-folder': async () => ({ path: process.platform === 'win32' ? await pickFolder() : '' }),
  'POST /api/pick-file': async (b) => ({ path: process.platform === 'win32' ? await pickFile(b.filter || 'Tất cả|*.*') : '' }),
  'POST /api/open': async (b) => {
    if (process.platform === 'win32') spawn('explorer.exe', [b.select ? `/select,${b.path}` : b.path], { detached: true }).unref();
    return { ok: true };
  },
  'POST /api/export-word': async (b) => {
    const items = (b.items || []).filter((x) => x.file);
    if (!items.length) throw new Error('Chưa chọn thuyết minh nào.');
    const dir = path.join(b.outDir, `ThuyetMinh-${slug(b.info.DuAn) || 'DuAn'}-${stamp()}`);
    fs.mkdirSync(dir, { recursive: true });
    const files = [], used = new Set(), warnings = [];
    items.forEach((x, i) => {
      if (!fs.existsSync(x.file)) { warnings.push(`Không thấy file: ${x.file}`); return; }
      const base = path.basename(x.file, path.extname(x.file)).replace(/[\\/:*?"<>|]/g, '_');
      let name = `${String(i + 1).padStart(2, '0')} - ${base}`;
      while (used.has(name.toLowerCase())) name += '_';
      used.add(name.toLowerCase());
      const out = path.join(dir, name + path.extname(x.file));
      fs.copyFileSync(x.file, out);
      files.push(out);
    });
    return { dir, files, warnings };
  },
  'POST /api/layouts': async (b) => { const c = loadCfg(); return { layouts: await dwg.listLayouts({ acCore: c.acCore, dwg: b.file, profile: c.acProfile }) }; },
  'POST /api/export-dwg': async (b) => {
    const c = loadCfg();
    const sources = (b.sources || []).filter((s) => s.layouts && s.layouts.length);
    if (!sources.length) throw new Error('Chưa chọn layout bản vẽ nào.');
    if (!b.frame) throw new Error('Chưa chọn file khung A3.');
    const outDir = path.join(b.outDir, `BanVe-${slug(b.info.DuAn) || 'DuAn'}-${stamp()}`);
    fs.mkdirSync(outDir, { recursive: true });
    try {
      const r = await dwg.exportDwgSet({ acCore: c.acCore, profile: c.acProfile, frame: b.frame, info: b.info, sources, outDir, purge: !!b.purge });
      return { dir: outDir, files: r.files, dst: r.dst, sheets: r.sheets, logs: r.logs, warnings: r.warnings || [] };
    } catch (e) { const err = new Error(e.message); err.logs = e.logs; throw err; }
  },
  'POST /api/export-dwg-gop': async (b) => {
    const c = loadCfg();
    const sources = (b.sources || []).filter((s) => s.layouts && s.layouts.length);
    if (!sources.length) throw new Error('Chưa chọn layout bản vẽ nào.');
    if (!b.frame) throw new Error('Chưa chọn file khung A3.');
    fs.mkdirSync(b.outDir, { recursive: true });
    try {
      const r = await dwg.mergeDwg({ acCore: c.acCore, profile: c.acProfile, frame: b.frame, info: b.info, sources, outDir: b.outDir, outName: `BanVe-${slug(b.info.DuAn) || 'DuAn'}-${stamp()}`, purge: !!b.purge });
      return { file: r.dwg, logs: r.logs, warnings: r.warnings || [] };
    } catch (e) { const err = new Error(e.message); err.logs = e.logs; throw err; }
  },
};

function start(port = 4747) {
  const server = http.createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    const key = `${req.method} ${url}`;
    if (api[key]) {
      let body = ''; for await (const ch of req) body += ch;
      try {
        const r = await api[key](body ? JSON.parse(body) : {});
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(r));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: e.message, logs: e.logs || '' }));
      }
      return;
    }
    const f = path.join(PUB, url === '/' ? 'index.html' : path.normalize(url).replace(/^([/\\])+/, ''));
    if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('Không tìm thấy'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', (e) => (e.code === 'EADDRINUSE' && port < 4760 ? resolve(start(port + 1)) : reject(e)));
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
  });
}

if (require.main === module) {
  start(+process.env.PORT || 4747).then(({ port }) => {
    const url = `http://127.0.0.1:${port}/`;
    console.log('Thư Viện Biện Pháp CC1 đang chạy tại ' + url + '\n(đóng cửa sổ này để tắt phần mềm)');
    if (process.platform === 'win32' && !process.env.NO_OPEN) spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, windowsHide: true }).unref();
  });
}
module.exports = { start };
