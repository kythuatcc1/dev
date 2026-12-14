// Thử bước "Tường vây" và "Kingpost" (bài gộp lõi module) trên giao diện CC1 Hầm:
//   - Tường vây: đặt sẵn số liệu module Tường vây trên máy (localStorage, mẫu MD3-1) → bấm "Lấy số liệu module… trên máy này"
//     → lõi module nạp động (../tuong-vay/js/…) → bảng kết quả, trạng thái bước.
//   - Kingpost: mở file .kp.json (dự án mẫu ETABS) bằng nút "Mở file dự án".
//   - Trang Tổng hợp có dòng của hai module; không lỗi trang.
//   node ham/tools/thu-giao-dien-module.js [thư mục ảnh]
'use strict';
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const GOC = path.join(__dirname, '..', '..'), ra = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'ham-ui-mod-'));
fs.mkdirSync(ra, { recursive: true });
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const may = http.createServer((req, res) => { const p = path.join(GOC, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': LOAI[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });

// dự án mẫu của hai module (dựng bằng chính lõi module trong Node)
globalThis.MCT = {};
['data/bang-tra', 'data/mau-dia-chat', 'calc/dia-chat'].forEach((f) => require(`../../mong-cau-thap/js/${f}.js`));
['data/he-so-phi-e', 'data/thep', 'mac-dinh'].forEach((f) => require(`../../kingpost/js/${f}.js`));
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap', 'dung-trang-thai', 'tinh-ung-dung'].forEach((f) => require(`../../kingpost/js/calc/${f}.js`));
['data/mau-md3-1', 'mac-dinh'].forEach((f) => require(`../../tuong-vay/js/${f}.js`));
const tv = JSON.parse(JSON.stringify(globalThis.TV.macDinh));
tv.soLieu.rows = globalThis.TV.data.mauMd31.map((r) => ({ z: r[0], Nmin: r[1], Nmax: r[2], Qmin: r[3], Qmax: r[4], Mmin: r[5], Mmax: r[6] }));
tv.soLieu.nguonPlaxis = 'mẫu MD3-1'; tv.duAn.ten = 'MD3-1 HK7';
const kp = globalThis.KP.macDinhUngDung(); globalThis.KP.calc.nhanKetQuaEtabs(kp, require('../../kingpost/tests/mau-ket-qua-etabs.js')); kp.duAn.ten = 'Kingpost mẫu';
const fileKP = path.join(ra, 'mau.kp.json');
fs.writeFileSync(fileKP, JSON.stringify({ module: 'kingpost', phienBan: 1, luuLuc: new Date().toISOString(), state: kp }));

may.listen(0, '127.0.0.1', async () => {
  const cong = may.address().port, b = await chromium.launch(), loi = [], hop = [];
  try {
    const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    pg.on('dialog', (d) => { hop.push(d.message()); d.accept(); }); pg.on('pageerror', (e) => loi.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    await pg.goto(`http://127.0.0.1:${cong}/ham/index.html`);
    await pg.evaluate((s) => { localStorage.clear(); localStorage.setItem('tuong-vay.du-lieu.v1', JSON.stringify(s)); }, tv);
    await pg.reload(); await pg.waitForSelector('#content h1');
    await pg.click('[data-action="chon-bien-phap"][data-id="bottom-up"]'); await pg.waitForSelector('#content h1');

    await pg.click('[data-trang="b-tuong-vay"]'); await pg.waitForSelector('[data-action="tuong-vay-lay-may"]');
    assert.match(await pg.textContent('#content'), /chưa lấy kết quả module Tường vây/);
    await pg.click('[data-action="tuong-vay-lay-may"]');
    await pg.waitForFunction(() => /Tổng hợp kiểm tra/.test(document.querySelector('#content').textContent), null, { timeout: 20000 });
    const t = await pg.textContent('#content');
    assert.match(t, /Thép chịu uốn mặt ngoài/); assert.match(t, /Nứt ngắn hạn mặt ngoài/); assert.match(t, /MD3-1 HK7/);
    assert.ok(await pg.evaluate(() => !!(globalThis.TV && TV.calc && TV.calc.tinhTatCa)), 'lõi Tường vây chưa nạp');
    await pg.screenshot({ path: path.join(ra, '1-buoc-tuong-vay.png'), fullPage: true });
    console.log('✔ Tường vây: lấy số liệu module trên máy, lõi nạp động, bảng kết quả');

    await pg.click('[data-trang="b-kingpost"]'); await pg.waitForSelector('[data-action="kingpost-mo-file"]');
    const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action="kingpost-mo-file"]')]);
    await fc.setFiles(fileKP);
    await pg.waitForFunction(() => /bất lợi nhất/.test(document.querySelector('#content').textContent), null, { timeout: 20000 });
    const t2 = await pg.textContent('#content');
    assert.match(t2, /Ổn định tổng thể/); assert.match(t2, /mau\.kp\.json/);
    await pg.screenshot({ path: path.join(ra, '2-buoc-kingpost.png'), fullPage: true });
    console.log('✔ Kingpost: mở file .kp.json, bảng đoạn bất lợi');

    await pg.click('[data-trang="tong-hop"]'); await pg.waitForTimeout(300);
    const t3 = await pg.textContent('#content');
    assert.match(t3, /Tường vây/); assert.match(t3, /Kingpost/);
    await pg.screenshot({ path: path.join(ra, '3-tong-hop.png'), fullPage: true });
    console.log('✔ Tổng hợp có Tường vây, Kingpost');
    assert.deepStrictEqual(loi, []); assert.deepStrictEqual(hop, []);
    console.log('OK – ảnh tại ' + ra);
  } catch (e) { console.error(e); console.error('lỗi trang:', loi, 'hộp thoại:', hop); process.exitCode = 1; } finally { await b.close(); may.close(); }
});
