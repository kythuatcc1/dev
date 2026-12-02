// Kết quả cầu nối nhỏ, cùng dạng mô hình thật: 2 Story + Base, tiết diện I và SD, vật liệu Q345
module.exports = {
  fileMoHinh: 'D:\\x.EDB', donViGoc: 'kN_mm_C', cotDay: -12,
  tang: [{ ten: 'B1', cote: -4.8 }, { ten: 'T1', cote: 0 }],
  group: ['KINGPOST'], toHopCo: ['ULS01'],
  cot: [{ ten: '1', label: 'C1', story: 'T1', tietDien: 'H400x400x16x30', zI: -4.8, zJ: 0 },
    { ten: '2', label: 'C1', story: 'B1', tietDien: 'H400x400x16x30', zI: -12, zJ: -4.8 },
    { ten: '3', label: 'C2', story: 'T1', tietDien: 'H350X350GC', zI: -4.8, zJ: 0 },
    { ten: '4', label: 'C2', story: 'B1', tietDien: 'H350X350GC', zI: -12, zJ: -4.8 },
    { ten: '5', label: 'C3', story: 'T1', tietDien: 'H350x350x16x30', zI: -4.8, zJ: 0 }],
  tietDien: {
    'H400x400x16x30': { loai: 'I', vatLieu: 'Q345', T3: 0.4, T2: 0.4, Tf: 0.03, Tw: 0.016, T2b: 0.4, Tfb: 0.03, A: 0.02944, I33: 0.000875605, I22: 0.000320116, S33: 0.0043780, S22: 0.0016006, J: 7e-6 },
    'H350x350x16x30': { loai: 'I', vatLieu: 'Q345', T3: 0.35, T2: 0.35, Tf: 0.03, Tw: 0.016, T2b: 0.35, Tfb: 0.03, A: 0.02564, I33: 0.000571800, I22: 0.000214500, S33: 0.003267, S22: 0.001226, J: 7e-6 },
    H350X350GC: { loai: 'SD', vatLieu: 'Q345', A: 0.03232, I33: 0.000572, I22: 0.000286, S33: 0.003268, S22: 0.001634, J: 7e-6 }
  },
  vatLieu: { Q345: { E: 210000000, Fy: 345000, Fu: 510000 } },
  toHop: ['ULS01'],
  noiLuc: [[0, 0, 0, -1500, 50, 20, 0, 60, 120, ''], [0, 0, 4.8, -1480, 50, 20, 0, 40, 80, ''], [1, 0, 0, -2000, 30, 10, 0, 30, 60, ''],
    [2, 0, 0, -1200, 20, 10, 0, 30, 40, ''], [3, 0, 0, -1600, 20, 10, 0, 20, 30, ''], [4, 0, 0, -900, 10, 5, 0, 10, 20, '']]
};
