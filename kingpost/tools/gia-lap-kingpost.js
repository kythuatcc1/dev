// Mô hình ETABS GIẢ LẬP cho module kingpost (đọc bởi gia-lap/GiaLapKingpost.cs qua biến MCT_GIA_LAP_KINGPOST), đơn vị kN, m.
// Dựng từ chính số liệu Excel (tests/excel-tham-chieu.json: 24 cây × 4 Story, tổ hợp Comb1; Comb2 = 0,5 × Comb1).
// Dùng cho thu-cau-noi-kingpost.js (cầu nối) và nen-tang/desktop/thu-vo.js (chương trình .exe + nút lấy từ ETABS).
'use strict';
const fs = require('fs');
const path = require('path');

const GOC = path.join(__dirname, '..');
globalThis.KP = globalThis.KP || {};
require(path.join(GOC, 'js/calc/tiet-dien.js'));
const KP = globalThis.KP;
const REF = require(path.join(GOC, 'tests/excel-tham-chieu.json'));

const COTE = { T1: 0, B1: -5.3, B2: -10.3, B3: -14.8 }, DAY = -19.0;
const DUOI = { T1: -5.3, B1: -10.3, B2: -14.8, B3: DAY };
const labels = [...new Set(REF.ganTietDien.map((g) => g.label))];
const tenThanh = (story, label) => label + '_' + story;
function viet(file, tuyChon = {}) {
  const d = ['FILE|D:\\Du an\\Kingpost mau.EDB', 'BASE|' + DAY];
  Object.entries(COTE).forEach(([t, z]) => d.push('TANG|' + t + '|' + z));
  for (const g of REF.ganTietDien) {
    const i = labels.indexOf(g.label), x = (i % 6) * 8, y = Math.floor(i / 6) * 8, ten = tenThanh(g.story, g.label);
    d.push(`DIEM|${ten}_I|${x}|${y}|${DUOI[g.story]}`, `DIEM|${ten}_J|${x}|${y}|${COTE[g.story]}`);
    d.push(`F|${ten}|${ten}_I|${ten}_J|${g.tietDien}|${g.label}|${g.story}|0`);
  }
  // một dầm trong group (cầu nối phải bỏ vì không đứng)
  d.push('DIEM|D1_I|0|0|0', 'DIEM|D1_J|8|0|0', 'F|D1|D1_I|D1_J|H350|B1|T1|0');
  // H350 (như bảng Excel 350x350x12x20), H400 là chữ I đơn 400x400x13x21 (như ETABS thật – Excel tra nhầm sang 2H)
  for (const [ten, H, B, tw, tf] of [['H350', 0.35, 0.35, 0.012, 0.02], ['H400', 0.4, 0.4, 0.013, 0.021]]) {
    const s = KP.calc.tietDien.tinh({ ten, kieu: 'H', H: H * 1000, B: B * 1000, tw: tw * 1000, tf: tf * 1000 });
    const pr = [s.A / 1e4, 0, 0, 0, s.Jy / 1e8, s.Jx / 1e8, s.Wy / 1e6, s.Wx / 1e6, 0, 0, s.iy / 100, s.ix / 100];
    d.push(['TD', ten, 'I', 'SS400', H, B, tf, tw, B, tf, ...pr].join('|'));
  }
  d.push('VL|SS400|210000000|345000|450000');
  d.push('G|KINGPOST|' + REF.ganTietDien.map((g) => tenThanh(g.story, g.label)).concat(['D1']).join(','));
  d.push('G|KHAC|D1');
  d.push('CHON|' + REF.ganTietDien.filter((g) => g.story === 'B2').map((g) => tenThanh(g.story, g.label)).join(','));
  d.push('TH|Comb1', 'TH|Comb2', 'LC|Dead');
  for (const r of REF.noiLuc) {
    const ten = tenThanh(r.story, r.label);
    d.push(['NL', ten, 'Comb1', r.station, r.P, r.V2, r.V3, r.T, r.M2, r.M3].join('|'));
    d.push(['NL', ten, 'Comb2', r.station, r.P * 0.5, r.V2 * 0.5, r.V3 * 0.5, r.T * 0.5, r.M2 * 0.5, r.M3 * 0.5].join('|'));
  }
  if (tuyChon.chuaPhanTich) d.push('CHUA_PHAN_TICH');
  fs.writeFileSync(file, d.join('\n'));
}

module.exports = { viet, DAY, COTE, REF };
