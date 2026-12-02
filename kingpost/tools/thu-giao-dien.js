// Thử giao diện kingpost bằng Playwright (Chromium có sẵn): node kingpost/tools/thu-giao-dien.js [file-ket-qua.json] [thư-mục-ảnh]
// Mở kingpost/index.html qua máy chủ tĩnh tại gốc kho (trang dùng ../nen-tang, ../mong-cau-thap), nhập file kết quả cầu nối,
// đi qua mọi trang, đổi cao độ mặt đất, xuất thuyết minh. Báo lỗi nếu trang có lỗi JavaScript. Mặc định dùng số liệu mẫu nhỏ.
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const GOC = path.join(__dirname, '..', '..');
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const fileKq = process.argv[2] || (() => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kp-ui-')), 'ket-qua-mau.json');
  fs.writeFileSync(f, JSON.stringify({ ok: true, ketQua: require('../tests/mau-ket-qua-etabs.js') }));
  return f;
})();
const thuMucAnh = process.argv[3];

const may = http.createServer((req, res) => {
  const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port;
  const b = await chromium.launch();
  const loi = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
    pg.on('pageerror', (e) => loi.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    pg.on('dialog', (d) => d.accept());
    await pg.goto(`http://127.0.0.1:${cong}/kingpost/index.html#etabs`);
    await pg.evaluate(() => localStorage.clear());
    await pg.reload();
    await pg.waitForSelector('#content h1');
    const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action="nhap-file-etabs"]')]);
    await fc.setFiles(fileKq);
    await pg.waitForFunction(() => /Đã lấy/.test(document.querySelector('#status').textContent));
    for (const id of ['noi-dung', 'etabs', 'tiet-dien', 'giai-doan', 'dia-chat', 'ket-qua', 'chi-tiet', 'du-an']) {
      await pg.click(`[data-trang="${id}"]`);
      await pg.waitForTimeout(150);
      const h1 = await pg.textContent('#content h1');
      assert.ok(h1 && h1.length > 3, 'trang ' + id);
      assert.ok(!(await pg.$('#content .alert-fail')), 'trang ' + id + ' có báo lỗi: ' + (await pg.textContent('#content')).slice(0, 300));
      if (thuMucAnh) await pg.screenshot({ path: path.join(thuMucAnh, 'ui-' + id + '.png'), fullPage: true });
    }
    // thêm một hình minh hoạ vào mục 3.2 rồi xuất Word có hình
    await pg.click('[data-trang="noi-dung"]');
    const png = path.join(os.tmpdir(), 'kp-hinh-thu.png');
    fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    const [fh] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action="hinh-file"]')]);
    await fh.setFiles(png);
    await pg.waitForSelector('#vung-nhap img');
    assert.strictEqual(await pg.evaluate(() => KP.app.state.thuyetMinh.hinh.length), 1);
    const truoc = await pg.evaluate(() => KP.app.kq.r.hinhHoc.truongHopDao.map((d) => d.k).join());
    await pg.click('[data-trang="dia-chat"]');
    await pg.fill('[data-bind="diaChat.cotMatDat"]', '1,5');
    await pg.dispatchEvent('[data-bind="diaChat.cotMatDat"]', 'input');
    const sau = await pg.evaluate(() => KP.app.kq.r.hinhHoc.truongHopDao.map((d) => d.k).join());
    assert.notStrictEqual(sau, truoc, 'đổi cao độ mặt đất phải đổi k');
    const soKhongDat = await pg.evaluate(() => KP.app.kq.r.soKhongDat);
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('header [data-action="xuat-tm"]')]);
    const ra = path.join(os.tmpdir(), dl.suggestedFilename());
    await dl.saveAs(ra);
    assert.ok(fs.statSync(ra).size > 10000, 'file thuyết minh');
    // thêm một cốt sàn (giai đoạn) rồi xoá lại: số giai đoạn đổi theo, không có lỗi
    await pg.click('[data-trang="giai-doan"]');
    const g0 = await pg.evaluate(() => KP.app.kq.r.hinhHoc.giaiDoan.length);
    await pg.click('[data-action="them-dong"][data-ds="hinhHoc.tang"]');
    const g1 = await pg.evaluate(() => KP.app.kq.r.hinhHoc.giaiDoan.length);
    assert.strictEqual(g1, g0 + 1, 'thêm cốt sàn phải thêm một giai đoạn');
    await pg.click('[data-action="xoa-dong"][data-ds="hinhHoc.tang"][data-i="' + (g0 - 1) + '"]');
    assert.strictEqual(await pg.evaluate(() => KP.app.kq.r.hinhHoc.giaiDoan.length), g0, 'xoá cốt sàn phải bớt một giai đoạn');
    await pg.click('[data-trang="ket-qua"]');
    const [dx] = await Promise.all([pg.waitForEvent('download', { timeout: 120000 }), pg.click('[data-action="xuat-excel"]')]);
    const rx = path.join(os.tmpdir(), dx.suggestedFilename());
    await dx.saveAs(rx);
    assert.ok(fs.statSync(rx).size > 20000 && /\.xlsx$/.test(rx), 'file Excel');
    assert.deepStrictEqual(loi, [], 'lỗi JavaScript trên trang');
    console.log('✔ giao diện: nhập kết quả ETABS, 7 trang không lỗi, đổi cao độ mặt đất đổi k, xuất ' + dl.suggestedFilename() +
      ' (' + soKhongDat + ' đoạn không đạt)');
  } catch (e) {
    console.error('✕ ' + e.message + (loi.length ? '\nLỗi trang: ' + loi.join('\n') : ''));
    process.exitCode = 1;
  } finally {
    await b.close();
    may.close();
  }
});
