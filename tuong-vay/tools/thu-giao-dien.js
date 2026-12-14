// Thử giao diện module Tường vây bằng Playwright (Chromium): nạp số liệu mẫu, đi qua các trang, xuất Word / Excel, chụp ảnh.
//   node tuong-vay/tools/thu-giao-dien.js [thư-mục-ảnh]
'use strict';
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');
const ra = path.resolve(process.argv[2] || path.join(require('os').tmpdir(), 'anh-tuong-vay'));
fs.mkdirSync(ra, { recursive: true });
const url = 'file://' + path.join(__dirname, '..', 'index.html');

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const pg = await ctx.newPage();
  const loi = [];
  pg.on('pageerror', (e) => loi.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') loi.push('console: ' + m.text()); });
  await pg.goto(url);
  await pg.waitForSelector('#vung-nhap');
  const chup = (ten) => pg.screenshot({ path: path.join(ra, ten + '.png'), fullPage: true });

  await pg.click('[data-action="plaxis-mau"]');
  await pg.waitForFunction(() => document.querySelector('#vung-ket-qua').textContent.includes('80 nút'));
  await chup('1-plaxis');
  for (const t of ['vat-lieu', 'thep', 'etabs', 'ket-qua', 'chi-tiet', 'doi-chieu']) {
    await pg.click(`[data-trang="${t}"]`);
    await pg.waitForTimeout(150);
    await chup('2-' + t);
  }
  await pg.click('[data-trang="ket-qua"]');
  const text = await pg.textContent('#vung-ket-qua');
  assert.ok(/KHÔNG ĐẠT|không đạt/i.test(text), 'dữ liệu mẫu có cao độ không đạt');
  const soHinh = await pg.locator('#vung-ket-qua svg').count();
  assert.strictEqual(soHinh, 5, 'đủ 5 biểu đồ (M, Q, N, nứt ngắn hạn, nứt dài hạn)');
  const soHang = await pg.locator('#vung-ket-qua table tbody tr').count();
  assert.ok(soHang >= 80, 'bảng đủ 80 nút: ' + soHang);
  // hình 3D: canvas có vẽ, đổi chế độ tô màu theo vết nứt
  await pg.waitForSelector('[data-h3d="tv"] canvas'); await pg.waitForTimeout(500);
  const demMau = () => pg.$eval('[data-h3d="tv"] canvas', (cv) => { const c = document.createElement('canvas'); c.width = 160; c.height = 100; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data, m = new Set(); for (let i = 0; i < d.length; i += 4) m.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return m.size; });
  assert.ok(await demMau() > 8, 'hình 3D tường vây trống');
  await (await pg.$('[data-h3d="tv"]')).screenshot({ path: path.join(ra, '3d-max.png') });
  await pg.selectOption('[data-bind="hien3d.cheDo"]', 'nut'); await pg.waitForTimeout(400);
  await (await pg.$('[data-h3d="tv"]')).screenshot({ path: path.join(ra, '3d-nut.png') });
  await pg.selectOption('[data-bind="hien3d.cheDo"]', 'max');

  // chuyển chế độ Excel, xem số liệu đổi
  await pg.click('[data-trang="vat-lieu"]');
  await pg.selectOption('#in-cheDo', 'excel');
  await pg.waitForTimeout(150);
  await pg.click('[data-trang="thep"]');
  const kqThep = await pg.textContent('#vung-ket-qua');
  assert.ok(/2177,3/.test(kqThep), 'chế độ Excel: M_Rd 2177,3 như Excel');
  await pg.click('[data-trang="vat-lieu"]');
  await pg.selectOption('#in-cheDo', 'tcvn');

  // Cách 2: script PLAXIS → file JSON → mở trong phần mềm → chọn giai đoạn → lấy bao
  const jsonPl = process.env.PLAXIS_JSON_THU;
  if (jsonPl) {
    await pg.click('[data-trang="plaxis"]');
    const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action="plaxis-mo-json"]')]);
    await fc.setFiles(jsonPl);
    await pg.waitForSelector('[data-action="plaxis-lay"]');
    await pg.click('[data-action="plaxis-lay"]');
    await pg.waitForFunction(() => document.querySelector('#vung-ket-qua').textContent.includes('4 nút'));
    await pg.click('[data-action="plaxis-mau"]');
    await pg.waitForFunction(() => document.querySelector('#vung-ket-qua').textContent.includes('80 nút'));
  }

  // xuất Word và Excel
  const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 60000 }), pg.click('[data-action="xuat-tm"]')]);
  const docx = path.join(ra, 'thuyet-minh.docx'); await dl.saveAs(docx);
  assert.ok(fs.statSync(docx).size > 20000, 'docx quá nhỏ');
  await pg.click('[data-trang="du-an"]');
  const [dx] = await Promise.all([pg.waitForEvent('download', { timeout: 60000 }), pg.click('[data-action="xuat-excel"]')]);
  const xlsx = path.join(ra, 'ket-qua.xlsx'); await dx.saveAs(xlsx);
  assert.ok(fs.statSync(xlsx).size > 5000, 'xlsx quá nhỏ');

  // nhập bảng Plaxis dán + nhập bảng ETABS dán
  await pg.click('[data-trang="plaxis"]');
  await pg.fill('#in-plaxis\\.bangDan', 'Y\tN\tQ\tM\n-1\t-5\t10\t100\n-2\t-6\t11\t150\n-3\t-7\t12\t80');
  await pg.click('[data-action="plaxis-ap-dung-bang"]');
  await pg.waitForFunction(() => document.querySelector('#vung-ket-qua').textContent.includes('3 nút'));
  await pg.click('[data-trang="etabs"]');
  await pg.fill('#in-etabs\\.tangDan', 'T1, 0\nB1, -3.5\nBase, -7');
  await pg.fill('#in-etabs\\.bangDan', 'Story\tPier\tOutput Case\tCase Type\tLocation\tP\tV2\tV3\tT\tM2\tM3\nT1\tW1\tC1\tCombination\tTop\t-2000\t1\t1\t0\t1\t1\nT1\tW1\tC1\tCombination\tBottom\t-2100\t1\t1\t0\t1\t1\nB1\tW1\tC1\tCombination\tBottom\t-2400\t1\t1\t0\t1\t1');
  await pg.click('[data-action="etabs-ap-dung-bang"]');
  await pg.waitForFunction(() => document.querySelector('#vung-ket-qua').textContent.includes('Lực dọc tường theo cao độ'));
  await chup('3-etabs-dan');
  assert.deepStrictEqual(loi, [], 'không có lỗi console: ' + loi.join('\n'));
  await br.close();
  console.log('Giao diện Tường vây: đạt. Ảnh + file xuất ở ' + ra);
})().catch((e) => { console.error(e); process.exit(1); });
