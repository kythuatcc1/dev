'use strict';
// Vỏ Electron cho "Thư Viện Biện Pháp CC1": chạy máy chủ cục bộ trong cùng tiến trình rồi mở cửa sổ.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
async function mo() {
  // cấu hình lưu ở thư mục dữ liệu người dùng (ghi được, không nằm trong gói)
  process.env.CC1_CFG = path.join(app.getPath('userData'), 'cau-hinh.json');
  process.env.NO_OPEN = '1';
  const { start } = require(path.join(__dirname, 'src', 'app', 'server.js'));
  const { port } = await start(4747);
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({ width: 1360, height: 860, minWidth: 1000, minHeight: 640, title: 'Thư Viện Biện Pháp CC1', backgroundColor: '#f3f6f4', icon: path.join(__dirname, 'icon.ico'), autoHideMenuBar: true });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL(`http://127.0.0.1:${port}/`);
  win.on('closed', () => { win = null; });
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(mo).catch((e) => { console.error(e); app.quit(); });
app.on('window-all-closed', () => app.quit());
