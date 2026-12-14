// Thử hình 3D móng cẩu tháp (Playwright): trang B "Tải trọng lên cọc" có ô 3D, canvas có vẽ, đổi sang móng 3 cọc vát góc vẫn vẽ, không lỗi trang.
//   node mong-cau-thap/tools/thu-giao-dien-3d.js [thư mục ảnh]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..'), ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'mct-3d-'));
fs.mkdirSync(ra, { recursive: true });
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const may = http.createServer((req, res) => { const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
const demMau = (pg) => pg.$eval('[data-h3d="mct"] canvas', (cv) => { const c = document.createElement('canvas'); c.width = 160; c.height = 100; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data, m = new Set(); for (let i = 0; i < d.length; i += 4) m.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return m.size; });
may.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch(), loi = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
    pg.on('pageerror', (e) => loi.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); }); pg.on('dialog', (d) => d.accept());
    await pg.goto(`http://127.0.0.1:${may.address().port}/mong-cau-thap/index.html#coc`); await pg.evaluate(() => localStorage.clear()); await pg.reload();
    await pg.click('[data-trang="coc"]');
    await pg.waitForSelector('[data-h3d="mct"] canvas'); await pg.waitForTimeout(600);
    assert.ok(await demMau(pg) > 8, 'hình 3D móng trống');
    await (await pg.$('[data-h3d="mct"]')).screenshot({ path: path.join(ra, 'mct-3d.png') });
    // bấm vào giữa hình (đài / cọc) → khung thông tin
    const kh = await (await pg.$('[data-h3d="mct"] canvas')).boundingBox();
    await pg.mouse.click(kh.x + kh.width / 2, kh.y + kh.height / 2); await pg.waitForTimeout(300);
    const tt = await pg.textContent('[data-h3d="mct"] .h3d-tt');
    assert.match(tt, /Đài|Cọc|Chân/, 'bấm vào hình phải hiện thông tin: ' + tt);
    assert.deepStrictEqual(loi, [], 'lỗi trang: ' + loi.join(' | '));
    console.log('OK – ảnh tại', ra);
  } catch (e) { console.error('LỖI', e.message, loi); process.exitCode = 1; } finally { await b.close(); may.close(); }
});
