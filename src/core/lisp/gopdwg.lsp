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

;; accoreconsole doc group 68 khong tin cay (luon 0 voi layout khong hien hanh) -> khong dung de loc
(defun gop-vp-off-p (e) nil)

;; cua so model ma viewport dang nhin (2 diem), co le 3%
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
(defun gop-extract ( / all un xmin ymin xmax ymax lay vps i e win s j res n nf)
  (setq *error* gop-err)
  (gop-init)
  (setq all (gop-layoutlist) un (ssadd) n 0)
  (gop-setvar "CTAB" "Model")
  (if (/= (strcase (getvar "CTAB")) "MODEL") (command "_.MODEL"))
  (gop-log (strcat "CTAB hien tai: " (getvar "CTAB")))
  (foreach idx *gop-layouts*
    (setq lay (nth idx all))
    (if (null lay)
      (gop-log (strcat "Khong co layout so " (itoa idx)))
      (progn
        (setq vps (gop-viewports lay) i 0)
        (gop-log (strcat "Layout [" lay "]: " (itoa (if vps (sslength vps) 0)) " viewport"))
        (if vps
          (while (< i (sslength vps))
            (setq e (entget (ssname vps i)))
            (gop-log (strcat "  vp" (itoa i) " id=" (vl-princ-to-string (cdr (assoc 69 e)))
                             " status=" (vl-princ-to-string (cdr (assoc 68 e)))
                             " rong=" (vl-princ-to-string (cdr (assoc 40 e))) " cao=" (vl-princ-to-string (cdr (assoc 41 e)))
                             " caonhin=" (vl-princ-to-string (cdr (assoc 45 e)))
                             " tam12=" (vl-princ-to-string (cdr (assoc 12 e))) " dich17=" (vl-princ-to-string (cdr (assoc 17 e)))
                             " paper=" (if (gop-vp-paper-p e) "co" "khong") " off=" (if (gop-vp-off-p e) "co" "khong")))
            (if (and (not (gop-vp-paper-p e)) (not (gop-vp-off-p e)))
              (progn
                (setq win (gop-vp-window e))
                (setq xmin (if xmin (min xmin (car (car win))) (car (car win)))
                      ymin (if ymin (min ymin (cadr (car win))) (cadr (car win)))
                      xmax (if xmax (max xmax (car (cadr win))) (car (cadr win)))
                      ymax (if ymax (max ymax (cadr (cadr win))) (cadr (cadr win))))
                (setq s (ssget "_C" (car win) (cadr win)) j 0)
                (gop-log (strcat "    cua so " (vl-princ-to-string (car win)) " -> " (vl-princ-to-string (cadr win))
                                 " chon duoc " (itoa (if s (sslength s) 0))))
                (if s (while (< j (sslength s)) (ssadd (ssname s j) un) (setq j (1+ j))))))
            (setq i (1+ i)))))))
;; du phong: chon theo cua so khong duoc -> lay toan bo model space (nang hon nhung chay duoc)
  (if (and xmin (= (sslength un) 0))
    (progn
      (gop-log "Chon theo cua so khong duoc doi tuong nao; DU PHONG: lay toan bo model space")
      (setq s (ssget "_X" '((410 . "Model"))) j 0)
      (if s (while (< j (sslength s)) (ssadd (ssname s j) un) (setq j (1+ j))))))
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
(defun gop-shift-vps (lay dx dy / ss i e c e2 n)
  (setq ss (gop-viewports lay) i 0 n 0)
  (if ss
    (while (< i (sslength ss))
      (setq e (entget (ssname ss i)))
      (if (not (gop-vp-paper-p e))
        (progn
          (setq c (cdr (assoc 12 e)))
          (setq e2 (subst (cons 12 (list (+ (car c) dx) (+ (cadr c) dy))) (assoc 12 e) e))
          (if (entmod e2) (setq n (1+ n)) (gop-log (strcat "entmod viewport LOI trong [" lay "]")))))
      (setq i (1+ i))))
  (gop-log (strcat "  Da dich " (itoa n) " viewport trong [" lay "]"))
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
    (gop-log "  Da chen + ra model space")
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
