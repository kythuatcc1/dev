// Thử vỏ chương trình chung với hai module CC1 Hầm và Ổn định đáy (Electron thật, không cần ETABS):
//   cd nen-tang/desktop && xvfb-run -a node thu-vo-ham.js [thư-mục-ảnh]
// Chạy hai lượt: (1) đọc file thường; (2) đọc qua goi.bin mã hoá (giao thức cc1app://, như bản phát hành) – gói dựng
// bằng ma-hoa.js từ đúng danh sách thư mục của dong-goi.js với khoá thử ngẫu nhiên.
// Kiểm tra: màn hình chọn có đủ 5 module → mở CC1 Hầm (có bước, trang Tổng quan 3D vẽ được canvas) → về màn hình chọn
// → mở Ổn định đáy (tính được) → không có lỗi trang.
'use strict';
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron } = require('playwright');
const { dongGoi } = require('./ma-hoa.js');

const GOC = path.join(__dirname, '..', '..');
const thuMucAnh = process.argv[2];
const ok = (t) => console.log('✔ ' + t);

// cùng danh sách với dong-goi.js (CHEP)
const CHEP = {
  'nen-tang': ['css', 'js', 'vendor'], 'kingpost': ['index.html', 'js'], 'tuong-vay': ['index.html', 'js'],
  'mong-cau-thap': ['index.html', 'css', 'js', 'vendor'], 'ham': ['index.html', 'js'], 'on-dinh-day': ['index.html', 'js']
};
const vb = fs.readFileSync(path.join(__dirname, 'dong-goi.js'), 'utf8');
Object.keys(CHEP).forEach(function (k) { assert.ok(vb.includes("'" + k + "'"), 'dong-goi.js thiếu ' + k); });

function taoGoi() {
  const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'thu-goi-'));
  const ma = path.join(tam, 'ma');
  Object.keys(CHEP).forEach(function (th) {
    CHEP[th].forEach(function (f) { fs.cpSync(path.join(GOC, th, f), path.join(ma, th, f), { recursive: true }); });
  });
  const khoa = crypto.randomBytes(32).toString('base64');
  const n = dongGoi(ma, path.join(tam, 'goi.bin'), khoa);
  return { file: path.join(tam, 'goi.bin'), khoa: khoa, n: n };
}

async function luot(ten, envThem) {
  const ung = await electron.launch({
    executablePath: require('electron'), args: [__dirname, '--no-sandbox'],
    env: Object.assign({}, process.env, { CC1_KHONG_GIAY_PHEP: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' }, envThem)
  });
  const loi = [];
  try {
    const pg = await ung.firstWindow();
    pg.on('pageerror', (e) => loi.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    await pg.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
    await pg.waitForSelector('.mod');
    const ds = await pg.$$eval('.mod', (a) => a.map((b) => b.getAttribute('data-id') + (b.disabled ? ':tat' : '')));
    ['mong-cau-thap', 'kingpost', 'tuong-vay', 'ham', 'on-dinh-day'].forEach((id) => assert.ok(ds.includes(id), ten + ': thiếu module ' + id + ' / ' + ds));
    ok(ten + ': màn hình chọn có ' + ds.join(', '));
    if (thuMucAnh) await pg.screenshot({ path: path.join(thuMucAnh, 'vo-' + ten + '-trang-chu.png') });

    await pg.click('.mod[data-id="ham"]');
    await pg.waitForFunction(() => globalThis.HAM && document.querySelector('#content h1'), null, { timeout: 30000 });
    const chon = await pg.$('[data-action="chon-bien-phap"][data-id="bottom-up"]');
    if (chon) { await chon.click(); await pg.waitForSelector('[data-trang="tong-quan"]'); }
    ok(ten + ': mở CC1 Hầm (' + (await pg.evaluate(() => location.protocol)) + ')');
    await pg.click('[data-trang="tong-quan"]');
    await pg.waitForSelector('div[data-h3d="tong-quan"] canvas', { timeout: 30000 });
    await pg.waitForTimeout(800);
    const mau = await pg.evaluate(() => {
      const c = document.querySelector('div[data-h3d="tong-quan"] canvas');
      const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
      const x = t.getContext('2d'); x.drawImage(c, 0, 0);
      const d = x.getImageData(0, 0, t.width, t.height).data; const s = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4);
      return s.size;
    });
    assert.ok(mau > 4, ten + ': 3D tổng quan không vẽ (' + mau + ' màu)');
    ok(ten + ': Tổng quan 3D vẽ được (' + mau + ' nhóm màu)');
    if (thuMucAnh) await pg.screenshot({ path: path.join(thuMucAnh, 'vo-' + ten + '-ham.png') });
    // bài gộp Tường vây / Kingpost: lõi module nạp động từ ../tuong-vay/js, ../kingpost/js, ../mong-cau-thap/js (phải có trong gói)
    const nap = await pg.evaluate(() => Promise.all([HAM.moduleNgoai.napLoi('tv'), HAM.moduleNgoai.napLoi('kp')]).then(() => 'ok', (e) => e.message));
    assert.strictEqual(nap, 'ok', ten + ': nạp lõi module – ' + nap);
    ok(ten + ': nạp được lõi tính Tường vây, Kingpost trong CC1 Hầm');

    // bước ngoài "Tường vây": nút "Mở module riêng" phải mở module trong cùng cửa sổ (không ra trình duyệt ngoài)
    await pg.evaluate(() => { const a = document.querySelector('[data-trang="b-tuong-vay"]'); if (a) a.click(); });
    const nutMo = await pg.$('[data-action="mo-module-rieng"][data-id="tuong-vay"]');
    if (nutMo) {
      await nutMo.click();
      await pg.waitForFunction(() => globalThis.TV && document.querySelector('#content h1'), null, { timeout: 30000 });
      ok(ten + ': nút "Mở module riêng" mở Tường vây trong cửa sổ (' + (await pg.evaluate(() => location.href.replace(/^.*?\/\/[^/]*\//, ''))) + ')');
    } else console.log('  (bước Tường vây không có nút mở module riêng – bỏ qua)');
    await pg.evaluate(() => { globalThis.mctDesktop.trangChu(); }).catch(() => {});
    await pg.waitForSelector('.mod[data-id="on-dinh-day"]', { timeout: 30000 });
    await pg.click('.mod[data-id="on-dinh-day"]');
    await pg.waitForFunction(() => globalThis.OD && document.querySelector('#content h1'), null, { timeout: 30000 });
    ok(ten + ': mở Ổn định đáy');
    if (thuMucAnh) await pg.screenshot({ path: path.join(thuMucAnh, 'vo-' + ten + '-od.png') });
    const loiThat = loi.filter((m) => !/favicon|ERR_FILE_NOT_FOUND.*ico/i.test(m));
    assert.deepStrictEqual(loiThat, [], ten + ': lỗi trang');
    ok(ten + ': không có lỗi trang');
  } finally { await ung.close(); }
}

(async () => {
  await luot('file', {});
  const g = taoGoi();
  ok('goi.bin thử: ' + g.n + ' file mã hoá');
  await luot('goi', { CC1_THU_GOI: g.file, CC1_THU_KHOA: g.khoa });
  console.log('OK');
})().catch((e) => { console.error(e); process.exit(1); });
