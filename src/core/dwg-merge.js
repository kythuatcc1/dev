'use strict';
// Gộp bản vẽ DWG bằng AutoCAD Core Console (accoreconsole.exe). Chỉ chạy được trên Windows có AutoCAD.
// Quy trình (mọi file làm việc nằm trong thư mục tạm toàn ASCII):
//   1) với mỗi nguồn: chép model space trong các cửa sổ viewport của layout đã chọn ra file wb_i.dwg
//   2) sửa chữ trong khung A3 theo form dự án, lưu thành 0.xREF/!CC1 XREF KHUNG A3.dwg
//   3) mở bản sao khung làm nền, chèn các wb_i (đặt cạnh nhau), chép layout, dịch viewport, sửa đường dẫn xref
//   4) chép kết quả ra thư mục đích
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const LISP_FILE = path.join(__dirname, 'lisp', 'gopdwg.lsp');
const FRAME_FIELDS = path.join(__dirname, '..', '..', 'config', 'frame-a3.fields.json');
const FRAME_NAME = '!CC1 XREF KHUNG A3';

// ---------------------------------------------------------------- chuỗi
const fwd = (p) => p.replace(/\\/g, '/');
const lispStr = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
const uEsc = (s) => String(s).replace(/[^\x00-\x7e]/g, (c) => '\\U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
// chữ do người dùng nhập -> MTEXT hợp lệ
const mtextUser = (s) => uEsc(String(s).replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}').replace(/\r?\n/g, '\\P'));

function fillTemplate(tpl, info) {
  return tpl.split(/<<(\w+)>>/).map((part, i) => (i % 2 ? mtextUser(info[part] == null ? '' : info[part]) : uEsc(part))).join('');
}

// ---------------------------------------------------------------- mặt bằng đặt các nguồn cạnh nhau
function planOffsets(boxes, gap = 20000) {
  let cursor = 0;
  return boxes.map((b) => {
    const dx = cursor - b.xmin;
    const dy = -b.ymin;
    cursor += b.xmax - b.xmin + gap;
    return { dx, dy };
  });
}

// ---------------------------------------------------------------- sinh job.lsp
function jobHeader(lines) { return lines.join('\n') + '\n'; }

function jobExtract({ log, done, wb, result, names, layouts }) {
  return jobHeader([
    `(setq *gop-log* ${lispStr(fwd(log))} *gop-done* ${lispStr(fwd(done))})`,
    `(setq *gop-wb* ${lispStr(fwd(wb))} *gop-result* ${lispStr(fwd(result))} *gop-names* ${lispStr(fwd(names))})`,
    `(setq *gop-layouts* '(${layouts.join(' ')}))`,
  ]);
}
function jobIsolate({ log, done, out, names, layouts, xrefs, purge }) {
  const xr = xrefs.map((x) => `(${lispStr(x.name)} ${lispStr(x.path)})`).join(' ');
  return jobHeader([
    `(setq *gop-log* ${lispStr(fwd(log))} *gop-done* ${lispStr(fwd(done))} *gop-out* ${lispStr(fwd(out))} *gop-names* ${lispStr(fwd(names))})`,
    `(setq *gop-layouts* '(${layouts.join(' ')}))`,
    `(setq *gop-xrefs* '(${xr}))`,
    `(setq *gop-purge* ${purge ? 'T' : 'nil'})`,
  ]);
}
function jobIndex({ log, done, index }) {
  return jobHeader([`(setq *gop-log* ${lispStr(fwd(log))} *gop-done* ${lispStr(fwd(done))} *gop-index* ${lispStr(fwd(index))})`]);
}
function jobFrame({ log, done, out, fields }) {
  const fl = fields.map((f) => `(${lispStr(f.id)} ${f.x} ${f.y} ${f.tol || 1.5} ${lispStr(f.text)} ${lispStr(uEsc(f.find || ''))})`).join(' ');
  return jobHeader([
    `(setq *gop-log* ${lispStr(fwd(log))} *gop-done* ${lispStr(fwd(done))} *gop-out* ${lispStr(fwd(out))})`,
    `(setq *gop-fields* '(${fl}))`,
  ]);
}
function jobMerge({ log, done, out, sources, xrefs, purge }) {
  const src = sources.map((s) => `(${lispStr(s.ma)} ${lispStr(fwd(s.src))} ${lispStr(fwd(s.wb))} ${s.dx.toFixed(3)} ${s.dy.toFixed(3)} ${lispStr(fwd(s.names))})`).join(' ');
  const xr = xrefs.map((x) => `(${lispStr(x.name)} ${lispStr(x.path)})`).join(' ');
  return jobHeader([
    `(setq *gop-log* ${lispStr(fwd(log))} *gop-done* ${lispStr(fwd(done))} *gop-out* ${lispStr(fwd(out))})`,
    `(setq *gop-sources* '(${src}))`,
    `(setq *gop-xrefs* '(${xr}))`,
    `(setq *gop-purge* ${purge ? 'T' : 'nil'})`,
  ]);
}

// ---------------------------------------------------------------- chạy accoreconsole
function runAcCore({ exe, dwg, workDir, name, job, call, profile, timeoutMs = 30 * 60 * 1000 }) {
  const jobFile = path.join(workDir, `${name}.job.lsp`);
  const scr = path.join(workDir, `${name}.scr`);
  const out = path.join(workDir, `${name}.console.txt`);
  fs.writeFileSync(jobFile, job);
  fs.writeFileSync(scr, [`(load ${lispStr(fwd(LISP_FILE_TMP(workDir)))})`, `(load ${lispStr(fwd(jobFile))})`, call, '_.QUIT', '_Y', ''].join('\r\n'));
  if (!fs.existsSync(exe)) return Promise.reject(new Error(`Không thấy accoreconsole.exe tại: ${exe}`));
  return new Promise((resolve, reject) => {
    const args = ['/i', dwg, '/s', scr, '/l', 'en-US'].concat(profile ? ['/p', profile] : []);
    const p = spawn(exe, args, { windowsHide: true });
    const chunks = [];
    p.stdout.on('data', (d) => chunks.push(d));
    p.stderr.on('data', (d) => chunks.push(d));
    const t = setTimeout(() => { p.kill(); reject(new Error(`accoreconsole quá ${timeoutMs / 1000}s (${name})`)); }, timeoutMs);
    p.on('error', (e) => { clearTimeout(t); reject(e); });
    p.on('close', (code) => { clearTimeout(t); const buf = Buffer.concat(chunks); fs.writeFileSync(out, buf); resolve({ code, console: out, text: decodeConsole(buf) }); });
  });
}
function decodeConsole(buf) {
  const z = buf.slice(0, 400).filter((b) => b === 0).length;
  const txt = z > 20 ? buf.toString('utf16le') : buf.toString('utf8');
  return txt.length > 4000 ? txt.slice(0, 1500) + '\n...\n' + txt.slice(-2500) : txt;
}
const LISP_FILE_TMP = (workDir) => path.join(workDir, 'gopdwg.lsp');

function readDone(file) { return fs.existsSync(file) && fs.readFileSync(file, 'utf8').trim() === 'OK'; }
const readLog = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');

// Thư mục làm việc CỐ ĐỊNH (toàn ASCII, không dấu cách) để chỉ cần thêm 1 lần vào Trusted Locations của AutoCAD.
function workRoot() {
  const cands = [process.env.CC1_TVBP_WORK, path.join(os.tmpdir(), 'cc1-tvbp'), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'cc1-tvbp'), process.platform === 'win32' ? 'C:\\Users\\Public\\cc1-tvbp' : null];
  return cands.find((c) => c && !/[^\x00-\x7e]/.test(c) && !/\s/.test(c));
}
const TRUST_HINT = (txt, dir) => (/load canceled|không nạp|cancel/i.test(txt || '')
  ? `\n>>> AutoCAD chặn nạp LISP. Thêm thư mục này vào Trusted Locations (gõ OPTIONS > Files > Trusted Locations > Add):\n    ${workRoot()}\n    Nếu đã thêm mà vẫn lỗi: gõ TRUSTEDPATHS trong AutoCAD để kiểm tra, và thử điền tên profile AutoCAD vào Cài đặt (gõ OPTIONS > Profiles để xem profile hiện hành).\n`
  : '');
function makeWorkDir() {
  const dir = workRoot(); // file LISP nằm thẳng trong thư mục này nên chỉ cần tin cậy đúng 1 thư mục (không cần thư mục con)
  fs.mkdirSync(dir, { recursive: true });
  for (const e of fs.readdirSync(dir)) fs.rmSync(path.join(dir, e), { recursive: true, force: true }); // dọn lần chạy trước
  fs.mkdirSync(path.join(dir, '0.xREF'), { recursive: true });
  fs.copyFileSync(LISP_FILE, LISP_FILE_TMP(dir));
  return dir;
}

// ---------------------------------------------------------------- API
/** Liệt kê layout của 1 DWG: [{index, viewports, ten}] */
async function listLayouts({ acCore, dwg, profile }) {
  const dir = makeWorkDir();
  const src = path.join(dir, 'src.dwg'); fs.copyFileSync(dwg, src);
  const files = { log: path.join(dir, 'index.log'), done: path.join(dir, 'index.done'), index: path.join(dir, 'index.txt') };
  const r = await runAcCore({ exe: acCore, dwg: src, workDir: dir, name: 'index', job: jobIndex(files), call: '(gop-index)', profile });
  if (!readDone(files.done)) throw new Error(`Không đọc được danh sách layout (accoreconsole thoát mã ${r.code}).\n--- nhật ký ---\n${readLog(files.log)}\n--- console ---\n${r.text}${TRUST_HINT(r.text)}\nThư mục làm việc: ${dir}`);
  return fs.readFileSync(files.index, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { const [i, n, ...t] = l.split('\t'); return { index: +i, viewports: +n, ten: t.join('\t') }; });
}

/**
 * @param {object} o
 * @param {string} o.acCore  đường dẫn accoreconsole.exe
 * @param {string} o.frame   file khung A3 mẫu (CC1_XREF_KHUNG_A3.dwg)
 * @param {object} o.info    {DuAn, GoiThau, ChuDauTu, NhaThau, LoaiHoSo}
 * @param {{file:string, ma:string, layouts:number[]}[]} o.sources  layouts = chỉ số theo thứ tự layoutlist
 * @param {string} o.outDir  thư mục đích ; o.outName tên file (không đuôi)
 * @returns {Promise<{dwg:string, frame:string, logs:string}>}
 */
async function mergeDwg(o) {
  const dir = makeWorkDir();
  const logs = [];
  const step = async (name, exe, dwg, job, call, doneFile, logFile) => {
    const r = await runAcCore({ exe, dwg, workDir: dir, name, job, call, profile: o.profile });
    const ok = readDone(doneFile);
    logs.push(`--- ${name} (exit ${r.code}) ---\n${readLog(logFile)}${ok ? '' : '\n--- console ---\n' + r.text + TRUST_HINT(r.text)}`);
    if (!ok) throw Object.assign(new Error(`Bước "${name}" thất bại.`), { logs: logs.join('\n') });
    return r;
  };

  // 1) trích model space theo viewport
  const boxes = [];
  const srcs = [];
  for (let i = 0; i < o.sources.length; i++) {
    const s = o.sources[i];
    const n = i + 1;
    const src = path.join(dir, `src${n}.dwg`); fs.copyFileSync(s.file, src);
    const f = { log: path.join(dir, `ex${n}.log`), done: path.join(dir, `ex${n}.done`), wb: path.join(dir, `wb${n}.dwg`), result: path.join(dir, `ex${n}.res`), names: path.join(dir, `names${n}.txt`), layouts: s.layouts };
    await step(`extract${n}`, o.acCore, src, jobExtract(f), '(gop-extract)', f.done, f.log);
    const m = fs.readFileSync(f.result, 'utf8').match(/BBOX (\S+) (\S+) (\S+) (\S+)/);
    boxes.push({ xmin: +m[1], ymin: +m[2], xmax: +m[3], ymax: +m[4] });
    srcs.push({ ma: s.ma, src, wb: f.wb, names: f.names });
  }
  const off = planOffsets(boxes);
  srcs.forEach((s, i) => Object.assign(s, off[i]));

  // 2) khung A3 theo dự án
  const cfg = JSON.parse(fs.readFileSync(FRAME_FIELDS, 'utf8'));
  const fields = cfg.fields.map((f) => ({ ...f, text: fillTemplate(f.template, o.info || {}) }));
  const frameIn = path.join(dir, 'frame_in.dwg'); fs.copyFileSync(o.frame, frameIn);
  const frameOut = path.join(dir, '0.xREF', FRAME_NAME + '.dwg');
  const ff = { log: path.join(dir, 'frame.log'), done: path.join(dir, 'frame.done'), out: frameOut, fields };
  await step('frame', o.acCore, frameIn, jobFrame(ff), '(gop-frame)', ff.done, ff.log);

  // 3) gộp (nền = bản khung đã điền thông tin)
  const base = path.join(dir, 'base_in.dwg'); fs.copyFileSync(frameOut, base);
  const outDwg = path.join(dir, 'ket-qua.dwg');
  const mf = { log: path.join(dir, 'merge.log'), done: path.join(dir, 'merge.done'), out: outDwg, sources: srcs, xrefs: [{ name: FRAME_NAME, path: `0.xREF\\${FRAME_NAME}.dwg` }], purge: !!o.purge };
  await step('merge', o.acCore, base, jobMerge(mf), '(gop-merge)', mf.done, mf.log);

  // 4) chép ra thư mục đích
  fs.mkdirSync(path.join(o.outDir, '0.xREF'), { recursive: true });
  const dst = path.join(o.outDir, (o.outName || 'BanVe-GopCC1') + '.dwg');
  fs.copyFileSync(outDwg, dst);
  const dstFrame = path.join(o.outDir, '0.xREF', FRAME_NAME + '.dwg');
  fs.copyFileSync(frameOut, dstFrame);
  const logText = logs.join('\n');
  fs.writeFileSync(path.join(o.outDir, 'nhat-ky-gop-dwg.txt'), logText);
  const warnings = logText.split(/\r?\n/).filter((l) => /CANH BAO/.test(l)).map((l) => l.replace(/^.*?CANH BAO:?\s*/, ''));
  return { dwg: dst, frame: dstFrame, logs: logText, warnings };
}

// ---------------------------------------------------------------- xuất từng file riêng + Sheet Set
const safeFile = (s) => String(s).replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'ban-ve';
/** Đặt tên cho các tờ: số tờ liên tục CC1-BPTC-01.. theo thứ tự nguồn rồi layout. */
function planSheets(items, prefix = 'CC1-BPTC-') {
  let n = 0;
  return items.flatMap((it) => it.layoutNames.map((layout) => {
    n++;
    return { subset: it.ma, subsetDesc: it.hangMuc || '', dwg: it.dwg, layout, number: prefix + String(n).padStart(2, '0'), title: layout, desc: it.hangMuc || it.ma, props: [{ key: 'HangMuc', value: it.hangMuc || '' }, { key: 'TyLe', value: '' }] };
  }));
}

async function exportDwgSet(o) {
  const { buildSheetSet } = require('./sheetset');
  const dir = makeWorkDir();
  const logs = [];
  const step = async (name, exe, dwg, job, call, doneFile, logFile) => {
    const r = await runAcCore({ exe, dwg, workDir: dir, name, job, call, profile: o.profile });
    const ok = readDone(doneFile);
    logs.push(`--- ${name} (exit ${r.code}) ---\n${readLog(logFile)}${ok ? '' : '\n--- console ---\n' + r.text + TRUST_HINT(r.text)}`);
    if (!ok) throw Object.assign(new Error(`Bước "${name}" thất bại.`), { logs: logs.join('\n') });
    return r;
  };
  fs.mkdirSync(path.join(o.outDir, '0.xREF'), { recursive: true });

  // 1) khung A3 điền thông tin dự án
  const cfg = JSON.parse(fs.readFileSync(FRAME_FIELDS, 'utf8'));
  const fields = cfg.fields.map((f) => ({ ...f, text: fillTemplate(f.template, o.info || {}) }));
  const frameIn = path.join(dir, 'frame_in.dwg'); fs.copyFileSync(o.frame, frameIn);
  const frameOut = path.join(dir, '0.xREF', FRAME_NAME + '.dwg');
  const ff = { log: path.join(dir, 'frame.log'), done: path.join(dir, 'frame.done'), out: frameOut, fields };
  await step('frame', o.acCore, frameIn, jobFrame(ff), '(gop-frame)', ff.done, ff.log);
  const dstFrame = path.join(o.outDir, '0.xREF', FRAME_NAME + '.dwg');
  fs.copyFileSync(frameOut, dstFrame);

  // 2) mỗi nguồn: giữ layout đã chọn, đổi khung, lưu thành file riêng
  const files = [];
  const items = [];
  const used = new Set();
  for (let i = 0; i < o.sources.length; i++) {
    const s = o.sources[i];
    const n = i + 1;
    const src = path.join(dir, `src${n}.dwg`); fs.copyFileSync(s.file, src);
    const f = { log: path.join(dir, `iso${n}.log`), done: path.join(dir, `iso${n}.done`), out: path.join(dir, `iso${n}.dwg`), names: path.join(dir, `iso${n}.txt`), layouts: s.layouts, xrefs: [{ name: FRAME_NAME, path: `0.xREF\\${FRAME_NAME}.dwg` }], purge: !!o.purge };
    await step(`isolate${n}`, o.acCore, src, jobIsolate(f), '(gop-isolate)', f.done, f.log);
    let base = `${String(n).padStart(2, '0')} - ${safeFile(path.basename(s.file, path.extname(s.file)))}`;
    while (used.has(base.toLowerCase())) base += '_';
    used.add(base.toLowerCase());
    const dst = path.join(o.outDir, base + '.dwg');
    fs.copyFileSync(f.out, dst);
    files.push(dst);
    const layoutNames = fs.readFileSync(f.names, 'utf8').split(/\r?\n/).filter(Boolean);
    items.push({ ma: s.ma, hangMuc: s.hangMuc, dwg: dst, layoutNames });
  }

  // 3) Sheet Set
  const sheets = planSheets(items);
  const info = o.info || {};
  const dstFile = path.join(o.outDir, `${safeFile(info.DuAn || 'DuAn')}.dst`);
  const props = ['DuAn', 'GoiThau', 'ChuDauTu', 'NhaThau', 'LoaiHoSo'].map((key) => ({ key, value: info[key] || '' }));
  const runSs = (job, call, name) => runAcCore({ exe: o.acCore, dwg: frameOut, workDir: dir, name, job, call, profile: o.profile, timeoutMs: 10 * 60 * 1000 });
  const ss = await buildSheetSet({ acadDir: path.dirname(o.acCore), runAcCore: runSs, manualDir: path.join(o.outDir, '0.TaoSheetSet'), dst: dstFile, workDir: dir, name: info.DuAn || 'Bien phap thi cong', desc: info.GoiThau || '', props, sheets });
  logs.push(`--- sheetset (${ss.ok ? 'OK' : 'LOI'}) ---\n${ss.log}`);
  const logText = logs.join('\n');
  fs.writeFileSync(path.join(o.outDir, 'nhat-ky-xuat-dwg.txt'), logText);
  const warnings = logText.split(/\r?\n/).filter((l) => /CANH BAO/.test(l)).map((l) => l.replace(/^.*?CANH BAO:?\s*/, ''));
  if (!ss.ok) warnings.push('Không tạo được file Sheet Set (.dst). Các file DWG đã xuất xong; xem nhật ký phần "sheetset".');
  return { files, dst: ss.ok ? dstFile : null, sheets: sheets.length, logs: logText, warnings };
}

module.exports = { workRoot, mergeDwg, exportDwgSet, planSheets, jobIsolate, listLayouts, planOffsets, fillTemplate, lispStr, uEsc, mtextUser, jobMerge, jobFrame, jobExtract };
