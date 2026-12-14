// Thử hình 3D của CC1 Hầm: bước "Dữ liệu chung" (sơ đồ hố đào), trang "Tổng quan 3D" (bottom-up mẫu + semi MD3-1),
// và mô hình ETABS lấy từ file cầu nối mẫu. Kiểm tra canvas có vẽ (nhiều màu), bấm cấu kiện hiện khung thông tin, không lỗi trang.
//   node ham/tools/thu-giao-dien-3d.js [thư mục ảnh]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..'), ra = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'ham-ui-3d-'));
const MAU = path.join(__dirname, '..', 'tests', 'du-lieu', 'thanh-doc-mau.json');
fs.mkdirSync(ra, { recursive: true });
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const may = http.createServer((req, res) => { const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });

// số màu khác nhau (lượng tử hoá) trên canvas 3D – canvas trống chỉ có 1 màu nền
const demMau = (pg, sel) => pg.$eval(sel + ' canvas', (cv) => {
  const c = document.createElement('canvas'); c.width = 200; c.height = 120;
  const x = c.getContext('2d'); x.drawImage(cv, 0, 0, 200, 120);
  const d = x.getImageData(0, 0, 200, 120).data, m = new Set();
  for (let i = 0; i < d.length; i += 4) m.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
  return m.size;
});

may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port, b = await chromium.launch(), loi = [], hop = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    pg.on('dialog', (d) => { hop.push(d.message()); d.accept(); }); pg.on('pageerror', (e) => loi.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForSelector('#content h1');
    await pg.click('[data-action="chon-bien-phap"][data-id="bottom-up"]'); await pg.waitForSelector('#content h1');

    // 1. Dữ liệu chung: nạp mẫu + mặt bằng → sơ đồ 3D
    await pg.click('[data-trang="b-du-lieu"]'); await pg.click('[data-action="nap-mau-chung"]');
    for (const [k, v] of [['dai', '36'], ['rong', '20'], ['dayTuong', '0.6'], ['luoiKP', '7'], ['caoDoChong', '-1.5; -5']]) await pg.fill(`[data-bind="chung.mb.${k}"]`, v);
    await pg.waitForSelector('[data-h3d="so-do"] canvas'); await pg.waitForTimeout(600);
    assert.ok(await demMau(pg, '[data-h3d="so-do"]') > 12, 'canvas sơ đồ trống');
    const ghi = await pg.textContent('.h3d-ghi'); assert.doesNotMatch(ghi, /Chưa nhập/, 'còn thiếu số liệu: ' + ghi);
    assert.match(await pg.textContent('[data-h3d="so-do"] .h3d-td'), /SƠ ĐỒ MINH HOẠ/);   // chưa có ETABS → ghi rõ là sơ đồ
    await (await pg.$('[data-h3d="so-do"]')).screenshot({ path: path.join(ra, '1-du-lieu-chung-3d.png') });

    // 2. Hệ chống: mở file cầu nối → khung mô hình ETABS 3D trong bước
    await pg.click('[data-trang="b-he-chong"]'); await pg.waitForSelector('[data-action="etd-file"]');
    const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action="etd-file"][data-bai="he-chong-thep"]')]);
    await fc.setFiles(MAU); await pg.waitForSelector('[data-h3d="etabs-bai"] canvas'); await pg.waitForTimeout(600);
    assert.ok(await demMau(pg, '[data-h3d="etabs-bai"]') > 8, 'canvas ETABS trống');
    await (await pg.$('[data-h3d="etabs-bai"]')).screenshot({ path: path.join(ra, '2-he-chong-etabs-3d.png') });

    // 3. Tổng quan 3D: có ETABS (bài hệ chống) → mặc định hình ETABS (nguồn chính); thẻ chỉ số + danh sách; "Xem 3D" chọn thanh thật
    await pg.click('[data-trang="tong-quan"]'); await pg.waitForSelector('[data-h3d="tong-quan"] canvas'); await pg.waitForTimeout(600);
    assert.ok(await demMau(pg, '[data-h3d="tong-quan"]') > 8, 'canvas tổng quan trống');
    assert.match(await pg.textContent('[data-h3d="tong-quan"] .h3d-td'), /Mô hình ETABS/);
    assert.match(await pg.textContent('[data-h3d="tong-quan"] + .h3d-ghi'), /Hình học thật từ ETABS/);
    assert.strictEqual(await pg.$$eval('.kpi', (x) => x.length), 4);
    assert.match(await pg.textContent('.kpi-luoi'), /Mô hình ETABS/);
    await pg.click('[data-action="h3d-xem"][data-nhom="chong"]'); await pg.waitForTimeout(400);
    assert.match(await pg.textContent('[data-h3d="tong-quan"] .h3d-tt'), /hệ số|Hệ chống/i);
    await pg.screenshot({ path: path.join(ra, '3-tong-quan-etabs-bai.png'), fullPage: true });
    // lấy mô hình toàn bộ cho 3D (file cầu nối thanh-doc) → nền là mọi thanh, vỏ của mô hình
    const [fc2] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action="h3d-file-etabs"]')]);
    await fc2.setFiles(MAU); await pg.waitForTimeout(800);
    assert.match(await pg.textContent('#content'), /Mô hình đã lấy: file cầu nối/);
    assert.match(await pg.textContent('[data-h3d="tong-quan"] + .h3d-ghi'), /mô hình ETABS \(file cầu nối\)/);
    await (await pg.$('[data-h3d="tong-quan"]')).screenshot({ path: path.join(ra, '4-tong-quan-etabs.png') });
    // nút góc nhìn; chủ động chọn sơ đồ minh hoạ → tiêu đề ghi rõ, "Xem 3D" chọn khối sơ đồ
    await pg.click('[data-h3d="tong-quan"] [data-h3d-huong="tren"]'); await pg.waitForTimeout(300);
    await pg.selectOption('[data-bind="hien3d.nguon"]', 'so-do-minh-hoa'); await pg.waitForTimeout(500);
    assert.match(await pg.textContent('[data-h3d="tong-quan"] .h3d-td'), /SƠ ĐỒ MINH HOẠ/);
    await pg.click('[data-action="h3d-xem"][data-nhom="chong"]'); await pg.waitForTimeout(400);
    assert.match(await pg.textContent('[data-h3d="tong-quan"] .h3d-tt'), /Shoring|Wale/);
    await pg.click('[data-h3d="tong-quan"] [data-h3d-huong="truoc"]'); await pg.waitForTimeout(300);
    await (await pg.$('[data-h3d="tong-quan"]')).screenshot({ path: path.join(ra, '5-tong-quan-so-do-minh-hoa.png') });

    // 4. Semi top-down MD3-1 (nạp trạng thái mẫu qua localStorage)
    const md = require('./chay-toan-bo-md31.js').trangThaiMd31();
    md.chung.mb = { dai: 51.5, rong: 32, dayTuong: 0.8, luoiKP: 8.4, loaiTuong: 'tuong', caoDoChong: '-0.2; -4.1; -7.6' };
    await pg.evaluate((s) => { localStorage.setItem('ham.du-lieu.v1', JSON.stringify(s)); }, md);
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html#tong-quan`); await pg.reload(); await pg.waitForSelector('[data-h3d="tong-quan"] canvas'); await pg.waitForTimeout(800);
    assert.ok(await demMau(pg, '[data-h3d="tong-quan"]') > 12);
    assert.match(await pg.textContent('#brand-sub'), /Semi/i);
    await pg.screenshot({ path: path.join(ra, '6-tong-quan-semi-md31.png'), fullPage: true });

    assert.deepEqual(loi, [], 'lỗi trang: ' + loi.join(' | '));
    console.log('OK – ảnh tại', ra);
  } catch (e) { console.error('LỖI', e.message, loi, hop); process.exitCode = 1; } finally { await b.close(); may.close(); }
});
