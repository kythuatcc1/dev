// Thử giao diện các bài ETABS / PLAXIS / TTGH2 của semi top-down bằng Playwright (nhập file kết quả cầu nối).
//   XUAT_THU=<thư mục> node ham/tools/thu-cau-noi-san.js && node ham/tools/thu-cau-noi-plaxis-san.js   (tạo etabs-dam.json, etabs-chuyen-vi.json, plaxis.json)
//   node ham/tools/thu-giao-dien-san.js <thư mục file thử> [thư mục ra]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..');
const vao = process.argv[2], ra = process.argv[3] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'ham-ui-san-'));
fs.mkdirSync(ra, { recursive: true });
// làm Δ khác 0: dịch U1 của điểm đầu +8,35 mm
const cv = JSON.parse(fs.readFileSync(path.join(vao, 'etabs-chuyen-vi.json'), 'utf8'));
cv.ketQua.chuyenVi.forEach((r, i) => { r[2] = i % 2 ? 0.00835 : 0; });
fs.writeFileSync(path.join(ra, 'cv.json'), JSON.stringify(cv));
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const may = http.createServer((req, res) => {
  const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port, b = await chromium.launch(), loi = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    pg.on('pageerror', (e) => loi.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    pg.on('dialog', (d) => { console.log('  [hộp thoại]', d.message().slice(0, 120)); d.accept(); });
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForSelector('#content h1');
    const chup = (t) => pg.screenshot({ path: path.join(ra, 'san-' + t + '.png'), fullPage: true });
    const dien = async (id, v) => { await pg.fill('[data-bind="' + id + '"]', String(v)); };
    const moFile = async (sel, file) => { const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click(sel)]); await fc.setFiles(file); await pg.waitForTimeout(300); };
    await pg.click('[data-action="chon-bien-phap"][data-id="semi-top-down"]'); await pg.waitForSelector('#content h1');
    // --- EA sàn ---
    await pg.click('[data-trang="b-etabs-do-cung"]'); await pg.waitForSelector('[data-bind="bai.ea-san.san.0.N"]');
    await dien('bai.ea-san.san.0.N', 204); await dien('bai.ea-san.san.0.L', 51.5); await dien('bai.ea-san.san.0.gamma', 0.8);
    await dien('bai.ea-san.etabs.group', 'MEP'); await dien('bai.ea-san.etabs.toHop', 'LIVE');
    await moFile('[data-action="ea-mo-file"]', path.join(ra, 'cv.json'));
    const d1 = await pg.inputValue('[data-bind="bai.ea-san.san.0.delta1"]'); assert.ok(Math.abs(parseFloat(d1.replace(',', '.')) - 8.35) < 0.01, 'Δ = ' + d1);
    const kq1 = await pg.textContent('#vung-ket-qua'); assert.match(kq1, /1\s?006\s?5/); await chup('1-ea');
    await dien('bai.ea-san.xe.L', 3.9); await dien('bai.ea-san.xe.B', 3.2); await dien('bai.ea-san.xe.W1', 40); await dien('bai.ea-san.xe.W2', 80);
    assert.match(await pg.textContent('#vung-ket-qua'), /12[,.]50/);
    // --- PLAXIS ---
    await pg.click('[data-trang="b-plaxis"]'); await pg.waitForSelector('[data-bind="bai.plaxis-tuong.H"]');
    await dien('bai.plaxis-tuong.H', 14); await dien('bai.plaxis-tuong.msfYc', 1.4);
    await moFile('[data-action="plx-mo-file"]', path.join(vao, 'plaxis.json'));
    const kq2 = await pg.textContent('#vung-ket-qua'); assert.match(kq2, /58[,.]75/); assert.match(kq2, /ĐẠT/); await chup('2-plaxis');
    // --- TTGH2 ---
    await pg.click('[data-trang="b-ttgh2"]'); await pg.waitForSelector('[data-action="tt-mau-excel"]');
    await dien('bai.ttgh2-dam.etabs.group', 'DAM'); await dien('bai.ttgh2-dam.etabs.tt', 'DEAD'); await dien('bai.ttgh2-dam.etabs.ht', 'LIVE');
    await moFile('[data-action="tt-mo-file"]', path.join(vao, 'etabs-dam.json'));
    const mtt = await pg.inputValue('[data-bind="bai.ttgh2-dam.tiet.3.Mtt"]'); assert.ok(Math.abs(parseFloat(mtt.replace(',', '.')) - 145.4) < 0.01, 'Mtt giữa nhịp = ' + mtt);
    assert.equal(await pg.inputValue('[data-bind="bai.ttgh2-dam.b"]'), '220'); await chup('3a-ttgh2-nhap');
    await pg.click('[data-action="tt-mau-excel"]'); await pg.waitForTimeout(200);
    await pg.selectOption('[data-bind="bai.ttgh2-dam.betong"]', 'B20');
    const kq3 = await pg.textContent('#vung-ket-qua'); assert.match(kq3, /18[,.]71/); assert.match(kq3, /KHÔNG ĐẠT/); await chup('3b-ttgh2-kq');
    // --- tổng hợp + xuất ---
    await pg.click('[data-trang="tong-hop"]'); await pg.waitForSelector('[data-action="xuat-tm"]'); await chup('4-tong-hop');
    const [dl1] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-action="xuat-tm"]')]); await dl1.saveAs(path.join(ra, 'tm.docx'));
    const [dl2] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-action="xuat-excel"]')]); await dl2.saveAs(path.join(ra, 'bt.xlsx'));
    assert.ok(fs.statSync(path.join(ra, 'tm.docx')).size > 10000 && fs.statSync(path.join(ra, 'bt.xlsx')).size > 5000);
    assert.deepStrictEqual(loi, [], 'lỗi console: ' + loi.join(' | '));
    console.log('Giao diện các bài ETABS / PLAXIS / TTGH2: đạt. Ảnh + file trong ' + ra);
  } catch (e) { console.error('LỖI', e.message); console.error(loi.join('\n')); process.exitCode = 1; }
  await b.close(); may.close();
});
