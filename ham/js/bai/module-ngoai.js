// Bài "Tường vây" và "Kingpost" gộp vào luồng CC1 Hầm: lấy dự án của module riêng (file .tv.json / .kp.json, hoặc số liệu module
// đang lưu trên máy này), chạy LÕI TÍNH CỦA MODULE ngay trong CC1 Hầm (TV.calc.tinhTatCa, KP.calc.tinhUngDung – không tính lại công thức riêng)
// rồi giữ bản tóm tắt kết quả: vào Tổng hợp, 3D, thuyết minh Word (chương tóm tắt) và Excel (sheet + dòng ở "Tong hop").
//   HAM.moduleNgoai.tomTatTV(stateTV) / tomTatKP(stateKP) → bản tóm tắt (hàm thuần, cần lõi module đã nạp)
//   HAM.moduleNgoai.napLoi(loai) → Promise: nạp lõi tính module (trình duyệt / .exe) khi cần
// Chi tiết đầy đủ (từng cao độ, từng tổ hợp, nứt, chiều dài tính toán) vẫn ở thuyết minh riêng của module – chương này ghi rõ điều đó.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  function sao(o) { return JSON.parse(JSON.stringify(o)); }

  // giống tai() của nen-tang/ha-tang.js: gộp số liệu đã lưu vào trạng thái mặc định của module (gộp nông theo khoá cấp 1)
  function hopNhat(s, luu) {
    Object.keys(s).forEach(function (k) {
      if (luu[k] && typeof luu[k] === 'object' && !Array.isArray(luu[k]) && s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) Object.assign(s[k], luu[k]);
      else if (luu[k] !== undefined) s[k] = luu[k];
    });
    return s;
  }

  var LOAI = {
    tv: { module: 'tuong-vay', ten: 'Tường vây', duoi: '.tv.json', khoaLuu: 'tuong-vay.du-lieu.v1',
      loi: ['../tuong-vay/js/data/vat-lieu.js', '../tuong-vay/js/mac-dinh.js', '../tuong-vay/js/calc/vat-lieu.js', '../tuong-vay/js/calc/thep.js',
        '../tuong-vay/js/calc/nut.js', '../tuong-vay/js/calc/tinh-tat-ca.js'],
      co: function () { return !!(globalThis.TV && TV.macDinh && TV.calc && TV.calc.tinhTatCa && TV.calc.nutMotMatCat); } },
    kp: { module: 'kingpost', ten: 'Kingpost', duoi: '.kp.json', khoaLuu: 'kingpost.du-lieu.v1',
      loi: ['../mong-cau-thap/js/data/bang-tra.js', '../mong-cau-thap/js/data/mau-dia-chat.js', '../mong-cau-thap/js/calc/dia-chat.js',
        '../kingpost/js/data/he-so-phi-e.js', '../kingpost/js/data/thep.js', '../kingpost/js/mac-dinh.js', '../kingpost/js/calc/on-dinh.js',
        '../kingpost/js/calc/tiet-dien.js', '../kingpost/js/calc/vat-lieu.js', '../kingpost/js/calc/kiem-tra.js', '../kingpost/js/calc/chieu-dai.js',
        '../kingpost/js/calc/tinh-tat-ca.js', '../kingpost/js/calc/etabs-nhap.js', '../kingpost/js/calc/dung-trang-thai.js', '../kingpost/js/calc/tinh-ung-dung.js'],
      co: function () { return !!(globalThis.KP && KP.macDinhUngDung && KP.calc && KP.calc.tinhUngDung && globalThis.MCT && MCT.calc && MCT.calc.tinhDiaChat); } }
  };

  function napLoi(loai) {
    var L = LOAI[loai];
    if (L.co()) return Promise.resolve();
    var nap = (CC1.ui && CC1.ui.napScript) || function () { return Promise.reject(new Error('Không nạp được lõi tính module.')); };
    return L.loi.reduce(function (p, src) { return p.then(function () { return nap(src); }); }, Promise.resolve()).then(function () {
      if (!L.co()) throw new Error('Không nạp được lõi tính module ' + L.ten + '.');
    });
  }

  function lonNhat(o) { return o && num(o.v) ? { v: o.v, z: o.z } : null; }
  // ---- Tường vây: TV.calc.tinhTatCa trên trạng thái module ----
  function tomTatTV(luu) {
    var s = hopNhat(sao(TV.macDinh), luu || {});
    var kq = TV.calc.tinhTatCa(s, { rows: s.soLieu.rows, etabsN: s.soLieu.etabsN });
    var t = s.tinh, tu = s.tuong, ra = {
      loai: 'tv', ten: s.duAn.ten || '', tuong: { ten: tu.ten, b: tu.b, h: tu.h, abv: tu.abv, cotDinh: tu.cotDinh, cotDay: tu.cotDay },
      vatLieu: { macBT: s.vatLieu.macBT, macThep: s.vatLieu.macThep, heSo: s.vatLieu.heSo }, cheDo: kq.cheDo || s.cheDo,
      aNgan: t.aNgan, aDai: t.aDai, nVuotTai: t.nVuotTai, nguonPlaxis: s.soLieu.nguonPlaxis || '', nguonEtabs: s.soLieu.nguonEtabs || '',
      thep: { ngoai: (s.thep.ngoai || []).map(function (d, i) { var v = kq.vung && kq.vung.ngoai[i] || {}; return { z: d.z, l1: d.l1, l2: d.l2, M: v.M, Q: v.Q }; }),
        trong: (s.thep.trong || []).map(function (d, i) { var v = kq.vung && kq.vung.trong[i] || {}; return { z: d.z, l1: d.l1, l2: d.l2, M: v.M, Q: v.Q }; }) },
      loi: (kq.loi || []).slice(), canhBao: (kq.canhBao || []).slice(0, 8)
    };
    if (!kq.loi.length && !kq.dong.length) ra.loi.push('dự án Tường vây chưa có nội lực PLAXIS');
    if (ra.loi.length) return ra;
    var m = kq.tom;
    ra.soDong = m.soDong;
    ra.tom = { uonNgoai: lonNhat(m.uonNgoai), uonTrong: lonNhat(m.uonTrong), cat: lonNhat(m.cat), daiNen: lonNhat(m.daiNen),
      nutNgoai: lonNhat(m.nutNgoai), nutTrong: lonNhat(m.nutTrong), khongDatUon: m.khongDatUon, khongDatCat: m.khongDatCat, khongDatNut: m.khongDatNut, dat: m.dat };
    // nứt dài hạn lớn nhất / [a_dài] (module đánh giá cả hai; tóm tắt của module chỉ ghi ngắn hạn)
    var dai = null;
    kq.dong.forEach(function (o) {
      [o.nutNgoai, o.nutTrong].forEach(function (n) { if (n && !n.khongNut && num(n.aDai) && (!dai || n.aDai / t.aDai > dai.v)) dai = { v: n.aDai / t.aDai, z: o.z }; });
    });
    ra.tom.nutDai = dai;
    // biểu đồ thu gọn cho 3D (≤ 60 điểm)
    var buoc = Math.max(1, Math.ceil(kq.dong.length / 60));
    ra.dong = kq.dong.filter(function (o, i) { return i % buoc === 0; }).map(function (o) {
      return { z: o.z, uN: o.tyUonNgoai, uT: o.tyUonTrong, c: o.tyCat, nN: o.nutNgoai && !o.nutNgoai.khongNut ? o.nutNgoai.aNgan / t.aNgan : 0, nT: o.nutTrong && !o.nutTrong.khongNut ? o.nutTrong.aNgan / t.aNgan : 0 };
    });
    return ra;
  }

  // ---- Kingpost: KP.calc.tinhUngDung trên trạng thái module ----
  function tomTatKP(luu) {
    var s = hopNhat(KP.macDinhUngDung(), luu || {});
    var k = KP.calc.tinhUngDung(s);
    var ra = { loai: 'kp', ten: s.duAn.ten || '', cheDo: s.tinhToan && s.tinhToan.cheDo, mac: s.vatLieu && s.vatLieu.mac,
      fileMoHinh: s.etabs && s.etabs.ketQua && s.etabs.ketQua.fileMoHinh || '', layLuc: s.etabs && s.etabs.layLuc || '',
      loi: (k.loi || []).slice(), canhBao: (k.canhBao || []).slice(0, 8) };
    if (ra.loi.length || !k.r) { if (!ra.loi.length) ra.loi.push('dự án Kingpost chưa tính được'); return ra; }
    var r = k.r;
    ra.soDoan = r.dong.length; ra.soKhongDat = r.soKhongDat;
    ra.max = {};
    ['ktBen', 'ktOd', 'ktCat', 'ktDoManh'].forEach(function (x) { var m = r.max[x]; ra.max[x] = m ? { v: m.giaTri, label: m.label, giaiDoan: m.giaiDoan, story: m.story } : null; });
    ra.tongHop = r.tongHop.slice(0, 300).map(function (t) {
      return { giaiDoan: t.giaiDoan, story: t.story, label: t.label, tietDien: t.tietDien, P: t.P, M2: t.M2, M3: t.M3, ktBen: t.ktBen, ktOd: t.ktOd, ktCat: t.ktCat, ktDoManh: t.ktDoManh, ktMax: t.ktMax, dat: t.dat };
    });
    ra.catBot = r.tongHop.length > 300 ? r.tongHop.length - 300 : 0;
    return ra;
  }

  // ---- bài trong CC1 Hầm ----
  var KT_TV = [['uonNgoai', 'M', 'Thép chịu uốn mặt ngoài: M / [M]'], ['uonTrong', 'M', 'Thép chịu uốn mặt trong: M / [M]'], ['cat', 'Q', 'Chịu cắt: Q / [Q]'],
    ['daiNen', 'Qmax', 'Dải nén giữa vết nứt nghiêng: Q / Qmax'], ['nutNgoai', 'acrc', 'Nứt ngắn hạn mặt ngoài: acrc / [acrc]'], ['nutTrong', 'acrc', 'Nứt ngắn hạn mặt trong: acrc / [acrc]'],
    ['nutDai', 'acrc,l', 'Nứt dài hạn: acrc,l / [acrc,l]']];
  var KT_KP = [['ktBen', 'Bền', 'Bền (nén – uốn)'], ['ktOd', 'Ổn định', 'Ổn định tổng thể'], ['ktCat', 'Cắt', 'Chịu cắt'], ['ktDoManh', 'λ', 'Độ mảnh']];

  function dsKiemTra(kq) {
    if (!kq || kq.loi.length) return [];
    if (kq.loai === 'tv') return KT_TV.filter(function (x) { return kq.tom[x[0]]; }).map(function (x) {
      var m = kq.tom[x[0]]; return { k: x[0], ma: x[1], ten: x[2] + ' (z = ' + m.z + ' m)', v: m.v, dat: m.v <= 1 };
    });
    return KT_KP.filter(function (x) { return kq.max[x[0]]; }).map(function (x) {
      var m = kq.max[x[0]]; return { k: x[0], ma: x[1], ten: x[2] + ' – ' + m.label + ' ' + (m.story || '') + ', ' + (m.giaiDoan || ''), v: m.v, dat: m.v < 1 };
    });
  }

  function taoBai(loai, id, tenBai, chuong) {
    var L = LOAI[loai];
    function tinh(st) {
      st = st || {};
      if (!st.ketQua) return { loi: ['chưa lấy kết quả module ' + L.ten + ' (mở file ' + L.duoi + ' hoặc lấy số liệu module trên máy này)'], chuaNap: true };
      var kq = sao(st.ketQua);
      kq.loi = kq.loi || []; kq.kiemTra = dsKiemTra(kq);
      kq.dat = !kq.loi.length && kq.kiemTra.length > 0 && kq.kiemTra.every(function (x) { return x.dat; }) && (loai === 'kp' ? !kq.soKhongDat : kq.tom.dat !== false);
      return kq;
    }
    function nhanTrangThai(a, luu, nguon) {
      return napLoi(loai).then(function () {
        var st = a.state.bai[id];
        st.ketQua = loai === 'tv' ? tomTatTV(luu) : tomTatKP(luu);
        st.nguon = nguon; st.layLuc = new Date().toISOString();
        a.capNhat(true);
      }).catch(function (e) { window.alert(e.message); });
    }
    var hanhDong = {};
    hanhDong[id + '-mo-file'] = function (el, a) {
      U().chonFile(L.duoi + ',.json,application/json').then(function (f) {
        var d; try { d = JSON.parse(f.chuoi); } catch (e) { window.alert('File ' + f.ten + ' không đọc được (không phải JSON).'); return; }
        if (!d || d.module !== L.module || !d.state) { window.alert('File ' + f.ten + ' không phải dự án ' + L.ten + ' (' + L.duoi + ').'); return; }
        nhanTrangThai(a, d.state, 'file ' + f.ten + (d.luuLuc ? ' (lưu ' + d.luuLuc.slice(0, 10) + ')' : ''));
      });
    };
    hanhDong[id + '-lay-may'] = function (el, a) {
      var raw = null; try { raw = localStorage.getItem(L.khoaLuu); } catch (e) { /* chặn lưu trữ */ }
      if (!raw) { window.alert('Chưa có số liệu module ' + L.ten + ' trên máy này: mở module ' + L.ten + ', nhập / lấy số liệu rồi quay lại.'); return; }
      var d; try { d = JSON.parse(raw); } catch (e) { window.alert('Số liệu module ' + L.ten + ' trên máy này bị hỏng.'); return; }
      nhanTrangThai(a, d, 'số liệu module ' + L.ten + ' trên máy này');
    };
    hanhDong[id + '-xoa'] = function (el, a) { var st = a.state.bai[id]; st.ketQua = null; st.nguon = ''; st.layLuc = ''; a.capNhat(true); };

    return {
      id: id, ten: tenBai, chuong: chuong, loaiModule: loai,
      macDinh: function () { return { ketQua: null, nguon: '', layLuc: '' }; },
      tinh: tinh,
      trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
      tomTat: function (st, kq) {
        return (kq.kiemTra || []).map(function (x) { return { gh: false, mc: L.ten, ma: x.ma, ten: x.ten, fs: x.v, fsYc: 1, dat: x.dat }; });
      },
      trang: {
        nhap: function (a, ctx) {
          var st = ctx.st || {}, e = U().esc;
          return U().the('Kết quả module ' + L.ten,
            '<p>Bước này dùng <strong>lõi tính của module ' + L.ten + '</strong> chạy ngay trong CC1 Hầm. Nhập số liệu, lấy nội lực (' + (loai === 'tv' ? 'PLAXIS, ETABS' : 'ETABS') + ') ở module ' + L.ten + ', rồi lấy dự án vào đây; mỗi lần sửa ở module thì lấy lại.</p>' +
            '<p class="hang-nut"><button type="button" class="btn" data-action="' + id + '-lay-may">Lấy số liệu module ' + L.ten + ' trên máy này</button>' +
            '<button type="button" class="btn btn-ghost" data-action="' + id + '-mo-file">Mở file dự án (' + L.duoi + ')…</button>' +
            '<a class="btn btn-ghost" href="../' + L.module + '/index.html" target="_blank" rel="noopener" data-action="mo-module-rieng" data-id="' + L.module + '">Mở module ' + L.ten + ' ↗</a>' +
            (st.ketQua ? '<button type="button" class="btn btn-ghost" data-action="' + id + '-xoa">Bỏ kết quả đã lấy</button>' : '') + '</p>' +
            (st.ketQua ? '<p class="hint">Đã lấy từ ' + e(st.nguon || '') + (st.layLuc ? ' lúc ' + e(new Date(st.layLuc).toLocaleString('vi-VN')) : '') + (st.ketQua.ten ? ' – dự án "' + e(st.ketQua.ten) + '"' : '') + '.</p>' : ''));
        },
        ketQua: function (a, ctx) {
          var kq = ctx.kq, f = U().so, e = U().esc;
          if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
          var cb = (kq.canhBao || []).length ? U().canhBao('warn', 'Cảnh báo của module: ' + kq.canhBao.map(e).join(' · ')) : '';
          var bang = U().the('Tổng hợp kiểm tra (giá trị lớn nhất)', U().bang(['Kiểm tra', 'Hệ số sử dụng', 'Kết luận'], kq.kiemTra.map(function (x) {
            return [e(x.ten), f(x.v, 3), U().nhanKl(x.dat)];
          }), { lop: 'tbl-kq', canhTrai: [0] }));
          if (kq.loai === 'tv') {
            return cb + bang + U().the('Tường và cốt thép', '<p>' + e(kq.tuong.ten || '') + ': b × h = ' + f(kq.tuong.b, 0) + ' × ' + f(kq.tuong.h, 0) + ' mm, ' + e(kq.vatLieu.macBT) + ', ' + e(kq.vatLieu.macThep) +
              ' (chế độ ' + (kq.cheDo === 'excel' ? 'như Excel cũ' : 'TCVN 5574:2018') + '); ' + kq.soDong + ' cao độ nội lực PLAXIS; [acrc] = ' + f(kq.aNgan, 2) + ' / ' + f(kq.aDai, 2) + ' mm (ngắn / dài hạn).</p>' +
              U().bang(['Mặt', 'Từ cao độ (m)', 'Thép', '[M] (kN·m/m)', '[Q] (kN/m)'], [].concat(
                kq.thep.ngoai.map(function (d) { return ['Ngoài', f(d.z, 2), e(d.l1 + (d.l2 ? ' + ' + d.l2 : '')), num(d.M) ? f(d.M, 1) : '–', num(d.Q) ? f(d.Q, 1) : '–']; }),
                kq.thep.trong.map(function (d) { return ['Trong', f(d.z, 2), e(d.l1 + (d.l2 ? ' + ' + d.l2 : '')), num(d.M) ? f(d.M, 1) : '–', num(d.Q) ? f(d.Q, 1) : '–']; })), { canhTrai: [0, 2] }));
          }
          var xau = kq.tongHop.slice().sort(function (x, y) { return y.ktMax - x.ktMax; }).slice(0, 15);
          return cb + bang + U().the('Các đoạn kingpost bất lợi nhất (' + kq.tongHop.length + ' đoạn theo giai đoạn, ' + kq.soKhongDat + ' không đạt)',
            U().bang(['Cây', 'Story', 'Giai đoạn', 'Tiết diện', 'P (kN)', 'Bền', 'Ổn định', 'Cắt', 'Độ mảnh', 'Kết luận'], xau.map(function (t) {
              return [e(t.label), e(t.story || ''), e(t.giaiDoan || ''), e(t.tietDien || ''), f(t.P, 1), f(t.ktBen, 3), f(t.ktOd, 3), f(t.ktCat, 3), f(t.ktDoManh, 3), U().nhanKl(t.dat)];
            }), { lop: 'tbl-kq', canhTrai: [0, 1, 2, 3] }));
        }
      },
      hanhDong: hanhDong,
      chuongWord: function (st, kq, o) { return wordModule(L, st, kq, o, chuong); },
      hinhPng: function () { return Promise.resolve({}); },
      excel: function (wb, EJ, st, kq) { return sheetModule(wb, L, st, kq); }
    };
  }

  function wordModule(L, st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    if (kq.loai === 'tv') {
      ra.push(w.doan('Tường vây ' + (kq.tuong.ten || '') + ': dải tính b = ' + f(kq.tuong.b, 0) + ' mm, chiều dày h = ' + f(kq.tuong.h, 0) + ' mm, bê tông ' + kq.vatLieu.macBT + ', cốt thép ' + kq.vatLieu.macThep +
        '. Nội lực M, Q, N bao các giai đoạn đào lấy từ PLAXIS 2D' + (kq.nguonEtabs ? ', lực dọc từ ETABS' : '') + ' (' + kq.soDong + ' cao độ). Kiểm tra thép chịu uốn, chịu cắt và bề rộng vết nứt theo TCVN 5574:2018' +
        (kq.cheDo === 'excel' ? ' (chế độ "như Excel cũ" để đối chiếu hồ sơ)' : '') + '; giới hạn [acrc] = ' + kq.aNgan + ' mm (ngắn hạn), ' + kq.aDai + ' mm (dài hạn).'));
    } else {
      ra.push(w.doan('Kingpost thép hình đỡ hệ giằng, mác thép ' + (kq.mac || '') + '. Nội lực lấy từ mô hình ETABS' + (kq.fileMoHinh ? ' (' + kq.fileMoHinh + ')' : '') +
        '; kiểm tra bền, ổn định tổng thể, chịu cắt và độ mảnh theo TCVN 5575:2024, chiều dài tính toán đoạn ngàm trong đất theo TCVN 10304:2025 Phụ lục A, cho ' + kq.tongHop.length + ' đoạn (cây × giai đoạn đào).'));
    }
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Tổng hợp kiểm tra ' + L.ten.toLowerCase() + ' (giá trị bất lợi nhất)'));
    ra.push(w.bangDayDu(['Kiểm tra', 'Hệ số sử dụng', 'Kết luận'], kq.kiemTra.map(function (x) { return [x.ten, f(x.v, 3), x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT']; }), [6200, 1600, 1538], { canhTrai: [0], co: 20 }));
    if (kq.loai === 'kp' && kq.soKhongDat) ra.push(w.doan('Có ' + kq.soKhongDat + ' đoạn kingpost không đạt – xem thuyết minh module Kingpost.', { color: 'C00000', bold: true }));
    ra.push(w.doan(L.ten + ': ' + (kq.dat ? 'ĐẠT' : 'KHÔNG ĐẠT') + '. Kết quả chi tiết theo ' + (kq.loai === 'tv' ? 'từng cao độ (mô men, lực cắt, nứt hai mặt tường)' : 'từng cây, giai đoạn và tổ hợp tải trọng') +
      ' trình bày trong thuyết minh riêng của module ' + L.ten + ' (cùng số liệu' + (st.nguon ? ': ' + st.nguon : '') + ').', { bold: true }));
    return ra;
  }

  function sheetModule(wb, L, st, kq) {
    var ten = L.ten === 'Kingpost' ? 'Kingpost' : 'Tuong vay', ws = wb.addWorksheet(ten), S = "'" + ten + "'!";
    [70, 16, 12, 16].forEach(function (w, j) { ws.getColumn(j + 1).width = w; });
    ws.getCell('A1').value = 'KẾT QUẢ MODULE ' + L.ten.toUpperCase() + ' (lõi tính module, chạy trong CC1 Hầm)'; ws.getCell('A1').font = { bold: true, size: 13 };
    ws.getCell('A2').value = 'Nguồn: ' + (st && st.nguon || '–') + '. Hệ số sử dụng là giá trị lớn nhất module tính được (chữ xanh); tính chi tiết ở Excel / thuyết minh của module.'; ws.getCell('A2').font = { italic: true };
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu: ' + (kq ? kq.loi.join('; ') : ''); return []; }
    ['Kiểm tra', 'Hệ số sử dụng', 'Giới hạn', 'Kết luận'].forEach(function (t, j) { var c = ws.getCell(4, j + 1); c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E79' } }; });
    var ra = [];
    kq.kiemTra.forEach(function (x, i) {
      var r = 5 + i, nhoHon = kq.loai === 'kp' ? '<' : '<=';
      ws.getCell(r, 1).value = x.ten;
      var c = ws.getCell(r, 2); c.value = x.v; c.numFmt = '0.000'; c.font = { color: { argb: 'FF0000FF' } };
      ws.getCell(r, 3).value = 1; ws.getCell(r, 3).numFmt = '0.00';
      ws.getCell(r, 4).value = { formula: 'IF(B' + r + nhoHon + 'C' + r + ',"ĐẠT","KHÔNG ĐẠT")' }; ws.getCell(r, 4).font = { bold: true };
      ra.push({ gh: false, mc: L.ten, ma: x.ma, ten: x.ten, fs: S + 'B' + r, fsYc: S + 'C' + r, dat: S + 'D' + r });
    });
    if (kq.loai === 'kp') {
      var r0 = 7 + kq.kiemTra.length;
      ws.getCell(r0, 1).value = 'TỪNG ĐOẠN KINGPOST (cây × giai đoạn)'; ws.getCell(r0, 1).font = { bold: true };
      var cot = ['Cây', 'Story', 'Giai đoạn', 'Tiết diện', 'P (kN)', 'M2 (kN·m)', 'M3 (kN·m)', 'Bền', 'Ổn định', 'Cắt', 'Độ mảnh', 'Lớn nhất', 'Kết luận'];
      cot.forEach(function (t, j) { ws.getCell(r0 + 1, j + 1).value = t; ws.getCell(r0 + 1, j + 1).font = { bold: true }; });
      kq.tongHop.forEach(function (t, i) {
        var r = r0 + 2 + i, v = [t.label, t.story, t.giaiDoan, t.tietDien, t.P, t.M2, t.M3, t.ktBen, t.ktOd, t.ktCat, t.ktDoManh];
        v.forEach(function (x, j) { var c = ws.getCell(r, j + 1); c.value = x === undefined ? null : x; if (j >= 4) c.numFmt = j >= 7 ? '0.000' : '0.0'; });
        ws.getCell(r, 12).value = { formula: 'MAX(H' + r + ':K' + r + ')' }; ws.getCell(r, 12).numFmt = '0.000';
        ws.getCell(r, 13).value = { formula: 'IF(L' + r + '<1,"ĐẠT","KHÔNG ĐẠT")' };
      });
    }
    return ra;
  }

  HAM.moduleNgoai = { tomTatTV: tomTatTV, tomTatKP: tomTatKP, napLoi: napLoi, hopNhat: hopNhat, LOAI: LOAI };
  HAM.bai['tuong-vay'] = taoBai('tv', 'tuong-vay', 'Tường vây (module Tường vây)', 'KIỂM TRA TƯỜNG VÂY (THÉP, CẮT, NỨT – MODULE TƯỜNG VÂY)');
  HAM.bai['kingpost'] = taoBai('kp', 'kingpost', 'Kingpost (module Kingpost)', 'KIỂM TRA KINGPOST (BỀN, ỔN ĐỊNH, CẮT, ĐỘ MẢNH – MODULE KINGPOST)');
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
