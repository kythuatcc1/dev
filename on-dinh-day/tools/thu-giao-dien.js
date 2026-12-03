// Thử giao diện bằng Playwright (Chromium có sẵn): node on-dinh-day/tools/thu-giao-dien.js [thư-mục-ra]
// Mở index.html qua máy chủ tĩnh tại gốc kho, đi qua các trang, thêm mặt cắt, bật bùng nền + xói ngầm, xuất thuyết minh .docx.
// Báo lỗi nếu trang có lỗi JavaScript.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..');
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'od-ui-'));
fs.mkdirSync(ra, { recursive: true });

const may = http.createServer((req, res) => {
  const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port, b = await chromium.launch(), loi = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
    pg.on('pageerror', (e) => loi.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    pg.on('dialog', (d) => d.accept());
    await pg.goto(`http://127.0.0.1:${cong}/on-dinh-day/index.html#mat-cat`);
    await pg.evaluate(() => localStorage.clear());
    await pg.reload();
    await pg.waitForSelector('#content h1');
    const chup = (ten) => pg.screenshot({ path: path.join(ra, 'ui-' + ten + '.png'), fullPage: true });
    // 1. mặt cắt mẫu: 3 kiểm tra cát sôi
    await chup('1-mat-cat');
    const dong = async () => (await pg.$$eval('#vung-ket-qua tbody tr', (t) => t.map((r) => r.innerText.replace(/\s+/g, ' ')))).join(' | ');
    assert.ok(/Terzaghi/.test(await dong()), 'có hàng Terzaghi: ' + await dong());
    // 2. sửa số: chân tường nông hơn → Terzaghi không đạt
    await pg.fill('[data-bind="matCat.0.hinhHoc.chanTuong"]', '-10,5');
    assert.ok((await pg.evaluate(() => OD.app.kq.matCat[0].dat)) === false, 'chân tường -10,5 phải không đạt');
    await pg.fill('[data-bind="matCat.0.hinhHoc.chanTuong"]', '-13');
    // 3. bật bùng nền + xói ngầm, nhập ví dụ trong ảnh
    await pg.check('[data-bind="matCat.0.bat.bungNen"]');
    await pg.check('[data-bind="matCat.0.bat.xoiNgam"]');
    await pg.fill('[data-bind="matCat.0.hinhHoc.daiHo"]', '-12,7');
    await pg.fill('[data-bind="matCat.0.hinhHoc.mnnNgoai"]', '-0,8');
    await pg.fill('[data-bind="matCat.0.hinhHoc.mnnTrong"]', '-13,7');
    await pg.fill('[data-bind="matCat.0.hinhHoc.chanTuong"]', '-24,5');
    await pg.fill('[data-bind="matCat.0.hinhHoc.bienKhongTham"]', '-50');
    const bn = await pg.evaluate(() => OD.app.kq.matCat[0].bungNen);
    assert.ok(Math.abs(bn.F - 1.135294) < 1e-5, 'F bùng nền = ' + bn.F);
    await chup('2-bung-nen');
    // 4. thêm mặt cắt
    await pg.click('[data-action="mc-them"]');
    assert.strictEqual(await pg.evaluate(() => OD.app.state.matCat.length), 2);
    // 5. trang kết quả, dự án
    for (const id of ['ket-qua', 'du-an']) {
      await pg.click(`[data-trang="${id}"]`); await pg.waitForTimeout(150);
      assert.ok(await pg.textContent('#content h1'), 'trang ' + id);
      await chup('3-' + id);
    }
    // 6. xuất Word
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-action="xuat-tm"]')]);
    const f = path.join(ra, dl.suggestedFilename()); await dl.saveAs(f);
    assert.ok(fs.statSync(f).size > 20000, 'file Word quá nhỏ');
    console.log('Word:', f, fs.statSync(f).size, 'byte');
    // 7. lưu / mở dự án qua localStorage: tải lại giữ số liệu
    await pg.reload(); await pg.waitForSelector('#content h1');
    assert.strictEqual(await pg.evaluate(() => OD.app.state.matCat.length), 2, 'tải lại giữ 2 mặt cắt');
  } finally { await b.close(); may.close(); }
  if (loi.length) { console.error('LỖI TRANG:\n' + loi.join('\n')); process.exit(1); }
  console.log('Giao diện: đạt, ảnh trong', ra);
});
