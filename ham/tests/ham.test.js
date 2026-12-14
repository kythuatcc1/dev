// CC1 Hầm: luồng bước, thuyết minh Word và Excel chung.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
globalThis.window = globalThis;
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
for (const f of ['mac-dinh', 'calc/thuy-luc', 'calc/tinh-ung-dung', 'hinh', 'giao-dien', 'bao-cao/thuyet-minh', 'xuat/excel']) {
  try { require('../../on-dinh-day/js/' + f + '.js'); } catch (e) { if (f !== 'giao-dien') throw e; }
}
globalThis.CC1.etabs = { coChuongTrinh: () => false };
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
// lõi tính module Tường vây, Kingpost (bài gộp "tuong-vay", "kingpost"; trình duyệt nạp khi cần qua HAM.moduleNgoai.napLoi)
globalThis.MCT = globalThis.MCT || {};
['data/bang-tra', 'data/mau-dia-chat', 'calc/dia-chat'].forEach((f) => require(`../../mong-cau-thap/js/${f}.js`));
require('../../kingpost/js/mac-dinh.js');
['vat-lieu', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap', 'dung-trang-thai', 'tinh-ung-dung'].forEach((f) => require(`../../kingpost/js/calc/${f}.js`));
['data/vat-lieu', 'data/mau-md3-1', 'mac-dinh', 'calc/vat-lieu', 'calc/thep', 'calc/nut', 'calc/tinh-tat-ca'].forEach((f) => require(`../../tuong-vay/js/${f}.js`));
for (const f of ['data/bctt-md31', 'bien-phap', 'bai/on-dinh-day', 'calc/vat-lieu', 'calc/san-chong', 'calc/ttgh2', 'calc/ttgh1', 'calc/lien-ket', 'calc/nhap-mo-hinh', 'cau-noi', 'bai/ea-san', 'bai/plaxis-tuong', 'bai/to-hop-tai', 'bai/ttgh2-dam', 'bai/ttgh1-dam', 'bai/xuyen-thung', 'bai/pmh-san', 'bai/lien-ket-kingpost', 'calc/bo-sung', 'bai/coc-kingpost', 'bai/gia-cuong-dam', 'bai/chuyen-vi-tuong', 'bai/lien-ket-bctt', 'bai/module-ngoai', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up', 'mac-dinh', 'tinh', 'xuat/thuyet-minh', 'xuat/bai-ttgh', 'xuat/bai-ttgh1', 'xuat/bai-lien-ket', 'xuat/bai-bo-sung', 'xuat/bai-kt-ck', 'xuat/bai-bottom-up', 'xuat/excel']) require('../js/' + f + '.js');
const HAM = globalThis.HAM;

function trangThai() { const s = HAM.macDinhUngDung(); s.bienPhap = 'bottom-up'; s.chung = HAM.chungMau(); return s; }
// Bổ sung số liệu để các bài bottom-up có sẵn trong phần mềm đều đạt (PLAXIS có kết quả, ụ bê tông bố trí 9 thanh).
function duSoLieuBU(s) {
  const p = s.bai['plaxis-tuong']; p.H = 14; p.msfYc = 1.4;
  p.rows = HAM.calc.nhapMoHinh.plaxisTuSan({ giaiDoan: [], phase: [{ ma: 'P1', ux: [{ uxMax: -0.0300 }], msf: 1.8, neo: [{ ten: 'T1', F: 150 }] }] }).phase;
  s.bai['lien-ket-chong'].u[0].n = 9;
  // bài gộp module: dự án Tường vây mẫu MD3-1 (giới hạn nứt 0,4 / 0,3 mm để đạt) và Kingpost mẫu ETABS
  const tv = JSON.parse(JSON.stringify(globalThis.TV.macDinh));
  tv.soLieu.rows = globalThis.TV.data.mauMd31.map((r) => ({ z: r[0], Nmin: r[1], Nmax: r[2], Qmin: r[3], Qmax: r[4], Mmin: r[5], Mmax: r[6] }));
  tv.tinh.aNgan = 0.4; tv.tinh.aDai = 0.3;
  s.bai['tuong-vay'].ketQua = HAM.moduleNgoai.tomTatTV(tv);
  const kp = globalThis.KP.macDinhUngDung(); globalThis.KP.calc.nhanKetQuaEtabs(kp, require('../../kingpost/tests/mau-ket-qua-etabs.js'));
  s.bai.kingpost.ketQua = HAM.moduleNgoai.tomTatKP(kp);
  return s;
}
function docXml(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let p = buf.readUInt32LE(eocd + 16); const n = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < n; i++) {
    const nen = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), lt = buf.readUInt16LE(p + 28), le = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    if (buf.slice(p + 46, p + 46 + lt).toString() === 'word/document.xml') {
      const st = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), d = buf.slice(st, st + cs);
      return (nen === 0 ? d : zlib.inflateRawSync(d)).toString('utf8').replace(/<[^>]+>/g, '');
    }
    p += 46 + lt + le + lc;
  }
}

test('danh mục: 3 biện pháp, bottom-up đủ 13 bước, bước cuối là tổng hợp', () => {
  assert.deepEqual(HAM.thuTuBienPhap, ['bottom-up', 'semi-top-down', 'top-down']);
  const b = HAM.bienPhap['bottom-up'].buoc;
  assert.equal(b.length, 13); assert.equal(b[b.length - 1].id, 'tong-hop');
  assert.ok(b.every((x) => x.id === 'tong-hop' || x.huongDan));
});

test('tính tất cả: chưa nhập số liệu chung thì chưa xong; có số liệu mẫu thì bước dữ liệu và ổn định đáy xong', () => {
  let k = HAM.tinhTatCa(Object.assign(HAM.macDinhUngDung(), { bienPhap: 'bottom-up' }));
  assert.notEqual(k.buoc[0].trangThai, true);
  const s = trangThai(); k = HAM.tinhTatCa(s);
  const t = (id) => k.buoc.find((b) => b.id === id).trangThai;
  assert.equal(t('du-lieu'), true); assert.equal(t('on-dinh-day'), true);
  assert.equal(k.hoanTat, false); assert.ok(k.thieu.length >= 3);
});

test('đánh dấu các bước ngoài xong thì hoàn tất', () => {
  const s = duSoLieuBU(trangThai());
  for (const b of HAM.bienPhap['bottom-up'].buoc) if (!b.bai && b.id !== 'du-lieu' && b.id !== 'tong-hop') s.buocNgoai[b.id] = { xong: true, ketQua: 'Đạt' };
  const k = HAM.tinhTatCa(s); assert.equal(k.hoanTat, true, JSON.stringify(k.thieu));
});

test('thuyết minh Word: bản nháp có cảnh báo, bản đủ thì không', async () => {
  const s = trangThai();
  let buf = Buffer.from(await globalThis.docx.Packer.toBuffer(HAM.xuat.thuyetMinh(s, HAM.tinhTatCa(s), { hinh: {} })));
  let t = docXml(buf);
  assert.match(t, /BẢN NHÁP/); assert.match(t, /Cát sôi/); assert.match(t, /chưa lấy kết quả module Tường vây/);
  duSoLieuBU(s);
  for (const b of HAM.bienPhap['bottom-up'].buoc) if (!b.bai && b.id !== 'du-lieu' && b.id !== 'tong-hop') s.buocNgoai[b.id] = { xong: true, ketQua: 'Kết quả riêng XYZ' };
  buf = Buffer.from(await globalThis.docx.Packer.toBuffer(HAM.xuat.thuyetMinh(s, HAM.tinhTatCa(s), { hinh: {} })));
  t = docXml(buf); assert.doesNotMatch(t, /BẢN NHÁP/); assert.match(t, /MODULE TƯỜNG VÂY/); assert.match(t, /Kingpost: ĐẠT/);
});

test('Excel chung: có sheet tổng hợp, dữ liệu chung, bài; công thức sống', async () => {
  const EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');
  const s = trangThai(), k = HAM.tinhTatCa(s);
  const buf = await HAM.xuat.excel(s, k, EJ);
  const wb = new EJ.Workbook(); await wb.xlsx.load(buf);
  const ten = wb.worksheets.map((w) => w.name);
  for (const x of ['Tong hop', 'Du lieu chung', 'Day ho 1', 'Buoc ngoai']) assert.ok(ten.includes(x), ten.join());
  let ct = 0; wb.getWorksheet('Day ho 1').eachRow((r) => r.eachCell((c) => { if (c.value && c.value.formula) ct++; }));
  assert.ok(ct >= 20, 'số công thức ' + ct);
});

test('semi top-down: đủ 24 bước theo trình tự ETABS → PLAXIS → ETABS → TTGH, đều có hướng dẫn, trộn bài ổn định đáy', () => {
  const b = HAM.bienPhap['semi-top-down'].buoc.map((x) => x.id);
  assert.deepEqual(b, ['du-lieu', 'etabs-do-cung', 'plaxis', 'tuong-vay', 'chuyen-vi', 'on-dinh-day', 'etabs-ket-cau', 'ttgh', 'gia-cuong', 'xuyen-thung', 'pmh', 'ttgh2', 'kt-dam', 'kt-san', 'he-chong-semi', 'lien-ket-semi', 'san-thao-tac', 'kingpost', 'lien-ket-kingpost', 'lien-ket-bctt', 'dau-coc', 'coc-kingpost', 'nen-coppha', 'tong-hop']);
  assert.ok(HAM.bienPhap['semi-top-down'].buoc.every((x) => x.huongDan));
  const s = trangThai(); s.bienPhap = 'semi-top-down';
  const k = HAM.tinhTatCa(s);
  assert.equal(k.buoc.length, 24); assert.equal(k.buoc.find((x) => x.id === 'on-dinh-day').trangThai, true);
});

test('semi top-down: bài EA sàn, PLAXIS, TTGH2 dầm – tính, thuyết minh Word, Excel công thức', async () => {
  const s = trangThai(); s.bienPhap = 'semi-top-down';
  const e = s.bai['ea-san']; Object.assign(e.san[0], { ten: 'T1', N: 204, L: 51.5, delta1: 8.35, gamma: 0.8 });
  Object.assign(e.xe, { ten: 'Xe đào', L: 3.9, B: 3.2, W1: 40, W2: 80, gammaQ: 1.3 });
  const p = s.bai['plaxis-tuong']; p.H = 14; p.msfYc = 1.4;
  p.rows = HAM.calc.nhapMoHinh.plaxisTuSan({ giaiDoan: [], phase: [{ ma: 'P1', ux: [{ uxMax: -0.0300 }], msf: 1.8, neo: [{ ten: 'T1', F: 150 }] }, { ma: 'P2', ux: [{ uxMax: 0.0587 }], msf: 1.5, neo: [{ ten: 'T1', F: 178 }] }] }).phase;
  const t = s.bai['ttgh2-dam'], MTT = [-285.7, -46.1, 97.5, 145.4, 97.5, -46.1, -285.7], MHT = [-206.8, -33.2, 70.9, 105, 70.9, -33.2, -206.8], AS = [5, 3, 3, 5, 3, 3, 5];
  Object.assign(t, { betong: 'B20', b: 220, h: 600, L: 8, tenDam: 'D1' });
  t.tiet = MTT.map((m, i) => ({ ten: ['Sup,L', '1-1', '2-2', '3-3', '4-4', '5-5', 'Sup,R'][i], Mtt: m, Mht: MHT[i], a0: 30, a0p: 30, As: { n: AS[i], d: 22 }, Asp: { n: 3, d: 22 } }));
  const xt = s.bai['xuyen-thung']; Object.assign(xt, { betong: 'B35', cx: 400, cy: 400, h: 1000 }); xt.cot = [{ ten: 'KP1', F: 1124, Mx: 0, My: 0 }];
  Object.assign(s.bai['pmh-san'].cot[0], { ten: 'C-1', vt: '1-A', h: 20, a0: 2, cx: 150, cy: 60, ca: 2, P: 197.7 }); s.bai['pmh-san'].betong = 'B20';
  const k = HAM.tinhTatCa(s);
  assert.ok(Math.abs(k.bai['pmh-san'].cot[0].Fb - 738.72) < 1e-6 && k.bai['pmh-san'].dat, 'PMH khớp Excel'); assert.ok(Math.abs(k.bai['lien-ket-kingpost'].san.tong - 4098.868) < 0.01 && k.bai['lien-ket-kingpost'].dat, 'liên kết kingpost khớp Excel');
  assert.ok(Math.abs(k.bai['ea-san'].san[0].ea.gammaEA - 1006563) < 5, 'EA T1 khớp MD3-1');
  assert.equal(k.buoc.find((x) => x.id === 'etabs-do-cung').trangThai, true);
  assert.equal(k.bai['plaxis-tuong'].datUx, true); assert.equal(k.bai['plaxis-tuong'].datMsf, true); assert.equal(k.buoc.find((x) => x.id === 'plaxis').trangThai, true);
  assert.ok(Math.abs(k.bai['ttgh2-dam'].vong.f - 18.7131) < 1e-3); assert.equal(k.bai['ttgh2-dam'].vong.dat, true); assert.equal(k.bai['ttgh2-dam'].datNut, false, 'gối 220x600 với 5Ø22: nứt vượt giới hạn'); assert.equal(k.buoc.find((x) => x.id === 'ttgh2').trangThai, false);
  const doc = HAM.xuat.thuyetMinh(s, k, { hinh: {} });
  const buf = await globalThis.docx.Packer.toBuffer(doc); assert.ok(buf.length > 10000);
  const ExcelJS = require('../../nen-tang/vendor/exceljs-4.4.0.min.js'); const x = await HAM.xuat.excel(s, k, ExcelJS);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(Buffer.from(x));
  ['EA san', 'PLAXIS', 'To hop tai', 'TTGH2 dam', 'TTGH1 dam', 'Choc thung', 'Choc thung PMH', 'Lien ket KP', 'Coc do KP', 'Gia cuong dam san', 'Chuyen vi tuong', 'Lien ket KP BCTT', 'KT dam', 'KT san', 'Shoring semi', 'Lien ket semi', 'San thao tac', 'Dau coc KP', 'Nen coppha'].forEach((n) => assert.ok(wb.getWorksheet(n), 'thiếu sheet ' + n));
  require('fs').writeFileSync(require('path').join(require('os').tmpdir(), 'ham-ttgh.xlsx'), Buffer.from(x));
});

test('bước 1 dữ liệu chung: kiểm tra logic cao độ, đơn vị, khoảng giá trị', () => {
  const c = HAM.chungMau();
  assert.deepEqual(HAM.kiemTraChung(c), { loi: [], canhBao: [] }, 'số liệu mẫu SAND BOILING không bị cảnh báo');
  let k = HAM.kiemTraChung(Object.assign({}, c, { hinhHoc: Object.assign({}, c.hinhHoc, { chanTuong: -8 }) }));
  assert.equal(k.loi.length, 1, 'chân tường nông hơn đáy hố là lỗi chặn');
  k = HAM.kiemTraChung(Object.assign({}, c, { hinhHoc: Object.assign({}, c.hinhHoc, { mnnTrong: -5, daiHo: 8.3 }) }));
  assert.ok(k.canhBao.some((t) => /dương/.test(t)), 'cao độ dương → nhắc quy ước dấu');
  k = HAM.kiemTraChung(Object.assign({}, c, { dat: { gamma: 2.02, Gs: 267, e: 0.57 } }));
  assert.equal(k.canhBao.length, 2, 'nhập nhầm đơn vị γ, Gs');
  const s = trangThai(); s.chung.hinhHoc.chanTuong = -8;
  assert.equal(HAM.tinhTatCa(s).buoc[0].trangThai, null, 'lỗi chặn → bước 1 chưa xong');
});

test('BCTT MD3-1 đủ bảng: 77 kingpost (2-14), 509 tổ hợp nối (2-18) – max bản cánh 78 %, bản bụng 43 % như BCTT', () => {
  const D = HAM.data.bcttMd31, st = HAM.bai['lien-ket-bctt'].macDinh();
  assert.equal(D.coc.length, 77); assert.equal(D.noi.length, 509);
  st.coc.dong = D.coc; st.noi.dong = D.noi; const k = HAM.bai['lien-ket-bctt'].tinh(st);
  assert.equal(k.loi.length, 0); assert.equal(k.dat, true);
  assert.equal(Math.round(Math.max(...k.noi.dong.map((x) => x.k1)) * 100), 78); assert.equal(Math.round(Math.max(...k.noi.dong.map((x) => x.k2)) * 100), 43);
  assert.ok(Math.abs(Math.max(...D.coc.map((x) => Math.abs(x.Fp))) - 4158) < 200);
});

test('Bảng 17 TCVN 5574:2018 (giới hạn nứt) và k theo tuổi bê tông', () => {
  const V = HAM.calc.vatLieu;
  assert.deepEqual([V.bang17.tham.ngan, V.bang17.tham.dai, V.bang17.thep.ngan, V.bang17.thep.dai], [0.3, 0.2, 0.4, 0.3]);
  assert.match(V.tenBang17(0.4, 0.3), /bảo vệ an toàn cho cốt thép/); assert.match(V.tenBang17(0.25, 0.2), /giá trị nhập/);
  assert.deepEqual([7, 14, 28, 90].map(V.kTheoTuoi), [0.58, 0.79, 1, 1]);
  // ttgh2 dùng giới hạn nhập
  const st = HAM.bai['ttgh2-dam'].macDinh(); assert.equal(st.acrcDai, 0.3); assert.equal(st.acrcNgan, 0.4);
});

test('top-down: 6 nhóm bước là bài tính đã gộp (không còn bước "đang soạn"), mỗi bước có lưu ý top-down; tính, Word, Excel được', async () => {
  const bp = HAM.bienPhap['top-down'];
  assert.ok(!bp.dangSoan);
  const giua = bp.buoc.filter((b) => b.id !== 'du-lieu' && b.id !== 'tong-hop');
  assert.ok(giua.length >= 18);
  giua.forEach((b) => { assert.ok(b.bai && HAM.bai[b.bai], b.id + ' phải có bài'); assert.match(b.huongDan.luuY[0], /^Top-down – nhóm [1-6]/); });
  for (let n = 1; n <= 6; n++) assert.ok(giua.some((b) => b.huongDan.luuY[0].startsWith('Top-down – nhóm ' + n)), 'thiếu nhóm ' + n);
  assert.equal(new Set(bp.buoc.map((b) => b.id)).size, bp.buoc.length);
  // không làm đổi hướng dẫn của semi top-down (bước dùng chung được sao chép)
  assert.ok(!HAM.bienPhap['semi-top-down'].buoc.some((b) => b.huongDan && /^Top-down/.test((b.huongDan.luuY || [])[0] || '')));
  const s = trangThai(); s.bienPhap = 'top-down';
  const k = HAM.tinhTatCa(s);
  assert.equal(k.buoc.filter((b) => b.ghi === 'đang soạn').length, 0);
  const EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');
  assert.ok((await HAM.xuat.excel(s, k, EJ)).length > 1000);
  const buf = Buffer.from(await globalThis.docx.Packer.toBuffer(HAM.xuat.thuyetMinh(s, k, { hinh: {} })));
  assert.match(docXml(buf), /TOP-DOWN|Top-down/);
});
