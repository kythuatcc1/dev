// Thử vỏ chương trình chung bằng Electron thật + ETABS GIẢ LẬP (không cần Windows / ETABS), cần .NET SDK 8 và xvfb:
//   cd nen-tang/desktop && npm run thu-vo     [thư-mục-ảnh]
// Màn hình chọn module → Kingpost → Kiểm tra kết nối → bấm "Lấy số liệu & nội lực" (mọi tổ hợp, tự chạy phân tích)
// → kiểm tra số liệu đã vào và đã tính; sai group → báo các group đang có; về màn hình chọn module → mở Móng cẩu tháp.
// Cầu nối dùng đúng bản sẽ đóng gói (mong-cau-thap/desktop/etabs/cau-noi-etabs).
'use strict';
const { execFileSync } = require('child_process');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron } = require('playwright');

const GOC = path.join(__dirname, '..', '..');
const thuMucAnh = process.argv[2];
const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'thu-vo-'));
const thuMucGiaLap = path.join(tam, 'ETABS 23 giả lập');
execFileSync('dotnet', ['build', path.join(GOC, 'mong-cau-thap/desktop/etabs/gia-lap/ETABSv1.csproj'), '-c', 'Release', '-o', thuMucGiaLap, '--nologo', '-v', 'q'],
  { stdio: 'inherit', env: Object.assign({}, process.env, { DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' }) });
const { viet } = require(path.join(GOC, 'kingpost/tools/gia-lap-kingpost.js'));
const fileMoHinh = path.join(tam, 'mo-hinh-kingpost.txt');
viet(fileMoHinh, { chuaPhanTich: true });

const ok = (t) => console.log('✔ ' + t);
const anh = async (pg, ten) => { if (thuMucAnh) await pg.screenshot({ path: path.join(thuMucAnh, ten + '.png'), fullPage: true }); };

(async () => {
  const ung = await electron.launch({
    executablePath: require('electron'),
    args: [__dirname, '--no-sandbox'],
    env: Object.assign({}, process.env, { MCT_ETABS_GIA_LAP: thuMucGiaLap, MCT_GIA_LAP_KINGPOST: fileMoHinh, CC1_KHONG_GIAY_PHEP: '1', CC1_THU_GOI: process.env.CC1_THU_GOI || '', CC1_THU_KHOA: process.env.CC1_THU_KHOA || '',
      ELECTRON_DISABLE_SECURITY_WARNINGS: '1' })
  });
  const loi = [];
  try {
    const pg = await ung.firstWindow();
    pg.on('pageerror', (e) => loi.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
    await pg.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
    await pg.waitForSelector('.mod');
    const ten = await pg.$$eval('.mod .ten', (ds) => ds.map((d) => d.textContent));
    assert.deepStrictEqual(ten, ['Móng cẩu tháp', 'Kingpost', 'Tường vây', 'CC1 Hầm', 'Ổn định đáy hố đào']);
    await anh(pg, 'vo-trang-chu');
    ok('màn hình chọn module: ' + ten.join(', '));

    // Kingpost
    await pg.click('.mod[data-id="kingpost"]');
    await pg.waitForSelector('#content h1');
    await pg.evaluate(() => localStorage.clear());
    await pg.reload();
    await pg.waitForSelector('#content h1');
    await pg.click('[data-trang="etabs"]');
    assert.match(await pg.textContent('#content h1'), /Kết nối ETABS/);
    assert.ok(await pg.$('[data-action="etabs-lay-tu-dong"]'), 'có nút lấy tự động trong chương trình');
    assert.strictEqual(await pg.title(), 'Kingpost');

    await pg.click('[data-action="etabs-kiem-tra"]');
    await pg.waitForSelector('#vung-ket-qua .ket-luan-lon', { timeout: 120000 });
    const kn = await pg.textContent('#vung-ket-qua .ket-luan-lon');
    assert.match(kn, /Đã kết nối được ETABS/, kn);
    ok('Kiểm tra kết nối: ' + kn.trim());

    // Sai group → báo các group đang có, ô group thành danh sách chọn
    await pg.fill('[data-bind="etabs.group"]', 'KP');
    await pg.dispatchEvent('[data-bind="etabs.group"]', 'input');
    await pg.click('[data-action="etabs-lay-tu-dong"]');
    await pg.waitForFunction(() => /Chưa lấy được/.test((document.querySelector('#vung-ket-qua') || {}).textContent || ''), null, { timeout: 120000 });
    assert.match(await pg.textContent('#vung-ket-qua'), /Cac group dang co: .*KINGPOST/);
    const dsGroup = await pg.$$eval('select[data-bind="etabs.group"] option', (o) => o.map((x) => x.value));
    assert.ok(dsGroup.includes('KINGPOST') && dsGroup.includes('KHAC'), dsGroup.join());
    ok('sai group: báo lỗi + danh sách group trong mô hình (' + dsGroup.join(', ') + ')');

    // Chọn đúng group → một nút lấy tất cả (mô hình chưa phân tích → tự chạy)
    await pg.selectOption('select[data-bind="etabs.group"]', 'KINGPOST');
    await pg.click('[data-action="etabs-lay-tu-dong"]');
    await pg.waitForFunction(() => /Đã lấy \d+ dòng nội lực/.test(document.querySelector('#status').textContent), null, { timeout: 180000 });
    const tt = await pg.evaluate(() => ({ dong: KP.app.state.etabs.ketQua.noiLuc.length, toHop: KP.app.state.etabs.ketQua.toHop, tang: KP.app.state.hinhHoc.tang.length,
      r: !!(KP.app.kq && KP.app.kq.r), soKiemTra: KP.app.kq && KP.app.kq.r ? KP.app.kq.r.tongHop.length : 0, buoc: document.querySelector('#vung-ket-qua').textContent }));
    assert.strictEqual(tt.dong, 576);
    assert.deepStrictEqual(tt.toHop, ['Comb1', 'Comb2']);
    assert.ok(tt.r && tt.soKiemTra > 0, 'đã tính kiểm tra');
    assert.match(tt.buoc, /Da chay phan tich/);
    await anh(pg, 'vo-kingpost-etabs');
    ok('Lấy số liệu & nội lực: ' + tt.dong + ' dòng (' + tt.toHop.join(', ') + '), tự chạy phân tích, ' + tt.tang + ' cốt sàn, ' + tt.soKiemTra + ' đoạn đã kiểm tra');

    await pg.click('[data-trang="ket-qua"]');
    await pg.waitForSelector('.the-so');
    await anh(pg, 'vo-kingpost-ket-qua');

    // Về màn hình chọn module → Móng cẩu tháp
    await pg.evaluate(() => window.mctDesktop.trangChu());
    await pg.waitForSelector('.mod[data-id="mong-cau-thap"]');
    await pg.click('.mod[data-id="mong-cau-thap"]');
    await pg.waitForSelector('#content h1, main h1', { timeout: 30000 });
    await pg.waitForTimeout(500);
    const h1 = await pg.textContent('h1');
    assert.ok(h1 && h1.length > 3);
    await anh(pg, 'vo-mong-cau-thap');
    ok('về màn hình chọn module, mở Móng cẩu tháp: "' + h1.trim() + '"');
    assert.deepStrictEqual(loi, [], 'lỗi JavaScript trên trang');
  } catch (e) {
    console.error('✕ ' + e.message + (loi.length ? '\nLỗi trang: ' + loi.join('\n') : ''));
    process.exitCode = 1;
  } finally {
    await ung.close();
    fs.rmSync(tam, { recursive: true, force: true });
  }
})();
