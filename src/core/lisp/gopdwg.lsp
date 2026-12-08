;; gopdwg.lsp - chay trong accoreconsole.exe (AutoCAD 2027). Do Node sinh job.lsp truoc roi goi cac ham gop-*.
;; Moi buoc ghi nhat ky vao *gop-log* va ghi ket qua OK/FAIL vao *gop-done*.
(vl-load-com)

(defun gop-log (s / f)
  (princ (strcat "\n[GOP] " s))
  (if (and *gop-log* (setq f (open *gop-log* "a")))
    (progn (write-line s f) (close f)))
  s)

(defun gop-done (ok / f)
  (if (and *gop-done* (setq f (open *gop-done* "w")))
    (progn (write-line (if ok "OK" "FAIL") f) (close f))))

(defun gop-setvar (n v)
  (vl-catch-all-apply 'setvar (list n v)))

;; Danh sach layout (khong gom Model) theo thu tu tab. Ten layout = khoa (3 . ten) cua dien; group 1 cua doi tuong la ten page setup nen khong dung. accoreconsole khong co ham layoutlist nen doc tu dien ACAD_LAYOUT.
(defun gop-layoutlist ( / d nm en ed out)
  (setq d (dictsearch (namedobjdict) "ACAD_LAYOUT"))
  (foreach p d
    (cond
      ((= (car p) 3) (setq nm (cdr p)))
      ((member (car p) '(350 360))
       (setq en (cdr p) ed (entget en))
       (if (and ed (= "LAYOUT" (cdr (assoc 0 ed))) (assoc 71 ed) (> (cdr (assoc 71 ed)) 0))
         (setq out (cons (cons (cdr (assoc 71 ed)) nm) out))))))
  (mapcar 'cdr (vl-sort out '(lambda (a b) (< (car a) (car b))))))

(defun gop-init ()
  (gop-setvar "CMDECHO" 0)
  (gop-setvar "FILEDIA" 0)
  (gop-setvar "CMDDIA" 0)
  (gop-setvar "EXPERT" 5)
  (gop-setvar "OSMODE" 0)
  (gop-setvar "ATTREQ" 0))

(defun gop-err (msg)
  (gop-log (strcat "LOI: " (if msg msg "?")))
  (gop-done nil)
  (princ))

;; Thoat ky tu dai dien trong bo loc ssget
(defun gop-esc (s / out i c)
  (setq out "" i 1)
  (while (<= i (strlen s))
    (setq c (substr s i 1))
    (setq out (strcat out (if (vl-string-search c "`*?#@.~[],'") (strcat "`" c) c)))
    (setq i (1+ i)))
  out)

(defun gop-safe-name (s)
  (setq s (vl-string-translate "<>/\\\":;?*|,=`" "-------------" s))
  (if (> (strlen s) 250) (substr s 1 250) s))

;; ---------------------------------------------------------------- viewport
(defun gop-vp-paper-p (e / h ph)
  (setq h (cdr (assoc 41 e)) ph (cdr (assoc 45 e)))
  (or (eq 1 (cdr (assoc 69 e)))
      (null ph) (<= ph 0.0)
      (and h (< (abs (- (/ h ph) 1.0)) 1e-4))))

;; group 68 chi tin cay khi viewport da nap (id>1, tuc layout dang hien hanh); chua nap thi id=0 status=0 -> khong ket luan
(defun gop-vp-off-p (e / id) (setq id (cdr (assoc 69 e))) (and id (> id 1) (eq 0 (cdr (assoc 68 e)))))

;; chan doan khong dung ActiveX: min/max diem group 10 cua cac doi tuong model, va so doi tuong co diem 10 nam trong tung cua so
(defun gop-pt-diag (ss wins / i e p x0 y0 x1 y1 k cnt w)
  (setq i 0 k 0 cnt (mapcar '(lambda (w) 0) wins))
  (while (< i (sslength ss))
    (setq e (entget (ssname ss i)) p (cdr (assoc 10 e)))
    (if (and p (= (type p) 'LIST) (numberp (car p)) (numberp (cadr p)))
      (progn
        (setq k (1+ k))
        (setq x0 (if x0 (min x0 (car p)) (car p)) y0 (if y0 (min y0 (cadr p)) (cadr p))
              x1 (if x1 (max x1 (car p)) (car p)) y1 (if y1 (max y1 (cadr p)) (cadr p)))
        (setq cnt (mapcar '(lambda (w c)
                             (if (and (>= (car p) (car (car w))) (<= (car p) (car (cadr w)))
                                      (>= (cadr p) (cadr (car w))) (<= (cadr p) (cadr (cadr w))))
                               (1+ c) c))
                          wins cnt))))
    (setq i (1+ i)))
  (gop-log (strcat "Diem group10: " (itoa k) " doi tuong co diem; min=" (vl-princ-to-string (list x0 y0)) " max=" (vl-princ-to-string (list x1 y1))))
  (gop-log (strcat "So doi tuong co diem 10 trong tung cua so: " (vl-princ-to-string cnt)))
  k)

;; thong ke loai doi tuong cua tap chon (de biet loai nao bi roi qua cac buoc)
(defun gop-hist (ss label / i e ty al c out)
  (setq i 0 al nil)
  (if ss
    (while (< i (sslength ss))
      (setq ty (cdr (assoc 0 (entget (ssname ss i)))))
      (if (setq c (assoc ty al))
        (setq al (subst (cons ty (1+ (cdr c))) c al))
        (setq al (cons (cons ty 1) al)))
      (setq i (1+ i))))
  (setq al (vl-sort al '(lambda (a b) (> (cdr a) (cdr b)))) out "")
  (foreach c al (setq out (strcat out (car c) "=" (itoa (cdr c)) " ")))
  (gop-log (strcat "KIEU [" label "] tong " (itoa (if ss (sslength ss) 0)) ": " out)))

;; liet ke chi tiet cac loai de roi/khong chon duoc; wins de danh dau co nam trong cua so
(defun gop-special (ss wins / i e ty k)
  (setq i 0 k 0)
  (while (and ss (< i (sslength ss)) (< k 40))
    (setq e (entget (ssname ss i)) ty (cdr (assoc 0 e)))
    (if (member ty '("OLE2FRAME" "IMAGE" "ACAD_PROXY_ENTITY" "3DSOLID" "MESH" "MLEADER" "REGION" "BODY" "SURFACE" "WIPEOUT" "UNDERLAY" "PDFUNDERLAY" "DGNUNDERLAY" "ACAD_TABLE" "TABLE" "LIGHT" "HELIX" "ARC_DIMENSION" "ACAD_PROXY"))
      (progn
        (setq k (1+ k))
        (gop-log (strcat "  DB " ty " layer=" (vl-princ-to-string (cdr (assoc 8 e)))
                         " p10=" (vl-princ-to-string (cdr (assoc 10 e))) " p11=" (vl-princ-to-string (cdr (assoc 11 e)))
                         " trong-cua-so=" (if (gop-ent-in-wins e wins) "co" "khong")))))
    (setq i (1+ i))))

;; xref trong ban ve va layer bi khoa
(defun gop-xref-diag ( / b nm)
  (setq b (tblnext "BLOCK" T))
  (while b
    (if (/= 0 (logand 4 (cdr (assoc 70 b))))
      (gop-log (strcat "  XREF [" (cdr (assoc 2 b)) "] duong dan=" (vl-princ-to-string (cdr (assoc 1 b))) " co70=" (itoa (cdr (assoc 70 b))))))
    (setq b (tblnext "BLOCK"))))
(defun gop-locked-layers ( / l out)
  (setq l (tblnext "LAYER" T) out "")
  (while l
    (if (/= 0 (logand 4 (cdr (assoc 70 l)))) (setq out (strcat out (cdr (assoc 2 l)) "; ")))
    (setq l (tblnext "LAYER")))
  (gop-log (strcat "Layer khoa: " out)))

;; ---------------------------------------------------------------- hop bao (bbox) tinh tu DXF, khong dung ActiveX
(setq *gop-bbc* nil)
(defun gop-bb-pt (bb x y) (if bb (list (min (car bb) x) (min (cadr bb) y) (max (caddr bb) x) (max (cadddr bb) y)) (list x y x y)))
(defun gop-bb-pad (bb r) (if bb (list (- (car bb) r) (- (cadr bb) r) (+ (caddr bb) r) (+ (cadddr bb) r))))
(defun gop-bb-union (a b) (cond ((null a) b) ((null b) a) (T (list (min (car a) (car b)) (min (cadr a) (cadr b)) (max (caddr a) (caddr b)) (max (cadddr a) (cadddr b))))))

(defun gop-ent-bbox (e / ty codes bb g r v)
  (setq ty (cdr (assoc 0 e)))
  (if (= ty "INSERT")
    (gop-insert-bbox e)
    (progn
      (setq codes (cond ((= ty "LINE") '(10 11))
                        ((= ty "DIMENSION") '(10 11 13 14 15 16))
                        ((= ty "MULTILEADER") '(10 110))
                        ((member ty '("SOLID" "TRACE" "3DFACE")) '(10 11 12 13))
                        ((member ty '("SPLINE" "OLE2FRAME")) '(10 11))
                        (T '(10))))
      (foreach g e
        (if (and (member (car g) codes) (listp (cdr g)) (numberp (cadr g)) (numberp (caddr g))
                 (not (and (= ty "HATCH") (< (abs (cadr g)) 1e-9) (< (abs (caddr g)) 1e-9))))
          (setq bb (gop-bb-pt bb (cadr g) (caddr g)))))
      (if bb
        (cond
          ((member ty '("CIRCLE" "ARC")) (if (setq r (cdr (assoc 40 e))) (setq bb (gop-bb-pad bb r))))
          ((= ty "ELLIPSE") (if (setq v (cdr (assoc 11 e))) (setq bb (gop-bb-pad bb (sqrt (+ (* (car v) (car v)) (* (cadr v) (cadr v))))))))
          ((= ty "TEXT") (setq bb (gop-bb-pad bb (min 30000.0 (* (max 1 (strlen (vl-princ-to-string (cdr (assoc 1 e))))) (if (cdr (assoc 40 e)) (cdr (assoc 40 e)) 0.0))))))
          ((= ty "MTEXT") (setq bb (gop-bb-pad bb (min 30000.0 (max (if (cdr (assoc 41 e)) (cdr (assoc 41 e)) 0.0) (* 10.0 (if (cdr (assoc 40 e)) (cdr (assoc 40 e)) 0.0)))))))))
      bb)))

(defun gop-block-bbox (nm / c d en bb)
  (if (setq c (assoc nm *gop-bbc*))
    (cdr c)
    (progn
      (setq *gop-bbc* (cons (cons nm nil) *gop-bbc*))   ;; chan de quy
      (setq d (tblsearch "BLOCK" nm) bb nil)
      (if (and d (= 0 (logand 4 (cdr (assoc 70 d)))))
        (progn
          (setq en (cdr (assoc -2 d)))
          (while en
            (setq bb (gop-bb-union bb (gop-ent-bbox (entget en))))
            (setq en (entnext en)))))
      (setq *gop-bbc* (cons (cons nm bb) (cdr *gop-bbc*)))
      bb)))

(defun gop-insert-bbox (e / nm p sx sy rot bb cs sn out cx cy lx ly)
  (setq nm (cdr (assoc 2 e)) p (cdr (assoc 10 e))
        sx (if (cdr (assoc 41 e)) (cdr (assoc 41 e)) 1.0) sy (if (cdr (assoc 42 e)) (cdr (assoc 42 e)) 1.0)
        rot (if (cdr (assoc 50 e)) (cdr (assoc 50 e)) 0.0))
  (setq bb (gop-block-bbox nm) out nil)
  (cond
    ((null p) nil)
    ((null bb) (list (car p) (cadr p) (car p) (cadr p)))
    ;; khoi co vung bao bat thuong (lon > 5e5) -> chi dung diem chen, tranh keo ca ban ve vao
    ((or (> (- (caddr bb) (car bb)) 5e5) (> (- (cadddr bb) (cadr bb)) 5e5)) (list (car p) (cadr p) (car p) (cadr p)))
    (T
     (setq cs (cos rot) sn (sin rot))
     (foreach c (list (list (car bb) (cadr bb)) (list (caddr bb) (cadr bb)) (list (caddr bb) (cadddr bb)) (list (car bb) (cadddr bb)))
       (setq lx (* (car c) sx) ly (* (cadr c) sy))
       (setq out (gop-bb-pt out (+ (car p) (- (* lx cs) (* ly sn))) (+ (cadr p) (+ (* lx sn) (* ly cs))))))
     out)))

(defun gop-bb-hit (bb w) ;; w = ((x0 y0 z)(x1 y1 z))
  (and bb (<= (car bb) (car (cadr w))) (>= (caddr bb) (car (car w)))
          (<= (cadr bb) (cadr (cadr w))) (>= (cadddr bb) (cadr (car w)))))

;; huy lenh dang do (neu lenh loi giua chung)
(defun gop-cancel ( / k) (setq k 0) (while (and (< k 5) (> (getvar "CMDACTIVE") 0)) (command) (setq k (1+ k))))

;; entity co diem group 10/11 nam trong 1 trong cac cua so ((x0 y0 z)(x1 y1 z))
(defun gop-ent-in-wins (e wins / hit g w)
  (foreach g e
    (if (and (not hit) (member (car g) '(10 11)) (listp (cdr g)) (numberp (cadr g)) (numberp (caddr g)))
      (foreach w wins
        (if (and (>= (cadr g) (car (car w))) (<= (cadr g) (car (cadr w)))
                 (>= (caddr g) (cadr (car w))) (<= (caddr g) (cadr (cadr w))))
          (setq hit T)))))
  hit)

(defun gop-vp-center (ent / e c tg)
  (setq e (entget ent) c (cdr (assoc 12 e)) tg (cdr (assoc 17 e)))
  (list (+ (car c) (if tg (car tg) 0.0)) (+ (cadr c) (if tg (cadr tg) 0.0))))
(defun gop-close (a b) (and (< (abs (- (car a) (car b))) 1.0) (< (abs (- (cadr a) (cadr b))) 1.0)))

(defun gop-vp-window (e / c tg w h ph hw hh tw cx cy r)
  (setq c (cdr (assoc 12 e)) tg (cdr (assoc 17 e))
        w (cdr (assoc 40 e)) h (cdr (assoc 41 e)) ph (cdr (assoc 45 e))
        tw (cdr (assoc 51 e)))
  (setq hh (* 0.5 ph) hw (* hh (/ w h)))
  (if (and tw (> (abs tw) 1e-6))
    (progn (setq r (sqrt (+ (* hw hw) (* hh hh)))) (setq hw r hh r)))
  (setq hw (* hw 1.03) hh (* hh 1.03))
  (setq cx (+ (car c) (if tg (car tg) 0.0)) cy (+ (cadr c) (if tg (cadr tg) 0.0)))
  (list (list (- cx hw) (- cy hh) 0.0) (list (+ cx hw) (+ cy hh) 0.0)))

(defun gop-viewports (lay)
  (ssget "_X" (list '(0 . "VIEWPORT") (cons 410 (gop-esc lay)))))

;; ---------------------------------------------------------------- chi muc layout (ghi UTF-8 neu duoc)
(defun gop-open-w (fn / f)
  (setq f (vl-catch-all-apply 'open (list fn "w" "utf-8")))
  (if (or (null f) (vl-catch-all-error-p f)) (setq f (open fn "w")))
  f)

;; doc file (UTF-8 neu duoc) thanh danh sach dong
(defun gop-read-lines (fn / f l out)
  (setq f (vl-catch-all-apply 'open (list fn "r" "utf-8")))
  (if (or (null f) (vl-catch-all-error-p f)) (setq f (open fn "r")))
  (if f (progn (while (setq l (read-line f)) (setq out (cons l out))) (close f)))
  (reverse out))

(defun gop-index ( / f i n)
  (setq *error* gop-err)
  (gop-init)
  (setq f (gop-open-w *gop-index*) i 0)
  (foreach l (gop-layoutlist)
    (setq n (if (gop-viewports l) (sslength (gop-viewports l)) 0))
    (write-line (strcat (itoa i) "\t" (itoa n) "\t" l) f)
    (setq i (1+ i)))
  (close f)
  (gop-log (strcat "Index xong: " *gop-index*))
  (gop-done T))

;; ---------------------------------------------------------------- trich model space theo viewport cua cac layout chon
(defun gop-extract ( / all un xmin ymin xmax ymax lay vps i e win s j res n nf vl allss bb cw
                       lyr fz lk wl bbl m it hl)
  (setq *error* gop-err)
  (gop-init)
  (setq all (gop-layoutlist) un (ssadd) n 0 vl nil)
  ;; pha A: kich hoat tung layout de viewport duoc nap (id/status dung), doc du lieu roi quay ve Model
  (foreach idx *gop-layouts*
    (setq lay (nth idx all))
    (if (null lay)
      (gop-log (strcat "Khong co layout so " (itoa idx)))
      (progn
        (gop-setvar "CTAB" lay)
        (gop-log (strcat "Layout [" lay "] CTAB=" (getvar "CTAB")))
        (setq vps (gop-viewports lay) i 0)
        (if vps
          (while (< i (sslength vps))
            (setq e (entget (ssname vps i)))
            (gop-log (strcat "  vp" (itoa i) " id=" (vl-princ-to-string (cdr (assoc 69 e)))
                             " status=" (vl-princ-to-string (cdr (assoc 68 e)))
                             " rong=" (vl-princ-to-string (cdr (assoc 40 e))) " cao=" (vl-princ-to-string (cdr (assoc 41 e)))
                             " caonhin=" (vl-princ-to-string (cdr (assoc 45 e)))
                             " tam12=" (vl-princ-to-string (cdr (assoc 12 e))) " dich17=" (vl-princ-to-string (cdr (assoc 17 e)))
                             " huong16=" (vl-princ-to-string (cdr (assoc 16 e))) " xoay51=" (vl-princ-to-string (cdr (assoc 51 e)))
                             " paper=" (if (gop-vp-paper-p e) "co" "khong") " off=" (if (gop-vp-off-p e) "co" "khong")))
            (if (and (not (gop-vp-paper-p e)) (not (gop-vp-off-p e)))
              (setq vl (cons e vl)))
            (setq i (1+ i)))))))
  (gop-setvar "CTAB" "Model")
  (if (/= (strcase (getvar "CTAB")) "MODEL") (command "_.MODEL"))
  (gop-log (strcat "CTAB hien tai: " (getvar "CTAB")))
  (gop-log (strcat "Nguon: INSUNITS=" (vl-princ-to-string (getvar "INSUNITS")) " UCSORG=" (vl-princ-to-string (getvar "UCSORG"))
                   " UCSXDIR=" (vl-princ-to-string (getvar "UCSXDIR")) " MEASUREMENT=" (vl-princ-to-string (getvar "MEASUREMENT"))))
  (command "_.UCS" "_W")
  ;; chan doan model space
  (setq allss (ssget "_X" '((410 . "Model"))))
  (gop-log (strcat "Model co " (itoa (if allss (sslength allss) 0)) " doi tuong; EXTMIN=" (vl-princ-to-string (getvar "EXTMIN")) " EXTMAX=" (vl-princ-to-string (getvar "EXTMAX"))))
  (setq fz 0 lk 0 lyr (tblnext "LAYER" T))
  (while lyr
    (if (or (= 1 (logand 1 (cdr (assoc 70 lyr)))) (< (cdr (assoc 62 lyr)) 0)) (setq fz (1+ fz)))
    (if (/= 0 (logand 4 (cdr (assoc 70 lyr)))) (setq lk (1+ lk)))
    (setq lyr (tblnext "LAYER")))
  (gop-log (strcat "So layer dong bang/tat: " (itoa fz) "; so layer khoa: " (itoa lk)))
  (if allss (vl-catch-all-apply 'gop-pt-diag (list allss (mapcar 'gop-vp-window (reverse vl)))))
  (vl-catch-all-apply 'gop-hist (list allss "Model goc"))
  (if allss (vl-catch-all-apply 'gop-special (list allss (mapcar 'gop-vp-window (reverse vl)))))
  (vl-catch-all-apply 'gop-xref-diag nil)
  (vl-catch-all-apply 'gop-locked-layers nil)
  ;; pha B: chon trong model theo cua so tung viewport
  (setq *gop-bbc* nil wl (mapcar 'gop-vp-window (reverse vl)))
  ;; hop bao tung doi tuong (tinh 1 lan); giu thu tu ban ve
  (setq bbl nil j 0)
  (if allss
    (while (< j (sslength allss))
      (setq e (ssname allss j))
      (setq bb (vl-catch-all-apply 'gop-ent-bbox (list (entget e))))
      (if (and bb (not (vl-catch-all-error-p bb))) (setq bbl (cons (cons e bb) bbl)))
      (setq j (1+ j))))
  (setq bbl (reverse bbl))
  (gop-log (strcat "Tinh duoc hop bao cho " (itoa (length bbl)) "/" (itoa (if allss (sslength allss) 0)) " doi tuong"))
  (setq hl nil)
  (foreach win wl
    (setq xmin (if xmin (min xmin (car (car win))) (car (car win)))
          ymin (if ymin (min ymin (cadr (car win))) (cadr (car win)))
          xmax (if xmax (max xmax (car (cadr win))) (car (cadr win)))
          ymax (if ymax (max ymax (cadr (cadr win))) (cadr (cadr win))))
    ;; (1) ssget sau khi ZOOM vao cua so (tranh doi tuong < 1 pixel)
    (vl-catch-all-apply '(lambda () (command "_.ZOOM" "_W" (car win) (cadr win))))
    (gop-cancel)
    (setq s (ssget "_C" (car win) (cadr win)) j 0)
    (if s (while (< j (sslength s)) (setq hl (cons (ssname s j) hl)) (setq j (1+ j))))
    ;; (2) hop bao giao cua so (bat duong dai cat qua, khoi, OLE bao tron cua so)
    (setq m 0)
    (foreach it bbl
      (if (gop-bb-hit (cdr it) win) (progn (setq hl (cons (car it) hl)) (setq m (1+ m)))))
    (gop-log (strcat "  cua so " (vl-princ-to-string (car win)) " -> " (vl-princ-to-string (cadr win))
                     " ssget=" (itoa (if s (sslength s) 0)) " hopbao=" (itoa m))))
  ;; tap chon cuoi: DUNG THU TU BAN VE GOC (de WIPEOUT/khoi khong bi dao thu tu ve)
  (setq un (ssadd) j 0)
  (if allss
    (while (< j (sslength allss))
      (setq e (ssname allss j))
      (if (member e hl) (ssadd e un))
      (setq j (1+ j))))
  (if (and xmin (> (sslength un) 0))
    (progn
      (gop-log (strcat "Chon " (itoa (sslength un)) " doi tuong; vung " (rtos xmin 2 1) "," (rtos ymin 2 1) " -> " (rtos xmax 2 1) "," (rtos ymax 2 1)))
      (vl-catch-all-apply 'gop-hist (list un "da chon"))
      (command "_.-WBLOCK" *gop-wb* "" '(0.0 0.0 0.0) un "")
      (if (findfile *gop-wb*)
        (progn
          (setq res (open *gop-result* "w"))
          (write-line (strcat "BBOX " (rtos xmin 2 3) " " (rtos ymin 2 3) " " (rtos xmax 2 3) " " (rtos ymax 2 3)) res)
          (write-line (strcat "COUNT " (itoa (sslength un))) res)
          (close res)
          ;; ten layout da chon (UTF-8) de buoc gop doc lai, khong qua Node
          (setq nf (gop-open-w *gop-names*))
          (foreach idx *gop-layouts* (if (nth idx all) (write-line (nth idx all) nf)))
          (close nf)
          (gop-log "WBLOCK xong")
          (gop-done T))
        (progn (gop-log "WBLOCK khong tao duoc file") (gop-done nil))))
    (progn (gop-log "Khong chon duoc doi tuong nao") (gop-done nil))))

;; ---------------------------------------------------------------- sua chu trong khung A3
(defun gop-near (v w tol) (< (abs (- v w)) tol))

(defun gop-frame ( / ss i e hit p ok)
  (setq *error* gop-err)
  (gop-init)
  (setq ss (ssget "_X" '((0 . "MTEXT") (410 . "Model"))) i 0)
  ;; nhat ky tat ca MTEXT cua khung (de dat chu theo tung ban ve sau nay)
  (if ss
    (while (< i (sslength ss))
      (setq e (entget (ssname ss i)))
      (gop-log (strcat "MTEXT pos=" (vl-princ-to-string (cdr (assoc 10 e)))
                       " cao=" (vl-princ-to-string (cdr (assoc 40 e)))
                       " rong=" (vl-princ-to-string (cdr (assoc 41 e)))
                       " rongthat=" (vl-princ-to-string (cdr (assoc 42 e)))
                       " neo=" (vl-princ-to-string (cdr (assoc 71 e)))
                       " style=" (vl-princ-to-string (cdr (assoc 7 e)))
                       " layer=" (cdr (assoc 8 e))))
      (setq i (1+ i))))
  (setq ok T)
  (foreach f *gop-fields*   ;; (id x y tol text)
    (setq hit nil i 0)
    (if ss
      (while (and (< i (sslength ss)) (not hit))
        (setq e (entget (ssname ss i)) p (cdr (assoc 10 e)))
        (if (and (gop-near (car p) (nth 1 f) (nth 3 f)) (gop-near (cadr p) (nth 2 f) (nth 3 f)))
          (setq hit e))
        (setq i (1+ i))))
    (if hit
      (progn
        (setq hit (vl-remove-if '(lambda (q) (= 3 (car q))) hit))
        (setq hit (subst (cons 1 (nth 4 f)) (assoc 1 hit) hit))
        (if (entmod hit) (gop-log (strcat "Da sua truong " (car f))) (progn (gop-log (strcat "entmod LOI truong " (car f))) (setq ok nil))))
      (progn (gop-log (strcat "KHONG TIM THAY truong " (car f))) (setq ok nil))))
  (command "_.SAVEAS" "2018" *gop-out*)
  (if (findfile *gop-out*) (gop-done ok) (gop-done nil)))

;; ---------------------------------------------------------------- gop
(defun gop-vp-try (ent dx dy mode / e c fl e2 want h vid r lk cm)
  (setq e (entget ent) c (cdr (assoc 12 e)) fl (cdr (assoc 90 e)) h (cdr (assoc 45 e)) vid (cdr (assoc 69 e)))
  (setq want (list (+ (car (gop-vp-center ent)) dx) (+ (cadr (gop-vp-center ent)) dy)))
  (cond
    ((= mode 1)
     (setq e2 (subst (cons 12 (list (+ (car c) dx) (+ (cadr c) dy) (if (caddr c) (caddr c) 0.0))) (assoc 12 e) e))
     (setq r (vl-catch-all-apply 'entmod (list e2))))
    ((= mode 2)
     (setq e2 (subst (cons 12 (list (+ (car c) dx) (+ (cadr c) dy) (if (caddr c) (caddr c) 0.0))) (assoc 12 e) e))
     (if (and fl (/= 0 (logand fl 16384))) (setq e2 (subst (cons 90 (- fl 16384)) (assoc 90 e2) e2)))
     (setq r (vl-catch-all-apply 'entmod (list e2))))
    ((or (= mode 3) (= mode 4))
     (setq lk (and fl (/= 0 (logand fl 16384))) cm (if (= mode 3) "_.MVIEW" "_.-VPORTS"))
     (setq r (vl-catch-all-apply
               '(lambda ()
                  (if lk (command cm "_L" "_OFF" ent ""))
                  (command "_.MSPACE")
                  (setvar "CVPORT" vid)
                  (command "_.ZOOM" "_C" (list (car want) (cadr want) 0.0) h)
                  (command "_.PSPACE")
                  (if lk (command cm "_L" "_ON" ent "")))))
     (gop-cancel)
     (if (vl-catch-all-error-p r) (gop-log (strcat "    loi: " (vl-catch-all-error-message r))))
     (if (/= (strcase (getvar "CTAB")) (strcase *gop-cur-lay*)) (gop-setvar "CTAB" *gop-cur-lay*)))
    (T nil))
  (gop-close (gop-vp-center ent) want))

(defun gop-shift-vps (lay dx dy / ss i ent e n ok m fl)
  (setq *gop-cur-lay* lay)
  (gop-setvar "CTAB" lay)
  (gop-log (strcat "  CTAB=" (getvar "CTAB")))
  (setq ss (gop-viewports lay) i 0 n 0)
  (if ss
    (while (< i (sslength ss))
      (setq ent (ssname ss i) e (entget ent))
      (if (not (gop-vp-paper-p e))
        (progn
          (setq fl (cdr (assoc 90 e)) ok nil m 1)
          (gop-log (strcat "  vp" (itoa i) " id=" (vl-princ-to-string (cdr (assoc 69 e))) " co90=" (vl-princ-to-string fl)
                           " layer=" (vl-princ-to-string (cdr (assoc 8 e)))
                           " entmod-khong-doi=" (if (vl-catch-all-error-p (vl-catch-all-apply 'entmod (list e))) "LOI" (if (entmod e) "ok" "nil"))))
          (while (and (not ok) (<= m 4))
            (setq ok (gop-vp-try ent dx dy m))
            (gop-log (strcat "    cach " (itoa m) (if ok " -> DICH DUOC" " -> khong duoc")))
            (setq m (1+ m)))
          (if ok (setq n (1+ n)))))
      (setq i (1+ i))))
  (gop-log (strcat "  Da dich " (itoa n) " viewport trong [" lay "]"))
  (gop-setvar "CTAB" "Model")
  n)

;; vung bao cua cac doi tuong tao sau doi tuong `last`
(defun gop-newbbox (le / en bb r)
  (setq en (if le (entnext le) (entnext)))
  (while en
    (setq r (vl-catch-all-apply 'gop-ent-bbox (list (entget en))))
    (if (and r (not (vl-catch-all-error-p r))) (setq bb (gop-bb-union bb r)))
    (setq en (entnext en)))
  bb)

;; moi xref co ten chua KHUNG (vd "!CC1 XREF KHUNG A3_final") deu tro ve khung da dien thong tin du an
(defun gop-fix-frame-xrefs (path / b names nm)
  (setq b (tblnext "BLOCK" T) names nil)
  (while b
    (if (and (/= 0 (logand 4 (cdr (assoc 70 b)))) (wcmatch (strcase (cdr (assoc 2 b))) "*KHUNG*"))
      (setq names (cons (cdr (assoc 2 b)) names)))
    (setq b (tblnext "BLOCK")))
  (foreach nm names
    (command "_.-XREF" "_P" nm path)
    (command "_.-XREF" "_R" nm)
    (gop-log (strcat "Xref khung [" nm "] -> " path)))
  (if (null names) (gop-log "CANH BAO: khong co xref khung trong ban ve")))

;; kiem tra sau gop: viewport nao khong co doi tuong trong cua so nhin thi canh bao
(defun gop-verify (lays / allss bbl j e bb lay vps i ve win n ssx it sg)
  (setq *gop-bbc* nil bbl nil j 0)
  (setq allss (ssget "_X" '((410 . "Model"))))
  (if allss
    (while (< j (sslength allss))
      (setq e (ssname allss j))
      (setq bb (vl-catch-all-apply 'gop-ent-bbox (list (entget e))))
      (if (and bb (not (vl-catch-all-error-p bb))) (setq bbl (cons (cons e bb) bbl)))
      (setq j (1+ j))))
  (foreach lay lays
    (gop-setvar "CTAB" lay)
    (setq vps (gop-viewports lay) i 0)
    (if vps
      (while (< i (sslength vps))
        (setq ve (entget (ssname vps i)))
        (if (not (gop-vp-paper-p ve))
          (progn
            (setq win (gop-vp-window ve) n 0 ssx (ssadd))
            (foreach it bbl (if (gop-bb-hit (cdr it) win) (progn (ssadd (car it) ssx) (setq n (1+ n)))))
            (gop-log (strcat "KIEM TRA [" lay "] vp" (itoa i) ": " (itoa n) " doi tuong trong cua so " (vl-princ-to-string (car win)) "->" (vl-princ-to-string (cadr win))))
            (setq sg nil)
            (gop-setvar "CTAB" "Model")
            (vl-catch-all-apply '(lambda () (command "_.ZOOM" "_W" (car win) (cadr win))))
            (gop-cancel)
            (setq sg (ssget "_C" (car win) (cadr win)))
            (vl-catch-all-apply 'gop-hist (list sg (strcat lay " vp" (itoa i) " [ssget sau ZOOM W]")))
            (if (and (= n 0) sg (> (sslength sg) 0)) (setq n (sslength sg)))
            (gop-setvar "CTAB" lay)
            (if (> n 0) (vl-catch-all-apply 'gop-hist (list ssx (strcat lay " vp" (itoa i))))
              (gop-log (strcat "CANH BAO: layout [" lay "] viewport " (itoa i) " TRONG (khong co doi tuong trong vung nhin)")))))
        (setq i (1+ i)))))
  (gop-setvar "CTAB" "Model"))

;; log vi tri mau cua doi tuong tao sau `le` (de biet noi dung roi o dau)
(defun gop-sample-new (le / en e ty cnt k)
  (setq en (if le (entnext le) (entnext)) cnt nil k 0)
  (while (and en (< k 40))
    (setq e (entget en) ty (cdr (assoc 0 e)))
    (if (and (member ty '("MTEXT" "TEXT" "INSERT" "OLE2FRAME" "LWPOLYLINE" "WIPEOUT" "MULTILEADER" "LINE"))
             (< (if (setq cnt (cdr (assoc ty *gop-smp*))) cnt 0) 3))
      (progn
        (setq *gop-smp* (if (assoc ty *gop-smp*) (subst (cons ty (1+ (if cnt cnt 0))) (assoc ty *gop-smp*) *gop-smp*) (cons (cons ty 1) *gop-smp*)))
        (setq k (1+ k))
        (gop-log (strcat "    mau " ty " layer=" (vl-princ-to-string (cdr (assoc 8 e))) " p10=" (vl-princ-to-string (cdr (assoc 10 e))) " ten=" (vl-princ-to-string (cdr (assoc 2 e))) " scale=" (vl-princ-to-string (cdr (assoc 41 e)))))))
    (setq en (entnext en))))

(defun gop-unique-name (nm / base k)
  (setq base nm k 1)
  (while (member (strcase nm) (mapcar 'strcase (gop-layoutlist)))
    (setq k (1+ k) nm (strcat base " (" (itoa k) ")")))
  nm)

(defun gop-merge ( / ss n lay new before le nb newlays insu0)
  (setq *error* gop-err)
  (gop-init)
  (setq insu0 (getvar "INSUNITS"))
  (gop-log (strcat "Ban gop: INSUNITS=" (vl-princ-to-string insu0) " UCSORG=" (vl-princ-to-string (getvar "UCSORG")) " MEASUREMENT=" (vl-princ-to-string (getvar "MEASUREMENT"))))
  (command "_.UCS" "_W")
  (gop-setvar "INSUNITS" 0)
  (gop-setvar "INSUNITSDEFSOURCE" 0)
  (gop-setvar "INSUNITSDEFTARGET" 0)
  ;; 1) don dep khung/model cua file nen
  (gop-setvar "CTAB" "Model")
  (setq ss (ssget "_X" '((410 . "Model"))))
  (if ss (command "_.ERASE" ss ""))
  ;; 2) doi ten layout cu de khong trung
  (setq n 0)
  (foreach l (gop-layoutlist)
    (setq n (1+ n))
    (command "_.-LAYOUT" "_R" l (strcat "GOPTMP" (itoa n))))
  (setq *gop-tmp* (gop-layoutlist))
  ;; 3) tung nguon
  (foreach s *gop-sources*   ;; (ma src wb dx dy tep-ten-layout)
    (gop-log (strcat "=== Nguon " (nth 0 s) " ==="))
    (gop-setvar "CTAB" "Model")
    (gop-setvar "CLAYER" "0")
    (setq le (entlast))
    (command "_.-INSERT" (nth 2 s) (list (nth 3 s) (nth 4 s) 0.0) 1 1 0)
    (command "_.EXPLODE" (entlast))
    (setq *gop-smp* nil)
    (gop-sample-new le)
    (setq nb (gop-newbbox le))
    (gop-log (strcat "  Offset dx=" (rtos (nth 3 s) 2 1) " dy=" (rtos (nth 4 s) 2 1) "; vung noi dung moi thuc te: " (vl-princ-to-string nb)))
    (setq ss (ssget "_X" '((410 . "Model"))))
    (gop-log (strcat "  Da chen + ra model space; model co " (itoa (if ss (sslength ss) 0)) " doi tuong"))
    (vl-catch-all-apply 'gop-hist (list ss "Model sau chen"))
    (foreach lay (gop-read-lines (nth 5 s))
      (setq before (gop-layoutlist))
      (command "_.-LAYOUT" "_T" (nth 1 s) lay)
      (if (equal before (gop-layoutlist))
        (gop-log (strcat "  KHONG chep duoc layout [" lay "]"))
        (progn
          (setq new (gop-unique-name (gop-safe-name (strcat (nth 0 s) " - " lay))))
          (command "_.-LAYOUT" "_R" lay new)
          (gop-log (strcat "  Layout -> [" new "]"))
          (setq newlays (cons new newlays))
          (gop-shift-vps new (nth 3 s) (nth 4 s))))))
  ;; 4) xoa layout tam, sua duong dan xref khung
  (foreach l *gop-tmp* (command "_.-LAYOUT" "_D" l))
  (gop-setvar "INSUNITS" insu0)
  (gop-fix-frame-xrefs (cadr (car *gop-xrefs*)))
  ;; 4b) kiem tra: moi viewport phai co doi tuong trong cua so nhin
  (gop-setvar "CTAB" "Model")
  (vl-catch-all-apply 'gop-verify (list (reverse newlays)))
  ;; 5) don dep (tuy chon)
  (if *gop-purge*
    (progn (command "_.-PURGE" "_A" "*" "_N") (command "_.-PURGE" "_A" "*" "_N")))
  (gop-log (strcat "Layout cuoi: " (vl-princ-to-string (gop-layoutlist))))
  (command "_.SAVEAS" "2018" *gop-out*)
  (if (findfile *gop-out*) (gop-done T) (gop-done nil)))

(princ "\n[GOP] da nap gopdwg.lsp")
(princ)
