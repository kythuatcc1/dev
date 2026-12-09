'use strict';
// Đóng gói Windows x64: node desktop/dong-goi.js  ->  out/ThuVienBienPhapCC1-win32-x64/ThuVienBienPhapCC1.exe + .zip
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const STAGE = path.join(ROOT, 'out', 'stage');
const cp = (s, d) => fs.cpSync(path.join(ROOT, s), path.join(STAGE, d), { recursive: true, filter: (f) => !/[\\/](bin|obj)([\\/]|$)/.test(f) });

(async () => {
  fs.rmSync(STAGE, { recursive: true, force: true });
  fs.mkdirSync(STAGE, { recursive: true });
  cp('src', 'src'); cp('config', 'config');
  fs.copyFileSync(path.join(__dirname, 'main.js'), path.join(STAGE, 'main.js'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  fs.writeFileSync(path.join(STAGE, 'package.json'), JSON.stringify({ name: pkg.name, version: pkg.version, main: 'main.js', description: pkg.description, dependencies: pkg.dependencies }, null, 2));
  execSync('npm install --omit=dev --no-audit --no-fund', { cwd: STAGE, stdio: 'inherit' });
  const icon = path.join(__dirname, 'icon.ico');
  if (fs.existsSync(icon)) fs.copyFileSync(icon, path.join(STAGE, 'icon.ico'));
  const packager = require('@electron/packager');
  const out = await packager({
    dir: STAGE, electronVersion: require('electron/package.json').version, out: path.join(ROOT, 'out'), name: 'ThuVienBienPhapCC1', platform: 'win32', arch: 'x64', overwrite: true,
    asar: true, prune: false, icon: fs.existsSync(icon) ? icon : undefined,
    win32metadata: { CompanyName: 'CC1', ProductName: 'Thư Viện Biện Pháp CC1', FileDescription: 'Thư Viện Biện Pháp CC1' },
  });
  console.log('Đã đóng gói:', out.join(', '));
})().catch((e) => { console.error(e); process.exit(1); });
