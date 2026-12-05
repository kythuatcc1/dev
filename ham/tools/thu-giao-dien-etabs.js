// Thử giao diện "Lấy nội lực tự động từ ETABS (API)": mở file kết quả cầu nối mẫu (thanh-doc) ở bài hệ chống và kiểm tra dầm.
//   node ham/tools/thu-giao-dien-etabs.js [thư mục ảnh]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..'), ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'ham-ui-etabs-'));
const MAU = path.join(__dirname, '..', 'tests', 'du-lieu', 'thanh-doc-mau.json');
fs.mkdirSync(ra, { recursive: true });
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const may = http.createServer((req, res) => { const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port, b = await chromium.launch(), loi = [], hop = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    pg.on('dialog', (d) => { hop.push(d.message()); d.accept(); }); pg.on('pageerror', (e) => loi.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForSelector('#content h1');
    await pg.click('[data-action="chon-bien-phap"][data-id="bottom-up"]'); await pg.waitForSelector('#content h1');
    const moFile = async (id) => {
      const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action="etd-file"][data-bai="' + id + '"]')]);
      await fc.setFiles(MAU); await pg.waitForFunction(() => /Đang dùng: file cầu nối/.test(document.querySelector('#content').textContent));
    };
    await pg.click('[data-trang="b-he-chong"]'); await pg.waitForSelector('[data-action="etd-lay"]');
    // web: nút lấy trực tiếp báo chỉ có trong .exe
    await pg.fill('[data-bind="bai.he-chong-thep.etabsTD.group"]', 'HE_CHONG'); await pg.fill('[data-bind="bai.he-chong-thep.etabsTD.toHop"]', 'ULS');
    await pg.click('[data-action="etd-lay"][data-bai="he-chong-thep"]'); assert.match(hop.pop(), /chỉ có trong chương trình \.exe/);
    await moFile('he-chong-thep');
    assert.match(hop.pop() || '', /D400x600/);
    const t = await pg.textContent('#vung-ket-qua'); assert.match(t, /S1 B1/); assert.match(t, /X1 B1/); assert.match(t, /C1 T1/);
    await pg.screenshot({ path: path.join(ra, '1-he-chong-etabs.png'), fullPage: true });
    await pg.click('[data-trang="b-kt-dam"]'); await pg.waitForSelector('[data-action="etd-file"][data-bai="kt-dam"]');
    await pg.fill('[data-bind="bai.kt-dam.etabsTD.toHop"]', 'ULS'); await pg.fill('[data-bind="bai.kt-dam.etabsTD.toHopTc"]', 'SLS'); await pg.fill('[data-bind="bai.kt-dam.etabsTD.toHopDh"]', 'SLSDH');
    await moFile('kt-dam');
    const v = await pg.$$eval('[data-bind^="bai.kt-dam.dong."][data-bind$=".M"]', (x) => x.map((e) => e.value));
    assert.deepEqual(v, ['-180', '130', '-170']);
    await pg.screenshot({ path: path.join(ra, '2-kt-dam-etabs.png'), fullPage: true });
    assert.deepEqual(loi, [], 'lỗi trang: ' + loi.join(' | '));
    console.log('OK – ảnh tại', ra);
  } catch (e) { console.error('LỖI', e.message, loi, hop); process.exitCode = 1; } finally { await b.close(); may.close(); }
});
