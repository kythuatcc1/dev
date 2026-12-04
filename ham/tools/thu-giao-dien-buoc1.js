// Thử bước 1 (dữ liệu chung): cảnh báo / lỗi chặn khi nhập sai. node ham/tools/thu-giao-dien-buoc1.js [thư mục ra]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..'), ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'ham-b1-'));
fs.mkdirSync(ra, { recursive: true });
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const may = http.createServer((req, res) => { const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
may.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch(), loi = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
    pg.on('pageerror', (e) => loi.push(e.message));
    await pg.goto(`http://127.0.0.1:${may.address().port}/ham/index.html`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForSelector('#content h1');
    await pg.click('[data-action="chon-bien-phap"][data-id="semi-top-down"]'); await pg.click('[data-trang="b-du-lieu"]'); await pg.waitForSelector('[data-action="nap-mau-chung"]');
    await pg.click('[data-action="nap-mau-chung"]');
    assert.equal(await pg.locator('#vung-ket-qua .alert-fail, #vung-ket-qua .alert-warn').count(), 0, 'số liệu mẫu không cảnh báo');
    await pg.fill('[data-bind="chung.hinhHoc.chanTuong"]', '-8'); await pg.waitForSelector('.alert-fail');
    await pg.screenshot({ path: path.join(ra, 'b1-loi.png'), fullPage: true });
    await pg.fill('[data-bind="chung.hinhHoc.chanTuong"]', '-13'); await pg.fill('[data-bind="chung.dat.gamma"]', '2,02'); await pg.waitForSelector('.alert-warn');
    assert.deepEqual(loi, []); console.log('OK', ra);
  } catch (e) { console.error('LỖI', e.message); process.exitCode = 1; } finally { await b.close(); may.close(); }
});
