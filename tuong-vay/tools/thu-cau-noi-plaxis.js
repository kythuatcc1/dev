// Thử cầu nối PLAXIS (plaxis_doc.py + goi-plaxis.js) với plxscripting GIẢ LẬP (không cần PLAXIS):
//   node tuong-vay/tools/thu-cau-noi-plaxis.js
'use strict';
const assert = require('assert');
const path = require('path');
const { goiPlaxis } = require(path.join(__dirname, '..', '..', 'nen-tang', 'desktop', 'goi-plaxis.js'));
require(path.join(__dirname, '..', 'js', 'calc', 'nhap-so-lieu.js'));
const TV = globalThis.TV;
const GIA_LAP = path.join(__dirname, '..', 'desktop', 'plaxis', 'gia-lap');
const thu = (yc, env) => goiPlaxis(Object.assign({ cong: 10001 }, yc), { bienMoiTruong: Object.assign({ PYTHONPATH: GIA_LAP }, env || {}) });
const ok = (t) => console.log('✔ ' + t);

(async () => {
  let r = await thu({});
  assert.strictEqual(r.ok, true, r.loi);
  assert.deepStrictEqual(r.giaiDoan.map((g) => g.ma), ['Phase_1', 'Phase_2', 'Phase_3']);
  assert.strictEqual(r.giaiDoan[1].ten, 'Dao 1'); assert.strictEqual(r.tam[0].ten, 'Plate_1');
  ok('đọc danh sách giai đoạn và tấm');

  r = await thu({ giaiDoan: ['Phase_2', 'Phase_3'] });
  assert.strictEqual(r.ok, true, r.loi);
  assert.strictEqual(r.luc.length, 2);
  const bao = TV.calc.baoPlaxis(r, ['Phase_2', 'Phase_3']);
  assert.deepStrictEqual(bao.map((x) => x.z), [0, -2, -4, -6]);
  assert.strictEqual(bao[1].Mmax, 290); assert.strictEqual(bao[1].Mmin, 155); assert.strictEqual(bao[3].Mmin, -155);   // có bao M2Dmin/M2Dmax của PLAXIS
  assert.strictEqual(bao[1].Qmin, -30); assert.strictEqual(bao[1].Qmax, 40); assert.strictEqual(bao[3].Nmin, -20);
  ok('lấy N, Q, M của 2 giai đoạn → bao min / max theo nút');

  r = await thu({ giaiDoan: ['@hien-tai'] });
  assert.strictEqual(r.ok, true, r.loi);
  assert.strictEqual(r.hienTai, 'Phase_2'); assert.strictEqual(r.luc.length, 1); assert.strictEqual(r.luc[0].gd, 1);
  assert.deepStrictEqual(r.luc[0].Mmx.slice(0, 2), [70, 290]); assert.deepStrictEqual(r.luc[0].Mmn.slice(0, 2), [5, 225]);
  const be = TV.calc.baoPlaxis(r, [r.hienTai]);
  assert.strictEqual(be[1].Mmax, 290); assert.strictEqual(be[1].Mmin, 225);
  ok('lấy bao của giai đoạn đang chọn trong Output (M2Dmin / M2Dmax của PLAXIS)');
  r = await thu({ giaiDoan: ['@hien-tai'] }, { CC1_PLAXIS_GIA_LAP: 'khong-hien-tai' });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.buocLoi, 'phase-hien-tai');

  r = await thu({ cong: 12345 });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goiY, 'khong-ket-noi');
  r = await thu({}, { CC1_PLAXIS_GIA_LAP: 'sai-mat-khau' });
  assert.strictEqual(r.ok, false); assert.ok(/Mat khau/i.test(r.loi), r.loi);
  r = await thu({}, { CC1_PLAXIS_GIA_LAP: 'khong-phase' });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goiY, 'chua-mo-output');
  r = await thu({ giaiDoan: ['Phase_2'] }, { CC1_PLAXIS_GIA_LAP: 'thieu-n' });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goiY, 'phien-ban');
  r = await thu({ giaiDoan: ['Phase_99'] });
  assert.strictEqual(r.ok, false); assert.ok(/Phase_99/.test(r.loi));
  ok('lỗi: sai cổng, sai mật khẩu, chưa có giai đoạn, thiếu loại kết quả, giai đoạn không có – báo rõ kèm gợi ý');

  r = await goiPlaxis({ cong: 10001 }, { bienMoiTruong: { PYTHONPATH: '/khong-co-gi' } });   // Python thật nhưng không có plxscripting
  assert.strictEqual(r.ok, false); assert.strictEqual(r.goiY, 'thieu-plxscripting');
  ok('Python chưa có plxscripting: gợi ý cài');
  console.log('Cầu nối PLAXIS: đạt.');
})().catch((e) => { console.error(e); process.exit(1); });
