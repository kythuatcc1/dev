const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const { mergeDocx } = require('../src/core/word-merge');

// File mẫu thật không đưa lên Git (repo công khai). Đặt vào thư mục mau-thu/ để chạy test này.
const dir = path.join(__dirname, '..', 'mau-thu');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.docx$/i.test(f)).sort() : [];

test('ghép 2 thuyết minh mẫu', { skip: files.length < 2 && 'thiếu file mẫu trong mau-thu/' }, async () => {
  const docs = files.slice(0, 2).map((f, i) => ({ ma: ['I.5', 'I.6'][i], buffer: fs.readFileSync(path.join(dir, f)) }));
  const { buffer } = await mergeDocx(docs, { TenCongTrinh: 'CT THU' });
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file('word/document.xml').async('string');
  assert.ok(xml.includes('CT THU'));
  const num = await zip.file('word/numbering.xml').async('string');
  assert.ok(num.includes('w:val="I.5.%1"') && num.includes('w:val="I.6.%1"'));
  assert.ok(!/TOC \\o "1-3" \\h \\z \\u [^<]*PAGEREF/.test(xml), 'còn mục lục riêng');
  assert.strictEqual((xml.match(/TOC \\o/g) || []).length, 1);
  const rels = await zip.file('word/_rels/document.xml.rels').async('string');
  for (const m of rels.matchAll(/Target="(media|embeddings)\/([^"]+)"/g)) assert.ok(zip.file(`word/${m[1]}/${m[2]}`), 'thiếu ' + m[2]);
});

test('không có tài liệu thì báo lỗi', async () => {
  await assert.rejects(() => mergeDocx([]));
});
