// Thử giao diện các bước bottom-up mới và bài dầm / sàn tích hợp: node ham/tools/thu-giao-dien-bu.js [thư mục ra]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..'), ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'ham-ui-bu-'));
fs.mkdirSync(ra, { recursive: true });
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const may = http.createServer((req, res) => { const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port, b = await chromium.launch(), loi = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    pg.on('dialog', (d) => d.accept()); pg.on('pageerror', (e) => loi.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForSelector('#content h1');
    await pg.click('[data-action="chon-bien-phap"][data-id="bottom-up"]'); await pg.waitForSelector('#content h1');
    const kiem = [['cu-larsen', /0[,.]687/], ['coc-vay', /108[,.]86/], ['he-chong', /0[,.]671/], ['lien-ket-chong', /KHÔNG ĐẠT/], ['kt-dam', /CB01/]];
    let i = 1;
    const chup = async (kiem, tien) => { for (const [id, re] of kiem) {
      await pg.click('[data-trang="b-' + id + '"]'); await pg.waitForSelector('#vung-ket-qua');
      const t = await pg.textContent('#vung-ket-qua'); assert.match(t, re, id);
      await pg.screenshot({ path: path.join(ra, tien + (i++) + '-' + id + '.png'), fullPage: true });
    } };
    await chup(kiem, 'bu-');
    await pg.click('[data-trang="chon"]'); await pg.click('[data-action="chon-bien-phap"][data-id="semi-top-down"]');
    await pg.waitForSelector('#content h1');
    await chup([['he-chong-semi', /0[,.]878/], ['lien-ket-semi', /944[,.]46/], ['san-thao-tac', /421[,.]9/], ['dau-coc', /4\s?585/], ['nen-coppha', /118[,.]5/], ['kt-san', /0[,.]20/]], 'semi-');
    await pg.click('[data-trang="b-lien-ket-bctt"]'); await pg.click('[data-action="bctt-nap-du"]');
    await pg.waitForFunction(() => /509/.test(document.querySelector('#content').textContent) && document.querySelectorAll('[data-bind^="bai.lien-ket-bctt.noi.dong."]').length > 2000);
    const t = await pg.textContent('#vung-ket-qua'); assert.match(t, /C15/); await pg.screenshot({ path: path.join(ra, 'semi-bctt-du.png') });
    assert.deepEqual(loi, [], 'lỗi trang: ' + loi.join(' | '));
    console.log('OK – ảnh tại', ra);
  } catch (e) { console.error('LỖI', e.message, loi); process.exitCode = 1; } finally { await b.close(); may.close(); }
});
