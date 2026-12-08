const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { scan, parseTen } = require('../src/core/library');

test('parseTen tách mã và tên', () => {
  assert.deepStrictEqual(parseTen('/x/I.5._BPTC_coc_ep_PHC_D600.docx'), { ma: 'I.5', ten: 'BPTC coc ep PHC D600' });
  assert.strictEqual(parseTen('II.10_GianGiao.dwg').ma, 'II.10');
});

test('scan ghép cặp bản vẽ và thuyết minh, báo thiếu', () => {
  const g = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-'));
  const put = (p) => { fs.mkdirSync(path.dirname(path.join(g, p)), { recursive: true }); fs.writeFileSync(path.join(g, p), 'x'); };
  put('ThuyetMinh/NhaNuoc/01-CocEp/I.5_CocEp.docx');
  put('BanVe/NhaNuoc/01-CocEp/I.5_CocEp.dwg');
  put('ThuyetMinh/NhaNuoc/02-CocNhoi/I.6_CocNhoi.docx');
  put('ThuyetMinh/NhaNuoc/02-CocNhoi/_LichSu/I.6_cu.docx');
  put('ThuyetMinh/TuNhan/03-GianGiao/~$tam.docx');
  const l = scan(g);
  assert.strictEqual(l.length, 2);
  const ep = l.find((x) => x.ma === 'I.5');
  assert.deepStrictEqual(ep.thieu, []);
  assert.strictEqual(ep.loai, 'Nhà nước');
  assert.deepStrictEqual(l.find((x) => x.ma === 'I.6').thieu, ['bản vẽ']);
});
