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

;; vung bao (xmin ymin xmax ymax) cua tap chon, qua vla-getboundingbox; nil neu khong tinh duoc
(defun gop-ss-bbox (ss / i k x0 y0 x1 y1 r)
  (setq i 0 k 0)
  (while (< i (sslength ss))
    (setq r (vl-catch-all-apply
      '(lambda ( / o mn mx)
         (setq o (vlax-ename->vla-object (ssname ss i)))
         (vla-getboundingbox o 'mn 'mx)
         (setq mn (vlax-safearray->list mn) mx (vlax-safearray->list mx))
         (setq x0 (if x0 (min x0 (car mn)) (car mn)) y0 (if y0 (min y0 (cadr mn)) (cadr mn))
               x1 (if x1 (max x1 (car mx)) (car mx)) y1 (if y1 (max y1 (cadr mx)) (cadr mx)))
         (setq k (1+ k)))))
    (setq i (1+ i)))
  (if x0 (list x0 y0 x1 y1 k)))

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
                       lyr fz)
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
  ;; chan doan model space
  (setq allss (ssget "_X" '((410 . "Model"))))
  (gop-log (strcat "Model co " (itoa (if allss (sslength allss) 0)) " doi tuong; EXTMIN=" (vl-princ-to-string (getvar "EXTMIN")) " EXTMAX=" (vl-princ-to-string (getvar "EXTMAX"))))
  (setq fz 0 lyr (tblnext "LAYER" T))
  (while lyr
    (if (or (= 1 (logand 1 (cdr (assoc 70 lyr)))) (< (cdr (assoc 62 lyr)) 0)) (setq fz (1+ fz)))
    (setq lyr (tblnext "LAYER")))
  (gop-log (strcat "So layer dong bang/tat: " (itoa fz)))
  (setq bb nil)
  (if allss
    (vl-catch-all-apply
      '(lambda ()
         (setq bb (gop-ss-bbox allss))
         (gop-log (strcat "Vung bao model: " (vl-princ-to-string bb)))
         (if bb
           (progn
             (setq cw (ssget "_C" (list (- (car bb) 10.0) (- (cadr bb) 10.0) 0.0) (list (+ (caddr bb) 10.0) (+ (cadddr bb) 10.0) 0.0)))
             (gop-log (strcat "Thu ssget _C toan vung: " (itoa (if cw (sslength cw) 0)) " doi tuong")))))))
  ;; pha B: chon trong model theo cua so tung viewport
  (foreach e (reverse vl)
    (setq win (gop-vp-window e))
    (setq xmin (if xmin (min xmin (car (car win))) (car (car win)))
          ymin (if ymin (min ymin (cadr (car win))) (cadr (car win)))
          xmax (if xmax (max xmax (car (cadr win))) (car (cadr win)))
          ymax (if ymax (max ymax (cadr (cadr win))) (cadr (cadr win))))
    (setq s (ssget "_C" (car win) (cadr win)) j 0)
    (gop-log (strcat "  cua so " (vl-princ-to-string (car win)) " -> " (vl-princ-to-string (cadr win))
                     " chon duoc " (itoa (if s (sslength s) 0))))
    (if s (while (< j (sslength s)) (ssadd (ssname s j) un) (setq j (1+ j)))))
  ;; du phong: cua so khong chon duoc gi -> lay toan bo model, vung lay theo doi tuong that
  (if (and xmin (= (sslength un) 0) allss bb (< (- (caddr bb) (car bb)) (* 6.0 (- xmax xmin))) (< (- (cadddr bb) (cadr bb)) (* 6.0 (- ymax ymin))))
    (progn
      (gop-log "Chon theo cua so khong duoc doi tuong nao; DU PHONG: lay toan bo model space")
      (setq j 0)
      (while (< j (sslength allss)) (ssadd (ssname allss j) un) (setq j (1+ j)))
      (if bb (setq xmin (car bb) ymin (cadr bb) xmax (caddr bb) ymax (cadddr bb)))))
  (if (and xmin (> (sslength un) 0))
    (progn
      (gop-log (strcat "Chon " (itoa (sslength un)) " doi tuong; vung " (rtos xmin 2 1) "," (rtos ymin 2 1) " -> " (rtos xmax 2 1) "," (rtos ymax 2 1)))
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
(defun gop-shift-vps (lay dx dy / ss i ent e c tg e2 n ok)
  (gop-setvar "CTAB" lay)
  (gop-log (strcat "  CTAB=" (getvar "CTAB")))
  (setq ss (gop-viewports lay) i 0 n 0)
  (if ss
    (while (< i (sslength ss))
      (setq ent (ssname ss i) e (entget ent))
      (if (not (gop-vp-paper-p e))
        (progn
          (setq c (cdr (assoc 12 e)) tg (cdr (assoc 17 e)) ok nil)
          (setq e2 (subst (cons 12 (list (+ (car c) dx) (+ (cadr c) dy) (if (caddr c) (caddr c) 0.0))) (assoc 12 e) e))
          (if (entmod e2) (setq ok T)
            ;; du phong: dich diem nhin (17) thay vi tam (12)
            (if (and tg (not (vl-catch-all-error-p
                  (vl-catch-all-apply 'vla-put-target
                    (list (vlax-ename->vla-object ent) (vlax-3d-point (list (+ (car tg) dx) (+ (cadr tg) dy) (caddr tg))))))))
              (setq ok T)))
          (if ok (setq n (1+ n)) (gop-log (strcat "  Khong dich duoc viewport " (itoa i) " trong [" lay "]")))))
      (setq i (1+ i))))
  (gop-log (strcat "  Da dich " (itoa n) " viewport trong [" lay "]"))
  (gop-setvar "CTAB" "Model")
  n)

(defun gop-unique-name (nm / base k)
  (setq base nm k 1)
  (while (member (strcase nm) (mapcar 'strcase (gop-layoutlist)))
    (setq k (1+ k) nm (strcat base " (" (itoa k) ")")))
  nm)

(defun gop-merge ( / ss n lay new before)
  (setq *error* gop-err)
  (gop-init)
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
    (command "_.-INSERT" (nth 2 s) (list (nth 3 s) (nth 4 s) 0.0) 1 1 0)
    (command "_.EXPLODE" (entlast))
    (setq ss (ssget "_X" '((410 . "Model"))))
    (gop-log (strcat "  Da chen + ra model space; model co " (itoa (if ss (sslength ss) 0)) " doi tuong"))
    (foreach lay (gop-read-lines (nth 5 s))
      (setq before (gop-layoutlist))
      (command "_.-LAYOUT" "_T" (nth 1 s) lay)
      (if (equal before (gop-layoutlist))
        (gop-log (strcat "  KHONG chep duoc layout [" lay "]"))
        (progn
          (setq new (gop-unique-name (gop-safe-name (strcat (nth 0 s) " - " lay))))
          (command "_.-LAYOUT" "_R" lay new)
          (gop-log (strcat "  Layout -> [" new "]"))
          (gop-shift-vps new (nth 3 s) (nth 4 s))))))
  ;; 4) xoa layout tam, sua duong dan xref khung
  (foreach l *gop-tmp* (command "_.-LAYOUT" "_D" l))
  (foreach x *gop-xrefs*   ;; (ten duongdan)
    (if (tblsearch "BLOCK" (car x))
      (progn
        (command "_.-XREF" "_P" (car x) (cadr x))
        (command "_.-XREF" "_R" (car x))
        (gop-log (strcat "Xref [" (car x) "] -> " (cadr x))))
      (gop-log (strcat "Khong co xref [" (car x) "] trong ban ve"))))
  ;; 5) don dep (tuy chon)
  (if *gop-purge*
    (progn (command "_.-PURGE" "_A" "*" "_N") (command "_.-PURGE" "_A" "*" "_N")))
  (gop-log (strcat "Layout cuoi: " (vl-princ-to-string (gop-layoutlist))))
  (command "_.SAVEAS" "2018" *gop-out*)
  (if (findfile *gop-out*) (gop-done T) (gop-done nil)))

(princ "\n[GOP] da nap gopdwg.lsp")
(princ)
