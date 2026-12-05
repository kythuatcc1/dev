// Thử giao diện các bài mới: tải & tổ hợp, TTGH1, chọc thủng, PMH, liên kết kingpost (nhập tay, bấm xuất Word/Excel không kiểm ở đây).
//   node ham/tools/thu-giao-dien-ket.js [thư mục ra]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..'), ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'ham-ui-ket-'));
fs.mkdirSync(ra, { recursive: true });
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const may = http.createServer((req, res) => { const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port, b = await chromium.launch(), loi = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
    pg.on('pageerror', (e) => loi.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForSelector('#content h1');
    await pg.click('[data-action="chon-bien-phap"][data-id="semi-top-down"]'); await pg.waitForSelector('#content h1');
    const dien = (id, v) => pg.fill('[data-bind="' + id + '"]', String(v));
    // liên kết kingpost: mặc định là số liệu MD3-1
    await pg.click('[data-trang="b-lien-ket-kingpost"]'); await pg.waitForSelector('[data-bind="bai.lien-ket-kingpost.Nmax"]');
    let t = await pg.textContent('#vung-ket-qua'); assert.match(t, /4\s?098[,.]9/); assert.match(t, /4\s?154[,.]9/); assert.match(t, /ĐẠT/); await pg.screenshot({ path: path.join(ra, 'ket-1-lien-ket.png'), fullPage: true });
    await dien('bai.lien-ket-kingpost.bl.n', 10); t = await pg.textContent('#vung-ket-qua'); assert.match(t, /KHÔNG ĐẠT/, 'giảm bu lông còn 10 phải không đạt'); 
    // PMH
    await pg.click('[data-trang="b-pmh"]'); await pg.waitForSelector('[data-bind="bai.pmh-san.cot.0.P"]');
    for (const [k, v] of [['ten', 'C-1'], ['vt', '1-A'], ['h', 20], ['a0', 2], ['cx', 150], ['cy', 60], ['P', 197.7]]) await dien('bai.pmh-san.cot.0.' + k, v);
    await pg.selectOption('[data-bind="bai.pmh-san.cot.0.ca"]', '2');
    t = await pg.textContent('#vung-ket-qua'); assert.match(t, /738[,.]72/); await pg.screenshot({ path: path.join(ra, 'ket-2-pmh.png'), fullPage: true });
    // chọc thủng kingpost
    await pg.click('[data-trang="b-xuyen-thung"]'); await pg.waitForSelector('[data-bind="bai.xuyen-thung.cot.0.F"]');
    await dien('bai.xuyen-thung.h', 600); await dien('bai.xuyen-thung.cot.0.ten', 'KP1'); await dien('bai.xuyen-thung.cot.0.F', 1124);
    t = await pg.textContent('#vung-ket-qua'); assert.match(t, /ĐẠT/); await pg.screenshot({ path: path.join(ra, 'ket-3-xuyen-thung.png'), fullPage: true });
    // TTGH1 + tổ hợp tải: chỉ mở trang
    for (const id of ['etabs-ket-cau', 'ttgh']) { await pg.click('[data-trang="b-' + id + '"]'); await pg.waitForSelector('#vung-ket-qua'); await pg.screenshot({ path: path.join(ra, 'ket-4-' + id + '.png'), fullPage: true }); }
    // bài bổ sung theo TM / BCTT: mặc định là số liệu MD3-1
    const kiem = [['coc-kingpost', /10\s?203/, 'bai.coc-kingpost.Nd'], ['gia-cuong', /37[,.]3/, 'bai.gia-cuong-dam.dong.0.M'], ['chuyen-vi', /Trung bình/, 'bai.chuyen-vi-tuong.Hmax'], ['lien-ket-bctt', /3\s?837/, 'bai.lien-ket-bctt.san.gc']];
    for (const [id, re, o] of kiem) {
      await pg.click('[data-trang="b-' + id + '"]'); await pg.waitForSelector('[data-bind="' + o + '"]');
      t = await pg.textContent('#vung-ket-qua'); assert.match(t, re, id); await pg.screenshot({ path: path.join(ra, 'ket-5-' + id + '.png'), fullPage: true });
    }
    await pg.click('[data-trang="b-coc-kingpost"]'); await dien('bai.coc-kingpost.Nd', 6000); t = await pg.textContent('#vung-ket-qua'); assert.match(t, /KHÔNG ĐẠT/, 'Nd 6000 phải không đạt');
    await pg.click('[data-trang="b-chuyen-vi"]'); t = await pg.textContent('#vung-ket-qua'); assert.match(t, /83/); assert.match(t, /cần xem lại/);
    assert.deepEqual(loi, [], 'lỗi trang: ' + loi.join(' | '));
    console.log('OK – ảnh tại', ra);
  } catch (e) { console.error('LỖI', e.message, loi); process.exitCode = 1; } finally { await b.close(); may.close(); }
});
