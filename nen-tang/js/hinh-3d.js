/* CC1 – bộ vẽ 3D dùng chung (three.js r160, chạy offline từ nen-tang/vendor).
 *
 * Cảnh = danh sách "khối" mô tả bằng số liệu thuần (không phụ thuộc three):
 *   { loai:'hop',   tam:[x,y,z], kt:[dx,dy,dz] }                         hộp theo trục tổng thể
 *   { loai:'thanh', a:[x,y,z], b:[x,y,z], tiet:{kieu:'H'|'chuNhat'|'tron'|'ong', H,B,tw,tf,D,t} (m), goc (độ) }
 *   { loai:'tam',   diem:[[x,y,z],...] }                                 tấm phẳng (đa giác lồi)
 *   { loai:'tru',   a, b, D }                                            trụ tròn (cọc)
 *   { loai:'duong', diem:[[x,y,z],...] }                                 đường gấp khúc
 *   { loai:'lang',  day:[[x,y],...], z0, z1 }                            lăng trụ đứng đáy đa giác (đài móng)
 *   { loai:'chu',   vt:[x,y,z], text, co }                               nhãn chữ
 * Thuộc tính chung: id, ten, info (chuỗi hoặc mảng dòng), lop, mau ('#rrggbb'),
 *   giaTri (hệ số sử dụng → màu theo thang), trongSuot (0..1 = độ đục), vien (true: vẽ cạnh).
 * Trục kỹ thuật: x, y mặt bằng; z hướng lên (cao độ, m). three dùng y hướng lên: (x,y,z) → (x, z, −y).
 *
 * CC1.hinh3d.tao(el, canh, tuyChon) → { capNhat(canh), nhin(huong), chon(id), huy() }
 *   canh = { khoi:[...], lop:[{id,ten,hien}], thang:{ten,max}|null, tieuDe, khoa }
 *     khoa: chuỗi nhận dạng hình học – đổi khoa thì camera tự vừa khung lại, giữ khoa thì giữ góc nhìn khi cập nhật màu / số liệu.
 *     vungNhin: {min:[x,y,z], max:[x,y,z]} – vùng camera vừa khung lúc đầu và khi bấm 3D / Trên / Trước / Bên (nút "Vừa khung" xem toàn bộ).
 *   khối có mo:{trang,nhan} → khung thông tin hiện nút data-trang (ứng dụng tự chuyển trang).
 *   tuyChon = { cao (px, mặc định 440), khiChon(khoi) }
 */
(function (g) {
  'use strict';
  var CC1 = g.CC1 = g.CC1 || {};
  var DUONG_DAN_THREE = '../nen-tang/vendor/three-0.160.1.min.js';

  // ---------------- Hàm thuần (thử được bằng Node) ----------------
  var MOC_MAU = [[0, '#1f8a4c'], [0.6, '#7cb342'], [0.85, '#f2c12e'], [1.0, '#f08c00']];
  var MAU_VUOT = '#c4300b';
  var MAU_CHUA_CO = '#9aa5b1';

  function hex2rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb2hex(c) { return '#' + c.map(function (v) { var s = Math.round(v).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }

  /** Màu theo hệ số sử dụng: xanh (thấp) → vàng → cam (≤ 1) → đỏ (> 1). Không có số → xám. */
  function mauTheoHeSo(v) {
    if (typeof v !== 'number' || !isFinite(v)) return MAU_CHUA_CO;
    if (v > 1 + 1e-9) return MAU_VUOT;
    if (v <= 0) return MOC_MAU[0][1];
    for (var i = 1; i < MOC_MAU.length; i++) {
      if (v <= MOC_MAU[i][0]) {
        var a = MOC_MAU[i - 1], b = MOC_MAU[i], t = (v - a[0]) / (b[0] - a[0]);
        var ca = hex2rgb(a[1]), cb = hex2rgb(b[1]);
        return rgb2hex([0, 1, 2].map(function (k) { return ca[k] + (cb[k] - ca[k]) * t; }));
      }
    }
    return MOC_MAU[MOC_MAU.length - 1][1];
  }

  function cacDiem(k) {
    switch (k.loai) {
      case 'hop': return [0, 1].reduce(function (ds, i) {
        return ds.concat([0, 1].reduce(function (d2, j) {
          return d2.concat([0, 1].map(function (m) {
            return [k.tam[0] + (i - 0.5) * k.kt[0], k.tam[1] + (j - 0.5) * k.kt[1], k.tam[2] + (m - 0.5) * k.kt[2]];
          }));
        }, []));
      }, []);
      case 'thanh': case 'tru': return [k.a, k.b];
      case 'tam': case 'duong': return k.diem || [];
      case 'lang': return (k.day || []).reduce(function (ds, p) { return ds.concat([[p[0], p[1], k.z0], [p[0], p[1], k.z1]]); }, []);
      case 'chu': return [k.vt];
      default: return [];
    }
  }

  /** Hộp bao (toạ độ kỹ thuật) của các khối hợp lệ; null nếu rỗng. */
  function hopBao(khoi) {
    var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity], co = false;
    (khoi || []).forEach(function (k) {
      if (k.loai === 'chu') return;
      cacDiem(k).forEach(function (p) {
        if (!p || !p.every(function (v) { return typeof v === 'number' && isFinite(v); })) return;
        co = true;
        for (var i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); }
      });
    });
    return co ? { min: mn, max: mx } : null;
  }

  function tru3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cheo(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dai(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function don(a) { var l = dai(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  /** Trục địa phương của thanh theo quy ước ETABS: 1 dọc thanh; 2 hướng lên (thanh đứng: theo X), xoay góc goc quanh 1. */
  function trucThanh(a, b, goc) {
    var e1 = don(tru3(b, a));
    var dung = Math.abs(e1[2]) > 0.999;
    var e2 = dung ? [1, 0, 0] : don(cheo(cheo(e1, [0, 0, 1]), e1));
    if (dung) e2 = don(tru3(e2, e1.map(function (v) { return v * (e1[0]); })));
    var e3 = cheo(e1, e2);
    var r = (goc || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    var e2r = [0, 1, 2].map(function (i) { return c * e2[i] + s * e3[i]; });
    var e3r = [0, 1, 2].map(function (i) { return -s * e2[i] + c * e3[i]; });
    return { e1: e1, e2: e2r, e3: e3r, L: dai(tru3(b, a)) };
  }

  /** Các hộp con (theo trục địa phương: [dài, dọc trục 2, dọc trục 3, lệch 2]) tạo nên tiết diện. */
  function hopTietDien(tiet) {
    var t = tiet || {};
    if (t.kieu === 'H' && t.H > 0 && t.B > 0) {
      var tf = t.tf > 0 ? t.tf : t.H * 0.06, tw = t.tw > 0 ? t.tw : t.B * 0.04;
      return [
        { h2: tf, h3: t.B, lech2: (t.H - tf) / 2 },
        { h2: tf, h3: t.B, lech2: -(t.H - tf) / 2 },
        { h2: Math.max(t.H - 2 * tf, tf), h3: tw, lech2: 0 }
      ];
    }
    if (t.kieu === 'chuNhat' && t.H > 0 && t.B > 0) return [{ h2: t.H, h3: t.B, lech2: 0 }];
    return null; // tròn / ống / không rõ → vẽ trụ
  }

  function thongTin(k) {
    if (Array.isArray(k.info)) return k.info.filter(Boolean);
    return k.info ? String(k.info).split('\n') : [];
  }

  // ---------------- Phần vẽ (cần trình duyệt + three) ----------------
  var daChenCss = false;
  function chenCss() {
    if (daChenCss || typeof document === 'undefined') return;
    daChenCss = true;
    var st = document.createElement('style');
    st.textContent = [
      '.h3d{position:relative;border:1px solid var(--line-strong,#c9d0cb);border-radius:8px;background:#fff;overflow:hidden;margin:8px 0}',
      '.h3d-cu{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;padding:6px 8px;border-bottom:1px solid var(--line,#e2e6e3);background:var(--th-soft,#f7f9f8);font-size:12.5px}',
      '.h3d-cu .h3d-td{font-weight:600;color:var(--heading,#106b3c);margin-right:6px}',
      '.h3d-cu button{font:inherit;padding:2px 8px;border:1px solid var(--line-strong,#c9d0cb);border-radius:4px;background:#fff;cursor:pointer}',
      '.h3d-cu button:hover{border-color:var(--accent,#106b3c);color:var(--accent,#106b3c)}',
      '.h3d-cu label{display:inline-flex;gap:3px;align-items:center;cursor:pointer;white-space:nowrap}',
      '.h3d-khung{position:relative;cursor:grab;touch-action:none}',
      '.h3d-khung canvas{display:block}',
      '.h3d-cg{position:absolute;right:8px;bottom:8px;background:rgba(255,255,255,.92);border:1px solid var(--line,#e2e6e3);border-radius:6px;padding:5px 8px;font-size:11.5px;pointer-events:none}',
      '.h3d-cg .h3d-dai{width:150px;height:10px;border-radius:2px;margin:3px 0}',
      '.h3d-cg .h3d-so{display:flex;justify-content:space-between}',
      '.h3d-tt{position:absolute;left:8px;top:8px;max-width:340px;background:rgba(255,255,255,.95);border:1px solid var(--line-strong,#c9d0cb);border-left:3px solid var(--accent,#106b3c);border-radius:6px;padding:6px 9px;font-size:12px;line-height:1.45;display:none}',
      '.h3d-tt b{display:block;margin-bottom:2px}',
      '.h3d-goi{position:absolute;left:8px;bottom:6px;font-size:11px;color:var(--muted,#5e6a63);pointer-events:none}',
      '.h3d-loi{padding:24px;text-align:center;color:var(--muted,#5e6a63)}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function nap() {
    if (g.THREE) return Promise.resolve(g.THREE);
    var nap1 = (CC1.ui && CC1.ui.napScript) || function (src) {
      return new Promise(function (ok, loi) { var sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = function () { loi(new Error('Không nạp được ' + src)); }; document.head.appendChild(sc); });
    };
    return nap1(DUONG_DAN_THREE).then(function () { return g.THREE; });
  }

  function tao(el, canh, tuyChon) {
    chenCss();
    var tc = tuyChon || {};
    var cao = tc.cao || 440;
    var vo = document.createElement('div'); vo.className = 'h3d';
    el.innerHTML = ''; el.appendChild(vo);
    var cu = document.createElement('div'); cu.className = 'h3d-cu'; vo.appendChild(cu);
    var khung = document.createElement('div'); khung.className = 'h3d-khung'; khung.style.height = cao + 'px'; vo.appendChild(khung);
    var cg = document.createElement('div'); cg.className = 'h3d-cg'; khung.appendChild(cg);
    var tt = document.createElement('div'); tt.className = 'h3d-tt'; khung.appendChild(tt);
    var goi = document.createElement('div'); goi.className = 'h3d-goi';
    goi.textContent = 'Kéo chuột trái: xoay · phải / Shift: dời · lăn: phóng to · bấm vào cấu kiện: xem số liệu';
    khung.appendChild(goi);

    var hienLop = {};
    var dangChon = null, canhHien = null, daHuy = false, chuoiCu = null, khoaCu = null;
    var T = null, renderer = null, scene = null, cam = null, goc = null, nhom = null, ro = null;
    var dk = { theta: 0.6, phi: 1.0, r: 50, tam: null };

    var api = {
      capNhat: function (c) { canhHien = c; if (T && renderer) dung(); },
      nhin: function (h) { if (T) datHuong(h); },
      chon: function (id) { if (T) chonId(id); },
      huy: function () {
        daHuy = true;
        if (ro) ro.disconnect();
        if (renderer) { donNhom(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
        el.innerHTML = '';
      },
      sanSang: null,
      // để thử nghiệm: hộp bao (toạ độ three) và khoảng cách camera
      trangThai: function () { var b = nhom && bao3(); return { r: dk.r, theta: dk.theta, phi: dk.phi, aspect: cam && cam.aspect, min: b && b.min.toArray(), max: b && b.max.toArray() }; }
    };
    canhHien = canh;

    api.sanSang = nap().then(function (THREE) {
      if (daHuy) return api;
      T = THREE;
      try {
        renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      } catch (e) {
        khung.innerHTML = '<div class="h3d-loi">Máy này không hỗ trợ WebGL nên không hiển thị được hình 3D.</div>';
        return api;
      }
      renderer.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2));
      renderer.setClearColor(0xf3f6f4, 1);
      khung.insertBefore(renderer.domElement, khung.firstChild);
      scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xffffff, 0x8a8f88, 1.6));
      var dl = new T.DirectionalLight(0xffffff, 1.4); dl.position.set(0.6, 1, 0.8); scene.add(dl);
      var dl2 = new T.DirectionalLight(0xffffff, 0.5); dl2.position.set(-0.7, 0.4, -0.6); scene.add(dl2);
      cam = new T.PerspectiveCamera(40, 1, 0.05, 5000);
      goc = new T.Vector3();
      dieuKhien();
      ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(doiCo) : null;
      if (ro) ro.observe(khung);
      doiCo();
      dung();
      return api;
    }, function (e) {
      khung.innerHTML = '<div class="h3d-loi">Không nạp được thư viện 3D: ' + (e && e.message || e) + '</div>';
      return api;
    });

    function v3(p) { return new T.Vector3(p[0], p[2], -p[1]); }

    var cho = false;
    function ve() {
      if (cho || !renderer) return;
      cho = true;
      (g.requestAnimationFrame || setTimeout)(function () {
        cho = false;
        if (daHuy) return;
        var s = Math.sin(dk.phi);
        cam.position.set(goc.x + dk.r * s * Math.sin(dk.theta), goc.y + dk.r * Math.cos(dk.phi), goc.z + dk.r * s * Math.cos(dk.theta));
        cam.lookAt(goc);
        renderer.render(scene, cam);
      });
    }
    function doiCo() {
      var w = khung.clientWidth || 600, h = khung.clientHeight || cao;
      renderer.setSize(w, h, true);
      cam.aspect = w / h; cam.updateProjectionMatrix();
      ve();
    }

    function vatLieu(k) {
      var mau = k.mau || (k.giaTri !== undefined ? mauTheoHeSo(k.giaTri) : '#8fa39a');
      var duc = typeof k.trongSuot === 'number' ? k.trongSuot : 1;
      return new T.MeshLambertMaterial({
        color: new T.Color(mau), transparent: duc < 1, opacity: duc,
        side: T.DoubleSide, depthWrite: duc >= 0.6,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
      });
    }
    function vien(geo, mesh, k) {
      if (k.vien === false) return;
      var l = new T.LineSegments(new T.EdgesGeometry(geo, 25), new T.LineBasicMaterial({ color: 0x33403a, transparent: true, opacity: k.trongSuot < 0.6 ? 0.35 : 0.55 }));
      mesh.add(l);
    }

    function dungKhoi(k, coChu) {
      var o = null;
      if (k.loai === 'hop') {
        var gh = new T.BoxGeometry(Math.max(k.kt[0], 1e-3), Math.max(k.kt[2], 1e-3), Math.max(k.kt[1], 1e-3));
        o = new T.Mesh(gh, vatLieu(k)); o.position.copy(v3(k.tam)); vien(gh, o, k);
      } else if (k.loai === 'thanh' || k.loai === 'tru') {
        var tr = trucThanh(k.a, k.b, k.goc);
        if (!(tr.L > 1e-6)) return null;
        var ds = k.loai === 'thanh' ? hopTietDien(k.tiet) : null;
        var vl = vatLieu(k);
        o = new T.Group();
        if (ds) {
          ds.forEach(function (h) {
            var gb = new T.BoxGeometry(tr.L, h.h2, h.h3);
            var m = new T.Mesh(gb, vl); m.position.set(0, h.lech2, 0); o.add(m);
            if (k.vien !== false) vien(gb, m, { trongSuot: 1 });
          });
        } else {
          var D = (k.D || (k.tiet && k.tiet.D) || 0.15);
          var gc = new T.CylinderGeometry(D / 2, D / 2, tr.L, 20);
          gc.rotateZ(-Math.PI / 2); // trục trụ theo x địa phương
          o.add(new T.Mesh(gc, vl));
        }
        var e1 = v3(tr.e1), e2 = v3(tr.e2), e3 = v3(tr.e3);
        var M = new T.Matrix4().makeBasis(e1, e2, e3);
        o.quaternion.setFromRotationMatrix(M);
        var a = v3(k.a), b = v3(k.b);
        o.position.copy(a.add(b).multiplyScalar(0.5));
      } else if (k.loai === 'tam') {
        var p = (k.diem || []).map(v3);
        if (p.length < 3) return null;
        var gt = new T.BufferGeometry();
        var xyz = [];
        for (var i = 1; i < p.length - 1; i++) [p[0], p[i], p[i + 1]].forEach(function (q) { xyz.push(q.x, q.y, q.z); });
        gt.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
        gt.computeVertexNormals();
        o = new T.Mesh(gt, vatLieu(k));
        if (k.vien !== false) {
          var vp = p.concat([p[0]]);
          o.add(new T.Line(new T.BufferGeometry().setFromPoints(vp), new T.LineBasicMaterial({ color: 0x33403a, transparent: true, opacity: 0.45 })));
        }
      } else if (k.loai === 'lang') {
        if (!(k.day && k.day.length >= 3 && k.z1 > k.z0)) return null;
        var sh = new T.Shape(k.day.map(function (q) { return new T.Vector2(q[0], q[1]); }));
        var gl = new T.ExtrudeGeometry(sh, { depth: k.z1 - k.z0, bevelEnabled: false });
        gl.applyMatrix4(new T.Matrix4().set(1, 0, 0, 0, 0, 0, 1, k.z0, 0, -1, 0, 0, 0, 0, 0, 1));   // (x, y, z) kỹ thuật → three
        o = new T.Mesh(gl, vatLieu(k)); vien(gl, o, k);
      } else if (k.loai === 'duong') {
        var pd = (k.diem || []).map(v3);
        if (pd.length < 2) return null;
        o = new T.Line(new T.BufferGeometry().setFromPoints(pd), new T.LineBasicMaterial({ color: new T.Color(k.mau || '#1f2623') }));
      } else if (k.loai === 'chu' && coChu) {
        o = nhanChu(k);
      }
      if (o) o.userData.khoi = k;
      return o;
    }

    function nhanChu(k) {
      var cv = document.createElement('canvas');
      var ctx = cv.getContext('2d');
      var fs = 40, font = '600 ' + fs + 'px "Segoe UI", Arial, sans-serif';
      ctx.font = font;
      var w = Math.ceil(ctx.measureText(k.text).width) + 16, h = fs + 14;
      cv.width = w; cv.height = h;
      ctx.font = font;
      ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = k.mau || '#1f2623'; ctx.textBaseline = 'middle'; ctx.fillText(k.text, 8, h / 2 + 1);
      var tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
      var sp = new T.Sprite(new T.SpriteMaterial({ map: tx, depthTest: false, transparent: true }));
      var co = k.co || 0.8;
      sp.scale.set(co * w / h, co, 1);
      sp.position.copy(v3(k.vt));
      sp.renderOrder = 10;
      return sp;
    }

    function donNhom() {
      if (!nhom) return;
      nhom.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      });
      scene.remove(nhom); nhom = null;
    }

    function dung() {
      var c = canhHien || { khoi: [] };
      var chuoi = JSON.stringify(c);
      if (chuoi === chuoiCu) return;
      chuoiCu = chuoi;
      var idChon = dangChon && dangChon.userData.khoi && dangChon.userData.khoi.id;
      donNhom();
      dangChon = null; tt.style.display = 'none';
      (c.lop || []).forEach(function (l) { if (!(l.id in hienLop)) hienLop[l.id] = l.hien !== false; });
      nhom = new T.Group();
      var lopNhom = {};
      (c.khoi || []).forEach(function (k) {
        var o = dungKhoi(k, true);
        if (!o) return;
        var id = k.lop || '_';
        if (!lopNhom[id]) { lopNhom[id] = new T.Group(); nhom.add(lopNhom[id]); }
        lopNhom[id].add(o);
      });
      Object.keys(lopNhom).forEach(function (id) { lopNhom[id].visible = hienLop[id] !== false; });
      nhom.userData.lop = lopNhom;
      scene.add(nhom);
      veCongCu(c);
      veChuGiai(c);
      if (c.khoa === undefined || c.khoa !== khoaCu) vua(khoaCu === null);
      else ve();
      khoaCu = c.khoa === undefined ? Math.random() : c.khoa;
      if (idChon) chonId(idChon);
    }

    function veCongCu(c) {
      cu.innerHTML = '';
      if (c.tieuDe) { var td = document.createElement('span'); td.className = 'h3d-td'; td.textContent = c.tieuDe; cu.appendChild(td); }
      [['3d', '3D'], ['tren', 'Trên'], ['truoc', 'Trước'], ['ben', 'Bên'], ['vua', 'Vừa khung']].forEach(function (v) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = v[1];
        b.setAttribute('data-h3d-huong', v[0]);
        b.addEventListener('click', function () { datHuong(v[0]); });
        cu.appendChild(b);
      });
      (c.lop || []).forEach(function (l) {
        var lb = document.createElement('label');
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = hienLop[l.id] !== false;
        cb.setAttribute('data-h3d-lop', l.id);
        cb.addEventListener('change', function () {
          hienLop[l.id] = cb.checked;
          var gl = nhom && nhom.userData.lop[l.id];
          if (gl) gl.visible = cb.checked;
          ve();
        });
        lb.appendChild(cb); lb.appendChild(document.createTextNode(l.ten));
        cu.appendChild(lb);
      });
    }

    function veChuGiai(c) {
      if (!c.thang) { cg.style.display = 'none'; return; }
      cg.style.display = '';
      var max = c.thang.max || 1.2, buoc = [];
      for (var i = 0; i <= 24; i++) { var v = max * i / 24; buoc.push(mauTheoHeSo(v) + ' ' + (100 * i / 24).toFixed(1) + '%'); }
      cg.innerHTML = '<div>' + (c.thang.ten || 'Hệ số sử dụng') + '</div>' +
        '<div class="h3d-dai" style="background:linear-gradient(90deg,' + buoc.join(',') + ')"></div>' +
        '<div class="h3d-so"><span>0</span><span>' + (1 / max * 100 > 95 ? '' : '1,0') + '</span><span>' + String(max).replace('.', ',') + '</span></div>' +
        '<div style="margin-top:3px"><span style="display:inline-block;width:10px;height:10px;background:' + MAU_CHUA_CO + ';vertical-align:-1px"></span> chưa có kết quả</div>';
    }

    function bao3() {
      var box = new T.Box3();
      var co = false;
      nhom.updateMatrixWorld(true);   // khối mới dựng (nhóm thanh) chưa có ma trận thế giới
      nhom.traverse(function (o) {
        if ((o.isMesh || o.isLine) && o.visible && !(o.parent && o.parent.isMesh)) {
          var b = new T.Box3().setFromObject(o);
          if (!b.isEmpty()) { box.union(b); co = true; }
        }
      });
      return co ? box : null;
    }

    function vua(datLai, toanBo) {
      var box = bao3(), vn = !toanBo && canhHien && canhHien.vungNhin;
      if (vn) box = new T.Box3().setFromPoints([v3(vn.min), v3(vn.max)]);
      if (!box) { ve(); return; }
      if (datLai) { dk.theta = 0.65; dk.phi = 1.05; }
      box.getCenter(goc);
      // khoảng cách vừa khít: chiếu 8 góc hộp bao lên hệ trục camera (phải u, lên v, hướng nhìn w)
      var sp = Math.sin(dk.phi), huong = new T.Vector3(sp * Math.sin(dk.theta), Math.cos(dk.phi), sp * Math.cos(dk.theta));
      var w = huong.clone().negate(), len0 = Math.abs(w.y) > 0.999 ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0);
      var u = new T.Vector3().crossVectors(w, len0).normalize(), v = new T.Vector3().crossVectors(u, w).normalize();
      var tanV = Math.tan(cam.fov * Math.PI / 360), tanH = tanV * cam.aspect, d = 1, q = new T.Vector3();
      // dùng đỉnh thật của các khối đang hiện (hộp bao quá thừa với mặt đất mỏng + cọc mảnh)
      var diem = [];
      if (vn) for (var c8 = 0; c8 < 8; c8++) diem.push(new T.Vector3(c8 & 1 ? box.max.x : box.min.x, c8 & 2 ? box.max.y : box.min.y, c8 & 4 ? box.max.z : box.min.z));
      else nhom.traverse(function (o) {
        if (!(o.isMesh || o.isLine) || (o.parent && o.parent.isMesh) || !o.geometry || !o.geometry.attributes.position) return;
        for (var pp = o; pp; pp = pp.parent) if (pp.visible === false) return;
        var pa = o.geometry.attributes.position, buoc = Math.max(1, Math.floor(pa.count / 400));
        for (var k = 0; k < pa.count; k += buoc) diem.push(q.fromBufferAttribute(pa, k).applyMatrix4(o.matrixWorld).clone());
      });
      diem.forEach(function (x) {
        var p = x.sub(goc), pw = p.dot(w);
        d = Math.max(d, -pw + Math.abs(p.dot(u)) / tanH, -pw + Math.abs(p.dot(v)) / tanV);
      });
      dk.r = d * 1.06;
      cam.near = dk.r / 500; cam.far = dk.r * 20; cam.updateProjectionMatrix();
      ve();
    }

    function datHuong(h) {
      if (h === 'vua') return vua(false, true);
      if (h === 'tren') { dk.phi = 0.0005; dk.theta = 0; }
      else if (h === 'truoc') { dk.phi = Math.PI / 2; dk.theta = 0; }
      else if (h === 'ben') { dk.phi = Math.PI / 2; dk.theta = Math.PI / 2; }
      else { dk.phi = 1.05; dk.theta = 0.65; }
      vua(false);
    }

    function datMauChon(o, bat) {
      o.traverse(function (m) {
        if (m.isMesh && m.material && m.material.emissive) {
          if (bat) { m.userData.mauCu = m.material.emissive.getHex(); m.material.emissive.setHex(0x2a6cff); }
          else m.material.emissive.setHex(m.userData.mauCu || 0);
        }
      });
    }

    function hienThongTin(k) {
      if (!k) { tt.style.display = 'none'; return; }
      var dong = thongTin(k);
      tt.innerHTML = '<b>' + escape(k.ten || '') + '</b>' + dong.map(function (d) { return '<div>' + escape(d) + '</div>'; }).join('') +
        (k.mo && k.mo.trang ? '<div style="margin-top:4px"><button type="button" class="btn btn-ghost" style="padding:2px 8px;font-size:12px" data-trang="' + escape(k.mo.trang) + '">' + escape(k.mo.nhan || 'Mở') + ' →</button></div>' : '');
      tt.style.display = (k.ten || dong.length) ? 'block' : 'none';
    }
    function escape(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function chonObj(o) {
      if (dangChon) datMauChon(dangChon, false);
      dangChon = o;
      if (o) datMauChon(o, true);
      hienThongTin(o && o.userData.khoi);
      ve();
      if (o && tc.khiChon) tc.khiChon(o.userData.khoi);
    }
    function chonId(id) {
      var tim = null;
      nhom && nhom.traverse(function (o) { if (!tim && o.userData.khoi && o.userData.khoi.id === id) tim = o; });
      if (dangChon) datMauChon(dangChon, false);
      dangChon = tim;
      if (tim) datMauChon(tim, true);
      hienThongTin(tim && tim.userData.khoi);
      ve();
      return !!tim;
    }

    function dieuKhien() {
      var cv = renderer.domElement, keo = null, x0 = 0, y0 = 0, diChuyen = 0;
      cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      cv.addEventListener('pointerdown', function (e) {
        keo = (e.button === 2 || e.shiftKey) ? 'doi' : 'xoay';
        x0 = e.clientX; y0 = e.clientY; diChuyen = 0;
        cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
        khung.style.cursor = 'grabbing';
      });
      cv.addEventListener('pointermove', function (e) {
        if (!keo) return;
        var dx = e.clientX - x0, dy = e.clientY - y0; x0 = e.clientX; y0 = e.clientY;
        diChuyen += Math.abs(dx) + Math.abs(dy);
        if (keo === 'xoay') {
          dk.theta -= dx * 0.008;
          dk.phi = Math.min(Math.PI - 0.01, Math.max(0.0005, dk.phi - dy * 0.008));
        } else {
          var k = dk.r * 0.0016;
          var phai = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
          var len = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
          goc.addScaledVector(phai, -dx * k).addScaledVector(len, dy * k);
        }
        ve();
      });
      function tha(e) {
        if (!keo) return;
        var laBam = diChuyen < 4 && keo === 'xoay';
        keo = null; khung.style.cursor = '';
        if (laBam) bam(e);
      }
      cv.addEventListener('pointerup', tha);
      cv.addEventListener('pointercancel', function () { keo = null; });
      cv.addEventListener('wheel', function (e) {
        e.preventDefault();
        dk.r *= Math.exp(e.deltaY * 0.0012);
        dk.r = Math.max(0.5, Math.min(dk.r, 5000));
        ve();
      }, { passive: false });
      var ray = new T.Raycaster();
      ray.params.Line = { threshold: 0.1 };
      function bam(e) {
        var r = cv.getBoundingClientRect();
        var m = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(m, cam);
        var ds = ray.intersectObjects(nhom ? nhom.children : [], true);
        for (var i = 0; i < ds.length; i++) {
          var o = ds[i].object, an = false;
          for (var p = o; p; p = p.parent) if (p.visible === false) an = true;
          if (an || o.isSprite) continue;
          while (o && !o.userData.khoi) o = o.parent;
          if (o && o.userData.khoi && (o.userData.khoi.ten || o.userData.khoi.info) && o.userData.khoi.chon !== false) { chonObj(o); return; }
        }
        chonObj(null);
      }
    }

    return api;
  }

  /** Gắn hình 3D tự động vào ứng dụng CC1.taoUngDung: sau mỗi lần vẽ kết quả, mọi ô <div data-h3d="loai" [data-cao] [data-bai]>
   *  được dựng / cập nhật bằng layCanh(loai, el) (trả null → bỏ qua). Ô nằm ở phần nhập (vẽ lại ít) nên góc nhìn được giữ.
   *  Ghi chú dưới hình: canh.ghiChu, hoặc canh.thieu (danh sách số liệu chưa nhập → kích thước minh hoạ). Trả sổ { khoá: {el, v} }. */
  function gan(app, layCanh) {
    var so = {};
    function chay() {
      if (typeof document === 'undefined') return;
      Object.keys(so).forEach(function (k) { if (!document.body.contains(so[k].el)) { so[k].v.huy(); delete so[k]; } });
      Array.prototype.forEach.call(document.querySelectorAll('div[data-h3d]'), function (el) {
        var loai = el.getAttribute('data-h3d'), khoa = loai + '|' + (el.getAttribute('data-bai') || '');
        var canh = layCanh(loai, el);
        if (!canh) return;
        if (so[khoa] && so[khoa].el === el) so[khoa].v.capNhat(canh);
        else {
          if (so[khoa]) so[khoa].v.huy();
          so[khoa] = { el: el, v: tao(el, canh, { cao: Number(el.getAttribute('data-cao')) || 440 }) };
        }
        var ghi = canh.ghiChu || (canh.thieu && canh.thieu.length ? 'Kích thước minh hoạ (chưa nhập ' + canh.thieu.join(', ') + ')' : '');
        var g = el.nextElementSibling && el.nextElementSibling.classList.contains('h3d-ghi') ? el.nextElementSibling : null;
        if (!g) { g = document.createElement('p'); g.className = 'hint h3d-ghi'; el.parentNode.insertBefore(g, el.nextSibling); }
        g.textContent = ghi;
      });
    }
    var goc = app.veKetQua;
    app.veKetQua = function () { goc.apply(app, arguments); try { chay(); } catch (e) { if (g.console) console.error(e); } };
    return so;
  }

  CC1.hinh3d = {
    tao: tao, gan: gan, nap: nap, mauTheoHeSo: mauTheoHeSo, hopBao: hopBao,
    trucThanh: trucThanh, hopTietDien: hopTietDien, MAU_CHUA_CO: MAU_CHUA_CO
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CC1.hinh3d;
})(typeof globalThis !== 'undefined' ? globalThis : this);
