const test = require('node:test');
const assert = require('node:assert');
const { planOffsets, fillTemplate, lispStr, uEsc, mtextUser, jobMerge, jobFrame } = require('../src/core/dwg-merge');

test('uEsc đổi chữ có dấu sang \\U+XXXX', () => {
  assert.strictEqual(uEsc('DỰ ÁN'), 'D\\U+1EF0 \\U+00C1N');
});
test('mtextUser thoát ký tự đặc biệt của MText', () => {
  assert.strictEqual(mtextUser('A{b}\\c\nd'), 'A\\{b\\}\\\\c\\Pd');
});
test('fillTemplate giữ định dạng MText và thay <<Khoá>>', () => {
  const t = fillTemplate('\\pxqc;{\\C0;<<ChuDauTu>>}', { ChuDauTu: 'Công ty Ánh' });
  assert.strictEqual(t, '\\pxqc;{\\C0;C\\U+00F4ng ty \\U+00C1nh}');
});
test('lispStr nhân đôi dấu gạch chéo (giá trị trong LISP là 1 dấu)', () => {
  assert.strictEqual(lispStr('a\\Ub"c'), '"a\\\\Ub\\"c"');
});
test('planOffsets xếp các nguồn cạnh nhau, đưa về gần gốc toạ độ', () => {
  const r = planOffsets([{ xmin: 1.5e6, ymin: 2.5e5, xmax: 1.5e6 + 1000, ymax: 2.5e5 + 500 }, { xmin: 2e6, ymin: 3e5, xmax: 2e6 + 2000, ymax: 3.1e5 }], 100);
  assert.deepStrictEqual(r[0], { dx: -1.5e6, dy: -2.5e5 });
  assert.strictEqual(r[1].dx, 1100 - 2e6);
});
test('job gộp sinh LISP đủ trường', () => {
  const j = jobMerge({ log: 'C:\\t\\m.log', done: 'C:\\t\\m.done', out: 'C:\\t\\o.dwg', purge: true,
    sources: [{ ma: 'I.5', src: 'C:\\t\\s1.dwg', wb: 'C:\\t\\w1.dwg', names: 'C:\\t\\n1.txt', dx: -1, dy: 2 }],
    xrefs: [{ name: '!CC1 XREF KHUNG A3', path: '0.xREF\\!CC1 XREF KHUNG A3.dwg' }] });
  assert.match(j, /\*gop-sources\* '\(\("I\.5" "C:\/t\/s1\.dwg" "C:\/t\/w1\.dwg" -1\.000 2\.000 "C:\/t\/n1\.txt"\)\)/);
  assert.match(j, /\*gop-purge\* T/);
  assert.match(j, /0\.xREF\\\\!CC1 XREF KHUNG A3\.dwg/);
});
test('job khung nhúng chữ MText', () => {
  const j = jobFrame({ log: 'a', done: 'b', out: 'c', fields: [{ id: 'X', x: 1, y: 2, tol: 1.5, text: '\\pxqc;AB' }] });
  assert.match(j, /\("X" 1 2 1\.5 "\\\\pxqc;AB" ""\)/);
});

test('planSheets đánh số tờ liên tục theo nguồn và layout', () => {
  const { planSheets, jobIsolate } = require('../src/core/dwg-merge');
  const s = planSheets([{ ma: 'A', hangMuc: 'H1', dwg: 'a.dwg', layoutNames: ['L1', 'L2'] }, { ma: 'B', hangMuc: '', dwg: 'b.dwg', layoutNames: ['L3'] }]);
  assert.deepStrictEqual(s.map((x) => x.number), ['CC1-BPTC-01', 'CC1-BPTC-02', 'CC1-BPTC-03']);
  assert.strictEqual(s[2].desc, 'B');
  const j = jobIsolate({ log: 'C:\\l.log', done: 'd', out: 'o', names: 'n', layouts: [0, 2], xrefs: [{ name: 'K', path: '0.xREF\\K.dwg' }], purge: true });
  assert.match(j, /\*gop-layouts\* '\(0 2\)/);
});
