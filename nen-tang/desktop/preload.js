// Cầu nối an toàn giữa trang (màn hình chọn module, trang module) và vỏ chương trình: chỉ mở đúng các lệnh cần dùng.
// Tên window.mctDesktop giữ như vỏ móng cẩu tháp để trang móng cẩu tháp chạy không cần sửa.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mctDesktop', {
  laChuongTrinh: true,
  heDieuHanh: process.platform,
  // Gửi một lệnh cho ETABS (cầu nối MctEtabs), ví dụ { lenh: 'kiem-tra' } hoặc { lenh: 'kingpost-doc', duLieu } → Promise<kết quả JSON>
  etabs: function (yeuCau) { return ipcRenderer.invoke('etabs', yeuCau); },
  // Lấy kết quả PLAXIS Output qua cầu nối Python (plaxis_doc.py): { cong, matKhau, giaiDoan: [...], python } → Promise<kết quả JSON>
  plaxis: function (yeuCau) { return ipcRenderer.invoke('plaxis', yeuCau || {}); },
  chupEtabs: function (yc) { return ipcRenderer.invoke('chup-etabs', yc || {}); },
  anhClipboard: function () { return ipcRenderer.invoke('anh-clipboard'); },
  tuChupEtabs: function (yc) { return ipcRenderer.invoke('tu-chup-etabs', yc || {}); },
  cuaSoApp: function (yc) { return ipcRenderer.invoke('cua-so-app', yc || {}); },
  giayPhep: function () { return ipcRenderer.invoke('giay-phep'); },
  dangXuat: function () { return ipcRenderer.invoke('dang-xuat'); },
  onGiayPhep: function (xuLy) { ipcRenderer.on('giay-phep-doi', function (e, gp) { xuLy(gp); }); },
  f9Bat: function (noiDung) { return ipcRenderer.invoke('f9-bat', noiDung || {}); },
  f9Tat: function () { return ipcRenderer.invoke('f9-tat'); },
  onF9: function (xuLy) {
    ipcRenderer.removeAllListeners('f9');
    ipcRenderer.on('f9', function (e, lenh) { xuLy(lenh); });
  },
  // Vỏ dùng chung: danh sách module, mở module, về màn hình chọn module
  docMauExcel: function () { return ipcRenderer.invoke('doc-mau-excel'); },
  dsModule: function () { return ipcRenderer.invoke('ds-module'); },
  moModule: function (id) { return ipcRenderer.invoke('mo-module', id); },
  trangChu: function () { return ipcRenderer.invoke('trang-chu'); }
});
