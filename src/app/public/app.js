'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

const S = { st: null, loai: '', q: '', sel: [], ma: {}, layouts: {}, busy: false };

async function api(method, url, body) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.error || 'Lỗi'); e.logs = j.logs; throw e; }
  return j;
}

// ---------------------------------------------------------------- dữ liệu
function items() {
  const st = S.st, out = [];
  const bvByRel = new Map(st.lib.banVe.map((b) => [b.rel, b]));
  const linked = new Set();
  for (const t of st.lib.thuyetMinh) {
    const bvRel = st.links[t.rel];
    const bv = bvRel ? bvByRel.get(bvRel) : null;
    if (bv) linked.add(bv.rel);
    out.push({ id: 'tm:' + t.rel, ma: t.ma, ten: t.ten, loai: t.loai, hangMuc: t.hangMuc, tm: t, bv });
  }
  for (const b of st.lib.banVe) if (!linked.has(b.rel)) out.push({ id: 'bv:' + b.rel, ma: '', ten: b.ten, loai: b.loai, hangMuc: b.hangMuc, tm: null, bv: b });
  return out;
}
const byId = () => new Map(items().map((i) => [i.id, i]));

// ---------------------------------------------------------------- vẽ giao diện
function renderLib() {
  const st = S.st;
  $('#libLabel').textContent = st.cfg.libraryDir ? 'Thư viện: ' + st.cfg.libraryDir : 'Chưa chọn thư viện';
  const w = $('#warn');
  w.hidden = !st.lib.canhBao.length;
  w.innerHTML = st.lib.canhBao.map(esc).join('<br>') + (st.lib.canhBao.length ? '<br>Bấm "Cài đặt" để chọn thư mục thư viện.' : '');
  const q = norm(S.q);
  const list = items().filter((i) => (!S.loai || i.loai === S.loai) && (!q || norm([i.ma, i.ten, i.hangMuc].join(' ')).includes(q)));
  if (!list.length) { $('#libList').innerHTML = '<div class="empty">Không có biện pháp nào.</div>'; return; }
  let html = '', last = null;
  for (const i of list) {
    const g = i.loai + ' · ' + i.hangMuc;
    if (g !== last) { html += `<div class="grp">${esc(g)}</div>`; last = g; }
    const tags = (i.tm ? '<span class="tag">Word</span>' : '<span class="tag no">Thiếu thuyết minh</span>') + (i.bv ? '<span class="tag">DWG</span>' : '<span class="tag no">Thiếu bản vẽ</span>');
    html += `<div class="item"><input type="checkbox" data-id="${esc(i.id)}" ${S.sel.includes(i.id) ? 'checked' : ''}>
      <div class="nm"><b>${esc(i.ma ? i.ma + '. ' : '')}${esc(i.ten)}</b>${tags}</div>
      ${i.tm ? `<button class="btn sm" data-link="${esc(i.tm.rel)}">${i.bv ? 'Đổi bản vẽ' : 'Gắn bản vẽ'}</button>` : ''}</div>`;
  }
  $('#libList').innerHTML = html;
}

function renderSel() {
  const m = byId();
  S.sel = S.sel.filter((id) => m.has(id));
  $('#selCount').textContent = S.sel.length ? S.sel.length + ' biện pháp' : '';
  if (!S.sel.length) { $('#selList').innerHTML = '<div class="empty">Tick biện pháp ở cột bên trái để thêm vào hồ sơ.</div>'; return; }
  $('#selList').innerHTML = S.sel.map((id, k) => {
    const i = m.get(id);
    const nl = (S.layouts[id] || []).length;
    return `<div class="item" data-k="${k}">
      <input class="input ma" data-ma="${esc(id)}" value="${esc(S.ma[id] != null ? S.ma[id] : i.ma)}" title="Mã biện pháp, dùng làm tiền tố số mục (I.5.1…)" ${i.tm ? '' : 'disabled'}>
      <div class="nm"><b>${esc(i.ten)}</b><small>${i.tm ? 'Word' : 'không có thuyết minh'} · ${i.bv ? (nl ? nl + ' layout bản vẽ' : 'chưa chọn layout') : 'không có bản vẽ'}</small></div>
      ${i.bv ? `<button class="btn sm" data-lay="${esc(id)}">Chọn layout</button>` : ''}
      <button class="btn sm" data-up="${k}" ${k ? '' : 'disabled'}>↑</button>
      <button class="btn sm" data-down="${k}" ${k < S.sel.length - 1 ? '' : 'disabled'}>↓</button>
      <button class="btn sm" data-del="${esc(id)}">Bỏ</button></div>`;
  }).join('');
}

function renderAll() {
  renderLib(); renderSel();
  if (document.activeElement !== $('#outDir') && !$('#outDir').value) $('#outDir').value = S.st.cfg.outDir || '';
}
function fillForm() { // chỉ điền form 1 lần khi mở; sau đó người dùng đang sửa nên không được ghi đè
  for (const el of $('#infoForm').elements) if (el.name) el.value = S.st.cfg.info[el.name] || '';
}

function showResult(kind, html) { const r = $('#result'); r.hidden = false; r.className = 'result ' + kind; r.innerHTML = html; }
function busy(on, label) {
  S.busy = on;
  for (const b of [$('#btnWord'), $('#btnDwg')]) b.disabled = on;
  if (on) showResult('', `<span class="spin"></span>${esc(label)}`);
}

// ---------------------------------------------------------------- hộp thoại
const dlg = $('#dlg');
function openDlg(html) { $('#dlgBody').innerHTML = html; if (!dlg.open) dlg.showModal(); }
function closeDlg() { dlg.close(); }

async function pick(kind, filter) {
  const r = await api('POST', kind === 'folder' ? '/api/pick-folder' : '/api/pick-file', { filter });
  return r.path;
}

function settingsDlg() {
  const c = S.st.cfg;
  openDlg(`<h2>Cài đặt</h2>
    <div class="field">Thư mục thư viện (chứa 1.BanVe và 2.ThuyetMinh)
      <div class="row"><input id="s_lib" class="input" value="${esc(c.libraryDir || '')}"><button class="btn" data-pick="s_lib" data-kind="folder">Chọn…</button></div></div>
    <div class="field">File khung tên A3 (CC1_XREF_KHUNG_A3.dwg)
      <div class="row"><input id="s_frame" class="input" value="${esc(c.frame || '')}"><button class="btn" data-pick="s_frame" data-kind="file">Chọn…</button></div></div>
    <div class="field">AutoCAD Core Console (accoreconsole.exe) ${S.st.acCoreOk ? '<span class="tag ok">tìm thấy</span>' : '<span class="tag no">chưa thấy</span>'}
      <div class="row"><input id="s_ac" class="input" value="${esc(c.acCore)}"><button class="btn" data-pick="s_ac" data-kind="file">Chọn…</button></div></div>
    <div class="field">Profile AutoCAD (để trống nếu không biết; xem tại OPTIONS &gt; Profiles)
      <input id="s_prof" class="input" value="${esc(c.acProfile || '')}"></div>
    <div class="dlg-actions"><button class="btn" data-close>Đóng</button><button class="btn primary" id="s_save">Lưu</button></div>`);
}

async function linkDlg(tmRel) {
  const st = S.st, used = new Set(Object.entries(st.links).filter(([k]) => k !== tmRel).map(([, v]) => v));
  const cur = st.links[tmRel] || '';
  const opts = st.lib.banVe.filter((b) => !used.has(b.rel) || b.rel === cur).map((b) => `<option value="${esc(b.rel)}" ${b.rel === cur ? 'selected' : ''}>${esc(b.ten)}</option>`).join('');
  openDlg(`<h2>Gắn bản vẽ cho thuyết minh</h2>
    <div class="field">Bản vẽ đi kèm<select id="l_bv" class="input"><option value="">(không có)</option>${opts}</select></div>
    <div class="dlg-actions"><button class="btn" data-close>Hủy</button><button class="btn primary" id="l_save" data-tm="${esc(tmRel)}">Lưu</button></div>`);
}

async function layoutDlg(id) {
  const i = byId().get(id);
  openDlg(`<h2>Chọn layout cần dùng</h2><div class="field">${esc(i.ten)}</div><div id="lay_body"><span class="spin"></span>Đang đọc danh sách layout bằng AutoCAD (có thể mất vài chục giây)…</div>
    <div class="dlg-actions"><button class="btn" data-close>Đóng</button></div>`);
  try {
    const { layouts } = await api('POST', '/api/layouts', { file: i.bv.file });
    const chosen = new Set(S.layouts[id] || []);
    $('#lay_body').innerHTML = `<div class="list" style="max-height:46vh">${layouts.map((l) => `<label class="item"><input type="checkbox" data-li="${l.index}" ${chosen.has(l.index) ? 'checked' : ''}><div class="nm">${esc(l.ten)}<small>${l.viewports} viewport</small></div></label>`).join('')}</div>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-all="1">Chọn tất cả</button><button class="btn sm" data-all="0">Bỏ hết</button></div>`;
    $('#dlgBody .dlg-actions').innerHTML = `<button class="btn" data-close>Hủy</button><button class="btn primary" id="lay_save" data-id="${esc(id)}">Lưu</button>`;
  } catch (e) {
    $('#lay_body').innerHTML = `<div class="result err">${esc(e.message)}${e.logs ? `<pre>${esc(e.logs)}</pre>` : ''}</div>`;
  }
}

// ---------------------------------------------------------------- xuất
function currentInfo() {
  const o = {}; for (const el of $('#infoForm').elements) if (el.name) o[el.name] = el.value.trim();
  return o;
}
const openLink = (p, label) => `<a href="#" data-open="${esc(p)}">${esc(label)}</a>`;

async function exportWord() {
  const m = byId();
  const items2 = S.sel.map((id) => m.get(id)).filter((i) => i.tm).map((i) => ({ file: i.tm.file, ma: (S.ma[i.id] != null ? S.ma[i.id] : i.ma) || i.ten }));
  if (!items2.length) return showResult('err', 'Chưa chọn biện pháp nào có file thuyết minh.');
  if (!$('#outDir').value) return showResult('err', 'Chưa chọn thư mục xuất.');
  busy(true, 'Đang ghép thuyết minh Word…');
  try {
    const r = await api('POST', '/api/export-word', { items: items2, info: currentInfo(), outDir: $('#outDir').value });
    showResult('ok', `Đã tạo thuyết minh: <b>${esc(r.file)}</b><br>${openLink(r.file, 'Mở thư mục chứa file')}<br><span class="muted">Mở bằng Word, chọn "Yes" khi hỏi cập nhật trường để lập mục lục.</span>${r.warnings.length ? `<pre>${esc(r.warnings.join('\n'))}</pre>` : ''}`);
  } catch (e) { showResult('err', esc(e.message)); } finally { busy(false); }
}

async function exportDwg() {
  const m = byId();
  const sources = S.sel.map((id) => m.get(id)).filter((i) => i.bv && (S.layouts[i.id] || []).length)
    .map((i) => ({ file: i.bv.file, ma: (S.ma[i.id] != null ? S.ma[i.id] : i.ma) || i.ten.slice(0, 30).replace(/[\s&._-]+$/, ''), hangMuc: i.hangMuc === '(chung)' ? '' : i.hangMuc, layouts: S.layouts[i.id] }));
  if (!sources.length) return showResult('err', 'Chưa chọn layout bản vẽ nào. Bấm "Chọn layout" ở biện pháp đã chọn.');
  if (!$('#outDir').value) return showResult('err', 'Chưa chọn thư mục xuất.');
  busy(true, 'Đang xuất từng bản vẽ và tạo Sheet Set bằng AutoCAD (có thể mất vài phút)…');
  try {
    const r = await api('POST', '/api/export-dwg', { sources, info: currentInfo(), frame: S.st.cfg.frame, outDir: $('#outDir').value });
    showResult('ok', `Đã xuất <b>${r.files.length}</b> file DWG${r.dst ? ` và Sheet Set (<b>${r.sheets}</b> tờ): <b>${esc(r.dst)}</b>` : ' (chưa tạo được Sheet Set)'}<br>${openLink(r.dir, 'Mở thư mục chứa file')}${(r.warnings || []).length ? `<div class="result err"><b>Cảnh báo:</b><pre>${esc(r.warnings.join('\n'))}</pre></div>` : ''}<details><summary>Nhật ký</summary><pre>${esc(r.logs)}</pre></details>`);
  } catch (e) { showResult('err', `${esc(e.message)}${e.logs ? `<details open><summary>Nhật ký (gửi cho người phát triển)</summary><pre>${esc(e.logs)}</pre></details>` : ''}`); } finally { busy(false); }
}

// ---------------------------------------------------------------- sự kiện
let saveT;
function saveInfoSoon() { clearTimeout(saveT); saveT = setTimeout(() => api('POST', '/api/config', { info: currentInfo() }).then((s) => (S.st.cfg.info = s.cfg.info)), 400); }

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button,a'); if (!t) return;
  const d = t.dataset;
  if (d.close !== undefined) return closeDlg();
  if (d.open) { ev.preventDefault(); return api('POST', '/api/open', { path: d.open, select: true }); }
  if (d.pick) { const f = $('#' + d.pick); const p = await pick(d.kind, d.kind === 'file' ? 'AutoCAD|*.dwg;*.exe|Tất cả|*.*' : ''); if (p) f.value = p; else if (S.st.platform !== 'win32') alert('Hộp thoại chọn chỉ có trên Windows. Hãy dán đường dẫn vào ô.'); return; }
  if (t.id === 's_save') {
    S.st = await api('POST', '/api/config', { libraryDir: $('#s_lib').value.trim(), frame: $('#s_frame').value.trim(), acCore: $('#s_ac').value.trim(), acProfile: $('#s_prof').value.trim() });
    closeDlg(); renderAll(); return;
  }
  if (t.id === 'l_save') { S.st = await api('POST', '/api/link', { tm: d.tm, bv: $('#l_bv').value }); closeDlg(); renderAll(); return; }
  if (t.id === 'lay_save') {
    S.layouts[d.id] = [...dlg.querySelectorAll('[data-li]:checked')].map((c) => +c.dataset.li);
    closeDlg(); renderSel(); return;
  }
  if (d.all !== undefined) { dlg.querySelectorAll('[data-li]').forEach((c) => (c.checked = d.all === '1')); return; }
  if (d.link) return linkDlg(d.link);
  if (d.lay) return layoutDlg(d.lay);
  if (d.up !== undefined || d.down !== undefined) {
    const k = +(d.up !== undefined ? d.up : d.down), j = d.up !== undefined ? k - 1 : k + 1;
    [S.sel[k], S.sel[j]] = [S.sel[j], S.sel[k]]; return renderSel();
  }
  if (d.del) { S.sel = S.sel.filter((x) => x !== d.del); renderLib(); return renderSel(); }
  if (d.loai !== undefined) { S.loai = d.loai; document.querySelectorAll('#loaiTabs button').forEach((b) => b.classList.toggle('on', b === t)); return renderLib(); }
  if (t.id === 'btnSettings') return settingsDlg();
  if (t.id === 'btnOut') { const p = await pick('folder'); if (p) { $('#outDir').value = p; S.st = await api('POST', '/api/config', { outDir: p }); } else if (S.st.platform !== 'win32') alert('Hộp thoại chọn chỉ có trên Windows. Hãy dán đường dẫn vào ô.'); return; }
  if (t.id === 'btnWord') return exportWord();
  if (t.id === 'btnDwg') return exportDwg();
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset && t.dataset.id) { const id = t.dataset.id; if (t.checked) S.sel.push(id); else S.sel = S.sel.filter((x) => x !== id); renderSel(); }
  if (t.dataset && t.dataset.ma) S.ma[t.dataset.ma] = t.value.trim();
  if (t.id === 'outDir') api('POST', '/api/config', { outDir: t.value.trim() });
});
$('#infoForm').addEventListener('input', saveInfoSoon);
$('#search').addEventListener('input', (e) => { S.q = e.target.value; renderLib(); });

(async function init() {
  S.st = await api('GET', '/api/state');
  fillForm();
  renderAll();
  if (!S.st.cfg.libraryDir) settingsDlg();
})();
