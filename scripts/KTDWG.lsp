;; KTDWG.lsp - Liet ke layout, layer, block/xref, thuoc tinh, chu trong layout
;; Cach dung: mo file DWG -> go APPLOAD -> chon file nay -> go lenh KTDWG
;; Ket qua ghi vao <ten-ban-ve>_baocao.txt cung thu muc voi ban ve
(vl-load-com)

(defun ktdwg-attribs (en f / e ed)
  ;; in cac ATTRIB cua mot INSERT
  (setq e (entnext en))
  (while (and e (/= "SEQEND" (cdr (assoc 0 (entget e)))))
    (setq ed (entget e))
    (if (= "ATTRIB" (cdr (assoc 0 ed)))
      (write-line
        (strcat "      ATTRIB " (cdr (assoc 2 ed)) " = " (cdr (assoc 1 ed))) f))
    (setq e (entnext e))))

(defun c:KTDWG ( / fn f d b flag nm ss i en ed)
  (setq fn (strcat (getvar "DWGPREFIX")
                   (vl-filename-base (getvar "DWGNAME"))
                   "_baocao.txt"))
  (setq f (open fn "w"))
  (if (not f)
    (princ (strcat "\nKhong ghi duoc file: " fn))
    (progn
      (write-line (strcat "FILE: " (getvar "DWGNAME")
                          "   ACADVER=" (getvar "ACADVER")
                          "   INSUNITS=" (itoa (getvar "INSUNITS"))) f)

      (write-line "\n=== LAYOUT ===" f)
      (foreach l (layoutlist) (write-line l f))

      (write-line "\n=== LAYER ===" f)
      (setq d (tblnext "LAYER" T))
      (while d
        (write-line (cdr (assoc 2 d)) f)
        (setq d (tblnext "LAYER")))

      (write-line "\n=== BLOCK / XREF (khong tinh block an danh) ===" f)
      (setq b (tblnext "BLOCK" T))
      (while b
        (setq nm (cdr (assoc 2 b)) flag (cdr (assoc 70 b)))
        (if (not (wcmatch nm "`**"))
          (write-line
            (strcat nm
                    (if (= 4 (logand 4 flag))
                      (strcat "   [XREF] duong dan: " (cdr (assoc 1 b)))
                      ""))
            f))
        (setq b (tblnext "BLOCK")))

      (write-line "\n=== INSERT/XREF DAT TRONG LAYOUT ===" f)
      (setq ss (ssget "_X" '((0 . "INSERT") (410 . "~Model"))))
      (if ss
        (progn
          (setq i 0)
          (while (< i (sslength ss))
            (setq en (ssname ss i) ed (entget en))
            (write-line
              (strcat "Layout [" (cdr (assoc 410 ed)) "]  block: "
                      (cdr (assoc 2 ed))
                      "  tai " (vl-princ-to-string (cdr (assoc 10 ed)))
                      "  ty le X=" (rtos (cdr (assoc 41 ed)) 2 4))
              f)
            (if (= 1 (cdr (assoc 66 ed))) (ktdwg-attribs en f))
            (setq i (1+ i)))))

      (write-line "\n=== VIEWPORT TRONG LAYOUT ===" f)
      (setq ss (ssget "_X" '((0 . "VIEWPORT") (410 . "~Model"))))
      (if ss
        (write-line (strcat "Tong so viewport: " (itoa (sslength ss))) f))

      (write-line "\n=== CHU (TEXT/MTEXT) TRONG LAYOUT ===" f)
      (setq ss (ssget "_X" '((0 . "TEXT,MTEXT") (410 . "~Model"))))
      (if ss
        (progn
          (setq i 0)
          (while (< i (sslength ss))
            (setq ed (entget (ssname ss i)))
            (write-line
              (strcat "[" (cdr (assoc 410 ed)) "] "
                      (cdr (assoc 1 ed)))
              f)
            (setq i (1+ i)))))

      (close f)
      (princ (strcat "\nDa ghi: " fn))))
  (princ))
(princ "\nDa nap KTDWG. Go KTDWG de chay.")
(princ)
