// Gọi cầu nối PLAXIS (plaxis_doc.py) bằng Python – dùng trong vỏ Electron (nen-tang/desktop/main.js) và trong test.
//   goiPlaxis(yeuCau, { script, python, bienMoiTruong }) → Promise<kết quả JSON của plaxis_doc.py>
// Tìm Python: yeuCau.python → Python nhúng kèm phần mềm (tuyChon.pythonNhung) → CC1_PYTHON → Python kèm PLAXIS CONNECT → py -3 / python3 / python.
'use strict';
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function ungVienPython(yeuCau, pythonNhung) {
  const ds = [];
  if (yeuCau && yeuCau.python) ds.push([yeuCau.python, []]);
  if (pythonNhung && fs.existsSync(pythonNhung)) ds.push([pythonNhung, []]);   // Python nhúng kèm phần mềm (đã có plxscripting)
  if (process.env.CC1_PYTHON) ds.push([process.env.CC1_PYTHON, []]);
  if (process.platform === 'win32') {
    // Python kèm PLAXIS (có sẵn plxscripting) ưu tiên trước Python hệ thống
    const goc = process.env.ProgramData || 'C:\\ProgramData';
    const quet = function (thuMuc, lop) {
      try { fs.readdirSync(thuMuc).forEach(function (t) { if (/plaxis|geotechnical/i.test(t) || lop) lop ? lop(path.join(thuMuc, t)) : null; }); } catch (e) { /* không có thư mục */ }
    };
    [path.join(goc, 'Bentley', 'Geotechnical'), path.join(goc, 'Plaxis'), 'C:\\Program Files\\Bentley\\Geotechnical', 'C:\\Program Files\\Bentley'].forEach(function (g) {
      quet(g, function (d) {
        ['python', ''].forEach(function (sub) {
          const exe = path.join(d, sub, 'python.exe');
          if (fs.existsSync(exe)) ds.push([exe, []]);
        });
        try { fs.readdirSync(d).forEach(function (t) { const exe = path.join(d, t, 'python', 'python.exe'); if (/python/i.test(t) && fs.existsSync(path.join(d, t, 'python.exe'))) ds.push([path.join(d, t, 'python.exe'), []]); else if (fs.existsSync(exe)) ds.push([exe, []]); }); } catch (e) { /* bỏ qua */ }
      });
    });
    ds.push(['py', ['-3']]);
    ds.push(['python', []]);
  } else { ds.push(['python3', []]); ds.push(['python', []]); }
  return ds;
}

function chay(lenh, thamSo, bienMoiTruong, thoiGian, thuMuc) {
  return new Promise(function (traVe) {
    execFile(lenh, thamSo, { cwd: thuMuc, windowsHide: true, timeout: thoiGian, maxBuffer: 32 * 1024 * 1024, env: bienMoiTruong }, function (loi, stdout, stderr) {
      traVe({ loi: loi, stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

async function goiPlaxis(yeuCau, tuyChon) {
  tuyChon = tuyChon || {};
  const script = tuyChon.script || path.join(__dirname, '..', '..', 'tuong-vay', 'desktop', 'plaxis', 'plaxis_doc.py');
  if (!fs.existsSync(script)) return { ok: false, buocLoi: 'cau-noi', loi: 'Không tìm thấy cầu nối PLAXIS ' + script, buoc: [] };
  const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'cc1-plaxis-'));
  const vao = path.join(tam, 'yeu-cau.json'), ra = path.join(tam, 'ket-qua.json');
  const env = Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }, tuyChon.bienMoiTruong || {});
  const thoiGian = Math.min((yeuCau && yeuCau.thoiGianToiDa) || 10 * 60 * 1000, 30 * 60 * 1000);
  try {
    fs.writeFileSync(vao, JSON.stringify(yeuCau || {}), 'utf8');
    let lanCuoi = null;
    const daThu = [];
    let thieuLib = null;   // kết quả của Python chạy được nhưng thiếu plxscripting
    for (const [lenh, dau] of ungVienPython(yeuCau, tuyChon.pythonNhung)) {
      const r = await chay(lenh, dau.concat([script, '--yeu-cau', vao, '--ket-qua', ra]), env, thoiGian, tam);
      lanCuoi = { lenh: lenh, r: r };
      if (fs.existsSync(ra)) {
        const kq = JSON.parse(fs.readFileSync(ra, 'utf8').replace(/^\uFEFF/, ''));
        kq.python = lenh;
        if (kq.goiY === 'thieu-plxscripting') { daThu.push(lenh); fs.rmSync(ra, { force: true }); thieuLib = kq; continue; }
        if (daThu.length) kq.daThuPython = daThu;
        return kq;
      }
      if (r.loi && r.loi.code === 'ENOENT') continue;   // không có lệnh này: thử lệnh kế
      break;
    }
    if (thieuLib) { thieuLib.daThuPython = daThu; return thieuLib; }   // đã thử hết: mọi Python đều thiếu plxscripting
    const r = lanCuoi && lanCuoi.r;
    if (!lanCuoi || (r.loi && r.loi.code === 'ENOENT')) {
      return { ok: false, buocLoi: 'python', goiY: 'thieu-python', buoc: [], loi: 'Không tìm thấy Python trên máy (cài Python 3 hoặc nhập đường dẫn python.exe kèm PLAXIS).' };
    }
    return { ok: false, buocLoi: 'cau-noi', buoc: [], loi: 'Cầu nối PLAXIS không trả kết quả' + (r.loi ? ': ' + r.loi.message : '.'),
      stdout: r.stdout.slice(0, 3000), stderr: r.stderr.slice(0, 3000), python: lanCuoi.lenh };
  } catch (e) {
    return { ok: false, buocLoi: 'cau-noi', loi: e.message, buoc: [] };
  } finally {
    fs.rmSync(tam, { recursive: true, force: true });
  }
}

module.exports = { goiPlaxis, ungVienPython };
