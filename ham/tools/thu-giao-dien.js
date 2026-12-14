// Thử giao diện CC1 Hầm bằng Playwright: node ham/tools/thu-giao-dien.js [thư-mục-ra]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..');
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'ham-ui-'));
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
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html`);
    await pg.evaluate(() => localStorage.clear());
    await pg.reload();
    await pg.waitForSelector('#content h1');
    const chup = (t) => pg.screenshot({ path: path.join(ra, 'ui-' + t + '.png'), fullPage: true });
    await chup('1-chon');
    await pg.click('[data-action="chon-bien-phap"][data-id="bottom-up"]');
    await pg.waitForSelector('#content h1');
    await chup('2-du-an');
    await pg.fill('[data-bind="duAn.ten"]', 'Dự án thử');
    await pg.click('[data-trang="b-du-lieu"]');
    await pg.click('[data-action="nap-mau-chung"]');
    await chup('3-du-lieu');
    await pg.click('[data-trang="b-on-dinh-day"]');
    await pg.waitForTimeout(200);
    await chup('4-on-dinh-day');
    const k1 = await pg.evaluate(() => HAM.app.kq.buoc.map((b) => b.id + ':' + b.trangThai));
    console.log(k1.join(' '));
    await pg.click('[data-trang="b-tuong-vay"]');
    await chup('5-tuong-vay');
    // bước Tường vây là bài gộp lõi module (thử đầy đủ ở thu-giao-dien-module.js); chưa có số liệu module trên máy → báo, vẫn "chưa đủ số liệu"
    await pg.click('[data-action="tuong-vay-lay-may"]');
    assert.match(await pg.textContent('#content'), /chưa lấy kết quả module Tường vây/);
    await pg.click('[data-trang="tong-hop"]');
    await chup('6-tong-hop');
    const [d1] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-action="xuat-tm"]')]);
    await d1.saveAs(path.join(ra, 'thuyet-minh.docx'));
    const [d2] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-action="xuat-excel"]')]);
    await d2.saveAs(path.join(ra, 'bang-tinh.xlsx'));
    await pg.click('[data-trang="chon"]');
    for (const id of ['semi-top-down', 'top-down']) { await pg.click('[data-trang="chon"]'); await pg.click(`[data-action="chon-bien-phap"][data-id="${id}"]`); await pg.click('[data-trang^="b-"]'); await chup('7-' + id); }
    assert.deepStrictEqual(loi, [], 'lỗi trang: ' + loi.join(' | '));
    console.log('OK ->', ra);
  } catch (e) { console.error('LỖI:', e.message, loi); process.exitCode = 1; }
  await b.close(); may.close();
});
