#!/usr/bin/env node
// Dùng thử: node tools/ghep-thuyet-minh.js ra.docx "I.5=a.docx" "I.6=b.docx"
const fs = require('fs');
const { mergeDocx } = require('../src/core/word-merge');
(async () => {
  const [out, ...ins] = process.argv.slice(2);
  if (!out || !ins.length) { console.error('Cú pháp: node tools/ghep-thuyet-minh.js ra.docx "I.5=file1.docx" "I.6=file2.docx"'); process.exit(1); }
  const docs = ins.map((a) => { const i = a.indexOf('='); return { ma: a.slice(0, i), buffer: fs.readFileSync(a.slice(i + 1)) }; });
  const info = { TenCongTrinh: 'CÔNG TRÌNH THỬ NGHIỆM', ChuDauTu: 'CHỦ ĐẦU TƯ (thử)', DiaDiem: 'Hà Nội', NhaThau: 'CC1', NgayThang: 'Tháng 12 năm 2026' };
  const { buffer, warnings } = await mergeDocx(docs, info);
  fs.writeFileSync(out, buffer);
  console.log('Đã ghi', out, `(${(buffer.length / 1e6).toFixed(2)} MB)`);
  warnings.forEach((w) => console.log('  ! ' + w));
})().catch((e) => { console.error(e); process.exit(1); });
