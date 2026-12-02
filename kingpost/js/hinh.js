// Kho hình minh hoạ thuyết minh kingpost (ảnh chụp mô hình ETABS, biểu đồ nội lực…): nhị phân lưu trong IndexedDB của trình duyệt / chương trình,
// thông tin (id, mục, chú thích, kích thước) nằm trong trạng thái dự án (state.thuyetMinh.hinh).
//   KP.hinh.them(blob|Uint8Array, kieu?) → Promise<{id, w, h, dinhDang}>   (ảnh quá lớn tự thu nhỏ ≤ 2000 px)
//   KP.hinh.nap(ids)  → Promise  : nạp ảnh vào bộ nhớ (cho hình thu nhỏ trong app)   KP.hinh.url(id) → blob: URL | ''
//   KP.hinh.duLieu(ids) → Promise<{id: {data: Uint8Array, w, h, dinhDang}}>   dùng khi xuất Word
//   KP.hinh.xoa(id), KP.hinh.xoaHet()
// Nếu trình duyệt chặn IndexedDB thì giữ tạm trong bộ nhớ (mất khi đóng).
(function (KP) {
  'use strict';
  var TEN_DB = 'kingpost-hinh', TEN_KHO = 'hinh', TOI_DA = 2000;
  var bo = {};          // id → { blob, w, h, dinhDang }
  var urls = {};        // id → blob:
  var dbHua = null;

  function moDb() {
    if (dbHua) return dbHua;
    dbHua = new Promise(function (ok, loi) {
      try {
        var rq = globalThis.indexedDB.open(TEN_DB, 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore(TEN_KHO); };
        rq.onsuccess = function () { ok(rq.result); };
        rq.onerror = function () { loi(rq.error); };
      } catch (e) { loi(e); }
    }).catch(function () { return null; });
    return dbHua;
  }
  function chay(che, fn) {
    return moDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (ok) {
        try {
          var tx = db.transaction(TEN_KHO, che), st = tx.objectStore(TEN_KHO), r = fn(st);
          tx.oncomplete = function () { ok(r && r.result !== undefined ? r.result : null); };
          tx.onerror = tx.onabort = function () { ok(null); };
        } catch (e) { ok(null); }
      });
    });
  }

  function giaiMa(blob) {
    return new Promise(function (ok, loi) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { ok({ im: im, u: u }); };
      im.onerror = function () { URL.revokeObjectURL(u); loi(new Error('Không đọc được ảnh (chỉ nhận PNG, JPG).')); };
      im.src = u;
    });
  }
  function nenThanhBlob(canvas, kieu, chatLuong) { return new Promise(function (ok) { canvas.toBlob(ok, kieu, chatLuong); }); }

  // Đọc kích thước; nếu quá lớn thì thu nhỏ (giữ PNG khi nhỏ, chuyển JPEG khi lớn để file Word không phình)
  function xuLy(blob) {
    return giaiMa(blob).then(function (g) {
      var w = g.im.naturalWidth, h = g.im.naturalHeight, dinh = /jpe?g/i.test(blob.type) ? 'jpg' : 'png';
      if (w <= TOI_DA && h <= TOI_DA && blob.size < 2.5 * 1024 * 1024) { URL.revokeObjectURL(g.u); return { blob: blob, w: w, h: h, dinhDang: dinh }; }
      var tl = Math.min(1, TOI_DA / Math.max(w, h)), cw = Math.round(w * tl), ch = Math.round(h * tl);
      var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cw, ch); cx.drawImage(g.im, 0, 0, cw, ch);
      URL.revokeObjectURL(g.u);
      return nenThanhBlob(cv, 'image/jpeg', 0.88).then(function (b) { return { blob: b, w: cw, h: ch, dinhDang: 'jpg' }; });
    });
  }

  function them(nguon, kieu) {
    var blob = nguon instanceof Blob ? nguon : new Blob([nguon], { type: kieu || 'image/png' });
    return xuLy(blob).then(function (r) {
      var id = 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      bo[id] = r;
      return chay('readwrite', function (st) { return st.put({ blob: r.blob, w: r.w, h: r.h, dinhDang: r.dinhDang }, id); }).then(function () {
        return { id: id, w: r.w, h: r.h, dinhDang: r.dinhDang };
      });
    });
  }

  function nap(ids) {
    var can = (ids || []).filter(function (id) { return !bo[id]; });
    return Promise.all(can.map(function (id) {
      return chay('readonly', function (st) { return st.get(id); }).then(function (v) { if (v && v.blob) bo[id] = v; });
    }));
  }
  function url(id) {
    if (!bo[id]) return '';
    if (!urls[id]) urls[id] = URL.createObjectURL(bo[id].blob);
    return urls[id];
  }
  function duLieu(ids) {
    return nap(ids).then(function () {
      return Promise.all((ids || []).filter(function (id) { return bo[id]; }).map(function (id) {
        return new Promise(function (ok, loi) {
          var fr = new FileReader();
          fr.onload = function () { ok([id, { data: new Uint8Array(fr.result), w: bo[id].w, h: bo[id].h, dinhDang: bo[id].dinhDang }]); };
          fr.onerror = function () { loi(fr.error); };
          fr.readAsArrayBuffer(bo[id].blob);
        });
      })).then(function (ds) { var m = {}; ds.forEach(function (d) { m[d[0]] = d[1]; }); return m; });
    });
  }
  function xoa(id) {
    delete bo[id];
    if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
    return chay('readwrite', function (st) { return st.delete(id); });
  }
  function xoaHet() {
    Object.keys(urls).forEach(function (id) { URL.revokeObjectURL(urls[id]); });
    bo = {}; urls = {};
    return chay('readwrite', function (st) { return st.clear(); });
  }

  KP.hinh = { them: them, nap: nap, url: url, duLieu: duLieu, xoa: xoa, xoaHet: xoaHet };
})(globalThis.KP = globalThis.KP || {});
