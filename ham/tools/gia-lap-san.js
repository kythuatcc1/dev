// Mô hình ETABS GIẢ LẬP cho lệnh cầu nối "san-doc" (đọc bởi mong-cau-thap/desktop/etabs/gia-lap/GiaLapKingpost.cs qua MCT_GIA_LAP_KINGPOST), kN, m.
// Một dầm 8 m hai đầu ngàm: mô men tĩnh tải / hoạt tải đúng bằng 7 tiết diện của bảng tính võng Excel CC1 (tại L/6, 2L/6, … L).
'use strict';
const fs = require('fs');
const MTT = [-285.7, -46.1, 97.5, 145.4, 97.5, -46.1, -285.7], MHT = [-206.8, -33.2, 70.9, 105, 70.9, -33.2, -206.8];
function viet(file, tuyChon = {}) {
  const L = 8, d = ['FILE|D:\\Du an\\San semi.EDB', 'BASE|-13', 'TANG|T1|0', 'TANG|B1|-3.7'];
  d.push('DIEM|P_LE|99|99|0', 'DIEM|D1_I|0|0|-1.5', 'DIEM|D1_J|8|0|-1.5', 'DIEM|D2_I|0|4|-1.5', 'DIEM|D2_J|8|4|-1.5');
  d.push('F|D1|D1_I|D1_J|CN220x600|D1|T1|0', 'F|D2|D2_I|D2_J|CN220x600|D2|T1|0');
  d.push('F|C1|C1_I|C1_J|CN220x600|C1|T1|0', 'DIEM|C1_I|0|0|-5', 'DIEM|C1_J|0|0|-1.5');   // thanh đứng: phải bị bỏ qua
  const rong = ['0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0'];
  d.push(['TD', 'CN220x600', 'Rectangular', 'BT', '0.6', '0.22', ...rong].join('|'));
  d.push('VL|BT|27500000|15000|0');   // E (kN/m²) | fc (giả lập đặt ở cột Fy) | 0
  d.push('G|DAM|D1,D2', 'G|DAM_RONG|C1', 'GP|MEP|D1_I,D1_J,D2_I,D2_J');
  d.push('TH|Comb1', 'LC|DEAD', 'LC|LIVE');
  for (const dam of ['D1', 'D2']) {
    for (let i = 0; i < 7; i++) {
      const x = L * i / 6, f = dam === 'D1' ? 1 : 0.5;
      d.push(['NL', dam, 'DEAD', x, 0, 10 + i, 0, 0, 0, MTT[i] * f].join('|'));
      d.push(['NL', dam, 'LIVE', x, 0, 5 + i, 0, 0, 0, MHT[i] * f].join('|'));
      d.push(['NL', dam, 'Comb1', x, 0, 0, 0, 0, 0, (MTT[i] + MHT[i]) * f].join('|'));
    }
  }
  if (tuyChon.chuaPhanTich) d.push('CHUA_PHAN_TICH');
  fs.writeFileSync(file, d.join('\n'));
}
module.exports = { viet, MTT, MHT };
