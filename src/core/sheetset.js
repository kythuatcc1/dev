'use strict';
// Tạo Sheet Set (.dst) bằng PowerShell + COM AcSmComponents (cài cùng AutoCAD). Chỉ Windows.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PS_FILE = path.join(__dirname, 'tao-sheetset.ps1');

/**
 * @param {object} o
 * @param {string} o.dst      đường dẫn .dst
 * @param {string} o.workDir  thư mục làm việc (ghi json, log)
 * @param {string} o.name     tên Sheet Set
 * @param {{key:string,value:string}[]} o.props  thuộc tính dự án
 * @param {{subset,subsetDesc,dwg,layout,number,title,desc,props}[]} o.sheets
 * @returns {Promise<{ok:boolean, log:string}>}
 */
function buildSheetSet(o) {
  if (process.platform !== 'win32') return Promise.resolve({ ok: false, log: 'Sheet Set chỉ tạo được trên Windows có AutoCAD.' });
  const cfgFile = path.join(o.workDir, 'sheetset.json');
  const logFile = path.join(o.workDir, 'sheetset.log');
  const ps1 = path.join(o.workDir, 'tao-sheetset.ps1');
  fs.writeFileSync(cfgFile, '\ufeff' + JSON.stringify({ acadDir: o.acadDir || '', dst: o.dst, log: logFile, name: o.name, desc: o.desc || '', props: o.props, sheets: o.sheets }));
  fs.copyFileSync(PS_FILE, ps1);
  fs.writeFileSync(logFile, '');
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, '-Config', cfgFile], { windowsHide: true });
    const out = [];
    p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
    const t = setTimeout(() => p.kill(), 10 * 60 * 1000);
    p.on('error', (e) => { clearTimeout(t); resolve({ ok: false, log: `Không chạy được PowerShell: ${e.message}` }); });
    p.on('close', (code) => {
      clearTimeout(t);
      const log = fs.readFileSync(logFile, 'utf8').replace(/\ufeff/g, '') || Buffer.concat(out).toString('utf8');
      resolve({ ok: code === 0 && fs.existsSync(o.dst), log: `${log}\n(PowerShell thoát mã ${code})` });
    });
  });
}

module.exports = { buildSheetSet };
