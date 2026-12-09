'use strict';
// Tạo Sheet Set (.dst) – chỉ Windows có AutoCAD 2027.
//  1) PowerShell (tao-interop.ps1) tạo assembly interop từ type library AcSmComponents*.tlb
//  2) accoreconsole NETLOAD plugin cc1sheetset.dll rồi chạy lệnh CC1TAOSS (đọc sheetset.json cạnh DLL).
// Mã nguồn plugin: tools/cc1-sheetset (dotnet build -c Release).
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PS_FILE = path.join(__dirname, 'tao-interop.ps1');
const PLUGIN = path.join(__dirname, 'cc1sheetset.dll');
const fwd = (p) => p.replace(/\\/g, '/');
const readText = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/﻿/g, '') : '');

function runPs(args, timeoutMs) {
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ...args], { windowsHide: true });
    const out = [];
    p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
    const t = setTimeout(() => p.kill(), timeoutMs);
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, text: `Không chạy được PowerShell: ${e.message}` }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, text: Buffer.concat(out).toString('utf8') }); });
  });
}

/**
 * @param {object} o
 * @param {string} o.dst      đường dẫn .dst
 * @param {string} o.workDir  thư mục làm việc tin cậy của AutoCAD (chứa DLL, json, log)
 * @param {string} o.acadDir  thư mục cài AutoCAD
 * @param {(job:string, call:string, name:string)=>Promise<{code:number,text:string}>} o.runAcCore  chạy accoreconsole
 * @param {string} o.name     tên Sheet Set
 * @param {{key:string,value:string}[]} o.props  thuộc tính dự án
 * @param {{subset,subsetDesc,dwg,layout,number,title,desc,props}[]} o.sheets
 * @param {string} [o.manualDir]  nếu có: chép bộ chạy tay (DLL + json) vào đây
 * @returns {Promise<{ok:boolean, log:string}>}
 */
async function buildSheetSet(o) {
  if (process.platform !== 'win32') return { ok: false, log: 'Sheet Set chỉ tạo được trên Windows có AutoCAD.' };
  const logFile = path.join(o.workDir, 'sheetset.log');
  fs.writeFileSync(logFile, '');
  const cfg = { dst: o.dst, log: logFile, name: o.name, desc: o.desc || '', props: o.props, sheets: o.sheets };
  fs.writeFileSync(path.join(o.workDir, 'sheetset.json'), JSON.stringify(cfg, null, 1));
  const dll = path.join(o.workDir, 'cc1sheetset.dll');
  fs.copyFileSync(PLUGIN, dll);
  fs.copyFileSync(PS_FILE, path.join(o.workDir, 'tao-interop.ps1'));

  const ps = await runPs([path.join(o.workDir, 'tao-interop.ps1'), '-OutDir', o.workDir, '-AcadDir', o.acadDir || '', '-Log', logFile], 5 * 60 * 1000);
  if (ps.code !== 0) return { ok: false, log: `${readText(logFile) || ps.text}\n(Tạo interop: PowerShell thoát mã ${ps.code})` };

  const doneFile = path.join(o.workDir, 'sheetset.done');
  const r = await o.runAcCore('', `(progn (command "_.NETLOAD" "${fwd(dll)}") (command "CC1TAOSS") (princ))`, 'sheetset');
  const ok = readText(doneFile).trim() === 'OK' && fs.existsSync(o.dst);
  let log = readText(logFile);
  if (!ok) log += `\n--- console ---\n${r.text}`;

  if (o.manualDir) {
    // Bộ chạy tay: trong AutoCAD gõ NETLOAD -> chọn cc1sheetset.dll trong thư mục này -> gõ CC1TAOSS
    fs.mkdirSync(o.manualDir, { recursive: true });
    for (const f of fs.readdirSync(o.workDir)) if (/^(cc1sheetset\.dll|Interop\..*\.dll)$/i.test(f)) fs.copyFileSync(path.join(o.workDir, f), path.join(o.manualDir, f));
    fs.writeFileSync(path.join(o.manualDir, 'sheetset.json'), JSON.stringify({ ...cfg, log: path.join(o.manualDir, 'sheetset.log') }, null, 1));
    fs.writeFileSync(path.join(o.manualDir, 'HUONG-DAN.txt'), 'Tạo Sheet Set bằng tay (khi bước tự động lỗi):\r\n1. Mở AutoCAD 2027.\r\n2. Gõ NETLOAD, chọn file cc1sheetset.dll trong thư mục này (chọn "Load" nếu AutoCAD hỏi).\r\n3. Gõ CC1TAOSS. Kết quả ghi vào sheetset.log trong thư mục này.\r\n4. Mở file .dst bằng lệnh SHEETSET > Open.\r\n');
  }
  return { ok, log };
}

module.exports = { buildSheetSet };
