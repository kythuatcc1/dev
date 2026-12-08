#!/usr/bin/env node
// Chạy thử gộp DWG trên Windows có AutoCAD:
//   node tools/gop-dwg.js layouts "C:\...\BPTC - DAM DH.dwg"
//   node tools/gop-dwg.js gop cau-hinh.json
// cau-hinh.json: { "acCore": "C:\\Program Files\\Autodesk\\AutoCAD 2027\\accoreconsole.exe",
//   "frame": "C:\\...\\CC1_XREF_KHUNG_A3.dwg", "outDir": "C:\\...\\ra", "outName": "BanVe-Gop",
//   "info": {"DuAn":"...","GoiThau":"...","ChuDauTu":"...","NhaThau":"...","LoaiHoSo":"DỰ THẦU"},
//   "sources": [ {"file":"C:\\...\\a.dwg","ma":"I.5","layouts":[0,3]} ] }
const fs = require('fs');
const { mergeDwg, listLayouts } = require('../src/core/dwg-merge');
const DEFAULT = 'C:\\Program Files\\Autodesk\\AutoCAD 2027\\accoreconsole.exe';
(async () => {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'layouts') {
    const l = await listLayouts({ acCore: process.env.ACCORE || DEFAULT, dwg: arg });
    l.forEach((x) => console.log(`${x.index}\t${x.viewports} vp\t${x.ten}`));
  } else if (cmd === 'gop') {
    const cfg = JSON.parse(fs.readFileSync(arg, 'utf8'));
    cfg.acCore = cfg.acCore || process.env.ACCORE || DEFAULT;
    try { const r = await mergeDwg(cfg); console.log('Xong:', r.dwg); }
    catch (e) { console.error(e.message); if (e.logs) console.error(e.logs); process.exit(1); }
  } else { console.error('Cú pháp: layouts <file.dwg> | gop <cau-hinh.json>'); process.exit(1); }
})();
