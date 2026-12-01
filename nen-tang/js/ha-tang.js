// Khung giao diện dùng chung cho các module phần mềm CC1 (SPA, không thư viện ngoài).
// Rút từ phần hạ tầng của mong-cau-thap/js/app.js: thanh trên, danh mục bên trái, trang (nhap + ketQua), ô nhập gắn
// đường dẫn trạng thái (data-bind="a.b.0.c"), tự lưu localStorage, lưu / mở file dự án, xuất thuyết minh, phím Ctrl+S.
// HTML cần có: #sidenav, #content, #status, #brand-sub (như mong-cau-thap/index.html).
//
// CC1.taoUngDung(cfg) – cfg = {
//   module, phienBan, khoaLuu, duoiFile ('.kp.json'), macDinh() → trạng thái mới,
//   muc: [{ nhom } | { id, ma, ten }], trang: { id: { tieuDe, moTa, nhap(app), ketQua(app) } },
//   tinh(state) → kq, trangThaiMuc(id, app) → true | false | null | undefined,
//   hanhDong: { ten: function (el, app, e) }, dongMoi: { 'duong.dan.mang': function (app) → phần tử mới },
//   tenDuAn(state) → chuỗi tên file, xuatThuyetMinh(app) → Promise<{ blob, ten }>, sauNhap(path, app)
// }
(function (CC1) {
  'use strict';

  // ---------------- Tiện ích hiển thị ----------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Số dạng Việt Nam: dấu phẩy thập phân, không phân cách hàng nghìn (tránh nhầm 34.500 với 34,5)
  function so(v, d) {
    if (v === null || v === undefined || v === '') return '–';
    if (typeof v !== 'number') return esc(v);
    if (!isFinite(v)) return '–';
    var dd = d === undefined ? 2 : d;
    if (Math.abs(v) < 0.5 * Math.pow(10, -dd)) v = 0;
    return v.toLocaleString('vi-VN', { minimumFractionDigits: dd, maximumFractionDigits: dd, useGrouping: false });
  }
  function hienSoNhap(v) { return v === '' || v === null || v === undefined ? '' : String(v).replace('.', ','); }
  function docSo(chuoi) {
    var s = String(chuoi == null ? '' : chuoi).trim().replace(',', '.');
    return s !== '' && /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  }
  function nhanKl(ok) {
    // ký hiệu ✓ / ✕ do CSS (.badge-ok::before, .badge-fail::before) thêm
    return ok === true ? '<span class="badge badge-ok">ĐẠT</span>' : ok === false ? '<span class="badge badge-fail">KHÔNG ĐẠT</span>' : '<span class="muted">–</span>';
  }
  function canhBao(kieu, html) { return '<div class="alert alert-' + kieu + '">' + html + '</div>'; }
  function the(tieuDe, noiDung, lop) { return '<section class="card' + (lop ? ' ' + lop : '') + '"><h2>' + tieuDe + '</h2>' + noiDung + '</section>'; }

  // Bảng kết quả: tieuDe [chuỗi html], donVi [chuỗi] (tuỳ chọn), hang [[ô html]], opt { noiBat(i) → bool, lop, canhPhai: [cột] }
  function bang(tieuDe, hang, opt) {
    opt = opt || {};
    var dau = '<tr>' + tieuDe.map(function (t) { return '<th>' + t + '</th>'; }).join('') + '</tr>' +
      (opt.donVi ? '<tr class="units">' + opt.donVi.map(function (t) { return '<th>' + (t || '') + '</th>'; }).join('') + '</tr>' : '');
    var than = hang.map(function (h, i) {
      return '<tr' + (opt.noiBat && opt.noiBat(i) ? ' class="noi-bat" style="background:var(--row-hi)"' : '') + '>' +
        h.map(function (c, j) { return '<td' + (opt.canhTrai && opt.canhTrai.indexOf(j) >= 0 ? '' : ' class="r"') + '>' + c + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="tbl' + (opt.lop ? ' ' + opt.lop : '') + '"><thead>' + dau + '</thead><tbody>' + than + '</tbody></table></div>';
  }

  function taiXuong(blob, ten) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = ten;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function chonFile(accept) {
    return new Promise(function (ok, loi) {
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = accept || '';
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        f.text().then(function (chuoi) { ok({ ten: f.name, chuoi: chuoi }); }, loi);
      });
      inp.click();
    });
  }
  function napScript(src) {
    return new Promise(function (ok, loi) {
      var sc = document.createElement('script');
      sc.src = src;
      sc.onload = function () { ok(); };
      sc.onerror = function () { loi(new Error('Không nạp được ' + src)); };
      document.head.appendChild(sc);
    });
  }

  // ---------------- Ứng dụng ----------------
  function taoUngDung(cfg) {
    var $ = function (sel) { return document.querySelector(sel); };
    var app = { cfg: cfg, state: null, kq: null, trang: null, ui: CC1.ui };

    function sao(o) { return JSON.parse(JSON.stringify(o)); }
    function tai() {
      var s = cfg.macDinh();
      try {
        var raw = localStorage.getItem(cfg.khoaLuu);
        if (raw) {
          var luu = JSON.parse(raw);
          Object.keys(s).forEach(function (k) {
            if (luu[k] && typeof luu[k] === 'object' && !Array.isArray(luu[k]) && s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) Object.assign(s[k], luu[k]);
            else if (luu[k] !== undefined) s[k] = luu[k];
          });
        }
      } catch (e) { /* trình duyệt chặn lưu trữ: dùng mặc định */ }
      return s;
    }
    app.datTrangThai = function (msg) { var el = $('#status'); if (el) el.textContent = msg; };
    app.luu = function () {
      try { localStorage.setItem(cfg.khoaLuu, JSON.stringify(app.state)); }
      catch (e) { app.datTrangThai('Không lưu được trên máy này (' + e.message + ')'); }
    };
    app.tinh = function () {
      try { app.kq = cfg.tinh(app.state, app); app.loiTinh = null; }
      catch (e) { app.kq = null; app.loiTinh = e; if (globalThis.console) console.error(e); }
    };
    app.layGiaTri = function (path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, app.state); };
    app.datGiaTri = function (path, v) {
      var p = path.split('.'), o = app.state;
      for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null) o[p[i]] = /^\d+$/.test(p[i + 1]) ? [] : {}; o = o[p[i]]; }
      o[p[p.length - 1]] = v;
    };

    // ----- ô nhập gắn đường dẫn -----
    app.oNhapSo = function (path, nhan, ky, donVi, goiY) {
      return '<div class="lbl"><label for="in-' + path + '">' + nhan + '</label>' + (goiY ? '<span class="hint">' + goiY + '</span>' : '') + '</div>' +
        '<div class="val"><span class="sym">' + (ky || '') + '</span><input class="in so" type="text" inputmode="decimal" autocomplete="off" id="in-' + path +
        '" data-bind="' + path + '" data-kieu="so" value="' + esc(hienSoNhap(app.layGiaTri(path))) + '"><span class="unit">' + (donVi || '') + '</span></div>';
    };
    app.oChon = function (path, luaChon, nhan, ky, donVi, laSo, veLai) {
      var v = String(app.layGiaTri(path));
      var opts = luaChon.map(function (o) {
        var val = typeof o === 'object' ? o.v : o, txt = typeof o === 'object' ? o.t : o;
        return '<option value="' + esc(val) + '"' + (String(val) === v ? ' selected' : '') + '>' + esc(txt) + '</option>';
      }).join('');
      return '<div class="lbl"><label for="in-' + path + '">' + nhan + '</label></div><div class="val"><span class="sym">' + (ky || '') + '</span>' +
        '<select class="in" id="in-' + path + '" data-bind="' + path + '"' + (laSo ? ' data-kieu="so-chon"' : '') + (veLai !== false ? ' data-ve-lai="1"' : '') + '>' +
        opts + '</select><span class="unit">' + (donVi || '') + '</span></div>';
    };
    app.oChu = function (path, nhan) {
      return '<div class="field"><label for="in-' + path + '">' + nhan + '</label><input class="in wide" type="text" id="in-' + path +
        '" data-bind="' + path + '" value="' + esc(app.layGiaTri(path)) + '"></div>';
    };
    // Ô nhập nhiều dòng (mỗi dòng một ý khi dùng làm danh sách)
    app.oVan = function (path, nhan, soDong, goiY) {
      return '<div class="field field-wide"><label for="in-' + path + '">' + nhan + '</label>' + (goiY ? '<span class="hint">' + goiY + '</span>' : '') +
        '<textarea class="in wide" rows="' + (soDong || 4) + '" id="in-' + path + '" data-bind="' + path + '">' + esc(app.layGiaTri(path)) + '</textarea></div>';
    };
    app.oSoBang = function (path, nhan, rong) {
      return '<input class="in so" type="text" inputmode="decimal" autocomplete="off" aria-label="' + esc(nhan) + '" data-bind="' + path +
        '" data-kieu="so" value="' + esc(hienSoNhap(app.layGiaTri(path))) + '"' + (rong ? ' style="width:' + rong + 'px"' : '') + '>';
    };
    app.oChuBang = function (path, nhan, rong) {
      return '<input class="in" type="text" aria-label="' + esc(nhan) + '" data-bind="' + path + '" value="' + esc(app.layGiaTri(path)) + '"' +
        (rong ? ' style="width:' + rong + 'px"' : '') + '>';
    };
    app.oChonBang = function (path, ds, nhan, veLai, tat) {
      var v = String(app.layGiaTri(path));
      return '<select class="in" aria-label="' + esc(nhan) + '" data-bind="' + path + '"' + (veLai ? ' data-ve-lai="1"' : '') + (tat ? ' disabled' : '') + '>' +
        ds.map(function (o) { var val = typeof o === 'object' ? o.v : o, txt = typeof o === 'object' ? o.t : o;
          return '<option value="' + esc(val) + '"' + (String(val) === v ? ' selected' : '') + '>' + esc(txt) + '</option>'; }).join('') + '</select>';
    };
    app.oTick = function (path, nhan) {
      return '<label class="tick"><input type="checkbox" data-bind="' + path + '" data-kieu="tick" data-ve-lai="1"' + (app.layGiaTri(path) ? ' checked' : '') +
        '> ' + nhan + '</label>';
    };

    // ----- vẽ -----
    function veDanhMuc() {
      $('#sidenav').innerHTML = cfg.muc.map(function (m) {
        if (m.nhom) return '<div class="nav-group">' + esc(m.nhom) + '</div>';
        var cur = m.id === app.trang ? ' aria-current="page"' : '';
        var tt = cfg.trangThaiMuc ? cfg.trangThaiMuc(m.id, app) : undefined;
        var dau = tt === true ? '<span class="nav-tt ok" title="Đạt">✓</span>' : tt === false ? '<span class="nav-tt fail" title="Không đạt">✗</span>'
          : tt === null ? '<span class="nav-tt" title="Chưa đủ dữ liệu">–</span>' : '';
        return '<button type="button" class="nav-item" data-trang="' + m.id + '"' + cur + '><span class="nav-code">' + esc(m.ma || '') + '</span><span>' +
          esc(m.ten) + '</span>' + dau + '</button>';
      }).join('');
    }
    app.veNhap = function () { var el = $('#vung-nhap'); if (el) el.innerHTML = cfg.trang[app.trang].nhap(app); };
    app.veKetQua = function () {
      var el = $('#vung-ket-qua');
      if (el) {
        if (app.loiTinh) el.innerHTML = canhBao('fail', 'Lỗi tính toán: ' + esc(app.loiTinh.message));
        else { try { el.innerHTML = cfg.trang[app.trang].ketQua(app); } catch (e) { el.innerHTML = canhBao('fail', 'Lỗi hiển thị: ' + esc(e.message)); if (globalThis.console) console.error(e); } }
      }
      veDanhMuc();
      var sub = $('#brand-sub'); if (sub && cfg.phuDe) sub.textContent = cfg.phuDe(app.state);
    };
    app.ve = function () {
      var t = cfg.trang[app.trang];
      $('#content').innerHTML = '<h1 class="page-title">' + esc(t.tieuDe) + '</h1><p class="page-lead">' + t.moTa + '</p>' +
        '<div id="vung-nhap"></div><div id="vung-ket-qua"></div>';
      try { app.veNhap(); } catch (e) { $('#vung-nhap').innerHTML = canhBao('fail', 'Lỗi hiển thị: ' + esc(e.message)); if (globalThis.console) console.error(e); }
      app.veKetQua();
    };
    app.chuyenTrang = function (id) {
      if (!cfg.trang[id]) return;
      app.trang = id;
      try { history.replaceState(null, '', '#' + id); } catch (e) { /* bỏ qua */ }
      document.body.classList.remove('nav-open');
      app.ve();
      $('#content').focus();
      window.scrollTo(0, 0);
    };
    app.capNhat = function (veLaiNhap) {   // sau khi đổi trạng thái bằng mã
      app.tinh(); if (veLaiNhap) app.veNhap(); app.veKetQua(); app.luu();
    };

    function khiNhap(e) {
      var el = e.target, path = el.getAttribute && el.getAttribute('data-bind');
      if (!path) return;
      var laChon = el.tagName === 'SELECT' || el.type === 'checkbox';
      if (laChon !== (e.type === 'change')) return;
      var kieu = el.getAttribute('data-kieu'), v = el.value;
      if (kieu === 'so') {
        var n = docSo(v);
        el.classList.toggle('loi', isNaN(n) && String(v).trim() !== '');
        if (isNaN(n)) { if (String(v).trim() !== '') return; v = ''; } else v = n;
      } else if (kieu === 'so-chon') v = Number(v);
      else if (kieu === 'tick') v = !!el.checked;
      app.datGiaTri(path, v);
      if (cfg.sauNhap) cfg.sauNhap(path, app);
      app.tinh();
      if (el.getAttribute('data-ve-lai')) app.veNhap();
      app.veKetQua();
      app.luu();
    }

    // ----- dự án -----
    app.luuDuAn = function () {
      var noiDung = { module: cfg.module, phienBan: cfg.phienBan, luuLuc: new Date().toISOString(), state: app.state };
      var ten = CC1.word ? CC1.word.tenFileAn(cfg.tenDuAn(app.state)) + cfg.duoiFile : 'du-an' + cfg.duoiFile;
      taiXuong(new Blob([JSON.stringify(noiDung)], { type: 'application/json' }), ten);
      app.datTrangThai('Đã lưu dự án ' + ten);
    };
    app.apDungDuAn = function (chuoi, tenFile) {
      var d;
      try { d = JSON.parse(chuoi); } catch (e) { window.alert('File không đọc được: ' + e.message); return false; }
      if (!d || d.module !== cfg.module || !d.state) { window.alert('File ' + tenFile + ' không phải dự án ' + cfg.ten + '.'); return false; }
      if (!window.confirm('Mở dự án ' + tenFile + (d.luuLuc ? ' (lưu ' + new Date(d.luuLuc).toLocaleString('vi-VN') + ')' : '') +
          '?\n\nThông số đang nhập được thay bằng số liệu trong file. Lưu dự án hiện tại trước nếu cần.')) return false;
      var s = cfg.macDinh();
      Object.keys(d.state).forEach(function (k) { s[k] = d.state[k]; });
      app.state = s;
      app.capNhat(true); app.ve();
      app.datTrangThai('Đã mở dự án ' + tenFile);
      return true;
    };
    var hanhDongGoc = {
      'toggle-nav': function () { document.body.classList.toggle('nav-open'); },
      'du-an-luu': function () { app.luuDuAn(); },
      'du-an-mo': function () { chonFile('.json,application/json').then(function (f) { app.apDungDuAn(f.chuoi, f.ten); }); },
      'du-an-moi': function () {
        if (!window.confirm('Tạo dự án mới? Thông số đang nhập trở về mặc định. Lưu dự án hiện tại trước nếu cần.')) return;
        app.state = cfg.macDinh(); app.capNhat(true); app.ve(); app.datTrangThai('Đã tạo dự án mới');
      },
      'xuat-tm': function () {
        if (!cfg.xuatThuyetMinh) return;
        if (CC1.giayPhep && CC1.giayPhep.khoaTinhToan) {
          app.datTrangThai('Giấy phép đã hết hạn: chỉ xem dự án, không xuất thuyết minh. Liên hệ CC1 để gia hạn.');
          return;
        }
        app.datTrangThai('Đang tạo thuyết minh…');
        cfg.xuatThuyetMinh(app).then(function (r) { taiXuong(r.blob, r.ten); app.datTrangThai('Đã xuất ' + r.ten); },
          function (e) { app.datTrangThai('Lỗi xuất thuyết minh: ' + e.message); window.alert('Không xuất được thuyết minh: ' + e.message); });
      },
      'them-dong': function (el) {
        var ds = el.getAttribute('data-ds'), mang = app.layGiaTri(ds);
        var moi = cfg.dongMoi && cfg.dongMoi[ds] ? cfg.dongMoi[ds](app) : (mang.length ? sao(mang[mang.length - 1]) : {});
        if (moi !== null) mang.push(moi);   // dongMoi trả null = đã tự chèn dòng
        app.capNhat(true);
      },
      'dang-xuat': function () {
        if (globalThis.mctDesktop && globalThis.mctDesktop.dangXuat && window.confirm('Đăng xuất khỏi tài khoản trên máy này?')) globalThis.mctDesktop.dangXuat();
      },
      'xoa-dong': function (el) {
        var ds = el.getAttribute('data-ds'), i = Number(el.getAttribute('data-i')), mang = app.layGiaTri(ds);
        if (mang.length <= 1) return;
        mang.splice(i, 1); app.capNhat(true);
      }
    };

    // Giấy phép (chỉ trong chương trình .exe, qua vỏ Electron): hiện người dùng / đơn vị ở thanh trên; hết hạn thì khoá xuất thuyết minh.
    // CC1.giayPhep còn dùng cho dấu tên ở chân trang thuyết minh (CC1.word).
    function nhanGiayPhep(gp) {
      CC1.giayPhep = gp || null;
      var el = $('#giay-phep'), nut = $('#nut-dang-xuat');
      if (nut) nut.hidden = !gp;
      if (!el) return;
      el.hidden = !gp;
      if (gp) {
        el.textContent = (gp.ten || gp.email || '') + (gp.donVi ? ' · ' + gp.donVi : '') + (gp.dungThu ? ' · DÙNG THỬ' : '') + (gp.khoaTinhToan ? ' · HẾT HẠN' : '');
        el.title = el.textContent;
        el.className = 'giay-phep' + (gp.khoaTinhToan ? ' het-han' : '');
      }
    }

    app.khoiDong = function () {
      var dt = globalThis.mctDesktop;
      if (dt && dt.giayPhep) {
        if (dt.onGiayPhep) dt.onGiayPhep(nhanGiayPhep);
        dt.giayPhep().then(nhanGiayPhep, function () { /* bỏ qua */ });
      }
      app.state = tai();
      app.tinh();
      document.addEventListener('input', khiNhap);
      document.addEventListener('change', khiNhap);
      document.addEventListener('click', function (e) {
        var nav = e.target.closest && e.target.closest('[data-trang]');
        if (nav) { app.chuyenTrang(nav.getAttribute('data-trang')); return; }
        var nut = e.target.closest && e.target.closest('[data-action]');
        if (!nut || nut.disabled) return;
        var ten = nut.getAttribute('data-action');
        var h = (cfg.hanhDong && cfg.hanhDong[ten]) || hanhDongGoc[ten];
        if (h) h(nut, app, e);
      });
      document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); app.luuDuAn(); }
      });
      var dau = (location.hash || '').replace('#', '');
      app.trang = cfg.trang[dau] ? dau : cfg.trangDau;
      app.ve();
      if (cfg.sauKhoiDong) cfg.sauKhoiDong(app);
      return app;
    };
    return app;
  }

  CC1.ui = { esc: esc, so: so, hienSoNhap: hienSoNhap, docSo: docSo, nhanKl: nhanKl, canhBao: canhBao, the: the, bang: bang,
    taiXuong: taiXuong, chonFile: chonFile, napScript: napScript };
  CC1.taoUngDung = taoUngDung;
})(globalThis.CC1 = globalThis.CC1 || {});
