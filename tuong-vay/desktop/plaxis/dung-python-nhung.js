// Dựng Python NHÚNG (Windows x64) kèm plxscripting để kết nối PLAXIS tự động mà người dùng không phải cài Python:
//   node dung-python-nhung.js   → thư mục python-nhung/ (python.exe + thư viện); dong-goi.js chép vào resources/python-plaxis/
// Cần mạng: tải Python 3.11 embeddable (còn distutils mà plxscripting yêu cầu) và các wheel win_amd64 qua pip.
// Không đưa ipykernel (chỉ dùng cho Jupyter) – plxscripting.easy vẫn nạp được.
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RA = path.join(__dirname, 'python-nhung');
const PY = '3.11.9';
const TAM = path.join(__dirname, 'build-python');
fs.rmSync(RA, { recursive: true, force: true }); fs.rmSync(TAM, { recursive: true, force: true });
fs.mkdirSync(RA, { recursive: true }); fs.mkdirSync(TAM, { recursive: true });
const zip = path.join(TAM, 'embed.zip');
execFileSync('curl', ['-sSL', '-m', '240', '-f', '-o', zip, 'https://www.python.org/ftp/python/' + PY + '/python-' + PY + '-embed-amd64.zip'], { stdio: 'inherit' });
execFileSync('python3', ['-c', 'import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', zip, RA]);
const wheels = path.join(TAM, 'wheels');
execFileSync('python3', ['-m', 'pip', 'download', '--quiet', '--platform', 'win_amd64', '--python-version', '3.11', '--only-binary=:all:', '--no-deps', '-d', wheels,
  'plxscripting==1.0.4', 'requests', 'urllib3', 'idna', 'certifi', 'charset-normalizer', 'pycryptodome', 'psutil'], { stdio: 'inherit' });
const sp = path.join(RA, 'Lib', 'site-packages');
fs.mkdirSync(sp, { recursive: true });
for (const w of fs.readdirSync(wheels)) execFileSync('python3', ['-c', 'import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', path.join(wheels, w), sp]);
// cho phép nạp thư viện trong Lib\site-packages
const pth = fs.readdirSync(RA).find(function (f) { return /^python\d+\._pth$/.test(f); });
fs.writeFileSync(path.join(RA, pth), fs.readFileSync(path.join(RA, pth), 'utf8').replace(/#\s*import site/, 'import site') + 'Lib\\site-packages\r\n');
fs.rmSync(TAM, { recursive: true, force: true });
console.log('Đã dựng Python nhúng: ' + RA);
