Attribute VB_Name = "modETABS"
'==========================================================================
' KIEM TRA THEP DAM - ETABS qua cau noi Python (etabs_bridge.py)
' Excel/VBA chi lo nut bam va doc/ghi o; Python (comtypes) noi chuyen voi ETABS.
' Don vi: b,h,L (mm); M (kNm); Q (kN)
'==========================================================================
Option Explicit

Private mTenMsg As String

Private Const SH_CFG As String = "CauHinh"
Private Const SH_DATA As String = "ETABS_Data"
Private Const SH_KT As String = "KiemTra"
Private Const FIRST_ROW As Long = 10
Private Const MAX_ROW As Long = 3009          ' toi da 3000 hang (1000 dam)
Private Const COMBO_ROW0 As Long = 55
Private Const COMBO_N As Long = 60

'----------------------------------------------------------------------
' Goi Python: tra ve True neu thanh cong. Loi -> hien noi dung log.
'----------------------------------------------------------------------
Private Function TepTam(ByVal ten As String) As String
    TepTam = Environ("TEMP") & "\" & ten
End Function

Private Function DuongDanScript() As String
    Dim p As String
    p = ThisWorkbook.Path & "\etabs_bridge.py"
    If Dir(p) = "" Then p = ThisWorkbook.Path & "\py\etabs_bridge.py"
    DuongDanScript = p
End Function

Private Function DocTep(ByVal f As String) As String
    Dim n As Integer, s As String, ln As String
    If Dir(f) = "" Then Exit Function
    n = FreeFile
    Open f For Input As #n
    Do While Not EOF(n)
        Line Input #n, ln
        s = s & ln & vbLf
    Loop
    Close #n
    DocTep = s
End Function

Private Function ChayBridge(ByVal lenh As String, ByVal tepRa As String, Optional ByVal tepCfg As String = "") As Boolean
    Dim script As String: script = DuongDanScript()
    If Dir(script) = "" Then
        MsgBox "Khong thay etabs_bridge.py canh file Excel:" & vbCrLf & script, vbCritical: Exit Function
    End If
    Dim py As String: py = Trim(CStr(ThisWorkbook.Names("k_py").RefersToRange.Value))
    If Len(py) = 0 Then py = "py -3"
    Dim log As String: log = TepTam("etabs_bridge.log")
    If Dir(tepRa) <> "" Then Kill tepRa
    If Dir(log) <> "" Then Kill log
    Dim cmd As String
    cmd = "cmd /c ""(" & py & " """ & script & """ " & lenh & " --out """ & tepRa & """"
    If Len(tepCfg) > 0 Then cmd = cmd & " --cfg """ & tepCfg & """"
    cmd = cmd & ") > """ & log & """ 2>&1"""
    Dim rc As Long
    Application.StatusBar = "Dang ket noi ETABS (Python)..."
    rc = CreateObject("WScript.Shell").Run(cmd, 0, True)
    Application.StatusBar = False
    If rc <> 0 Or Dir(tepRa) = "" Then
        Dim msg As String: msg = Trim(DocTep(log))
        If Len(msg) = 0 Then msg = "Khong chay duoc Python. Kiem tra lenh Python trong CauHinh (vi du: py -3) va da cai comtypes (Cai_Python.bat)."
        MsgBox msg, vbExclamation, "Ket noi ETABS"
        Exit Function
    End If
    ChayBridge = True
End Function

'----------------------------------------------------------------------
Public Sub KiemTraKetNoi()
    Dim f As String: f = TepTam("etabs_status.txt")
    If Not ChayBridge("ping", f) Then Exit Sub
    Dim s As String: s = DocTep(f)
    Dim kh As String
    If InStr(s, "locked=True") > 0 Then kh = "Da phan tich (khoa)" Else kh = "CHUA phan tich - hay Run Analysis"
    MsgBox "KET NOI THANH CONG" & vbCrLf & Replace(s, "locked=" & IIf(InStr(s, "locked=True") > 0, "True", "False"), "") & vbCrLf & "Trang thai: " & kh, vbInformation, "ETABS"
End Sub

Public Sub NapDanhSachCombo()
    Dim f As String: f = TepTam("etabs_combos.txt")
    If Not ChayBridge("combos", f) Then Exit Sub
    Dim ds() As String, i As Long, r As Long, n As Long
    ds = Split(Replace(DocTep(f), vbCr, ""), vbLf)
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_CFG)
    Dim old As Object: Set old = CreateObject("Scripting.Dictionary")
    For i = 0 To COMBO_N - 1
        r = COMBO_ROW0 + i
        If Len(ws.Cells(r, 2).Value) > 0 Then old(CStr(ws.Cells(r, 2).Value)) = Array(ws.Cells(r, 3).Value, ws.Cells(r, 4).Value, ws.Cells(r, 5).Value)
    Next
    ws.Range(ws.Cells(COMBO_ROW0, 2), ws.Cells(COMBO_ROW0 + COMBO_N - 1, 5)).ClearContents
    For i = 0 To UBound(ds)
        If Len(Trim(ds(i))) > 0 Then
            If n >= COMBO_N Then MsgBox "Chi nap duoc " & COMBO_N & " combo dau tien.", vbInformation: Exit For
            r = COMBO_ROW0 + n
            ws.Cells(r, 2).Value = Trim(ds(i))
            If old.Exists(Trim(ds(i))) Then
                ws.Cells(r, 3).Value = old(Trim(ds(i)))(0): ws.Cells(r, 4).Value = old(Trim(ds(i)))(1): ws.Cells(r, 5).Value = old(Trim(ds(i)))(2)
            End If
            n = n + 1
        End If
    Next
    ws.Activate
    ws.Range("C" & COMBO_ROW0).Select
    MsgBox "Da nap " & n & " combo." & vbCrLf & "Hay chon combo: NHAP DUP vao o (hoac chon x trong danh sach) o cot" & vbCrLf & _
           "CD (cuong do) - NH (ngan han) - DH (dai han), roi bam '3. Lay du lieu ETABS'.", vbInformation
End Sub

Private Function VietCfg(ByVal f As String) As Long
    ' ghi cfg; tra ve so combo CD
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_CFG)
    Dim n As Integer: n = FreeFile
    Dim r As Long, k As Long, tag As Variant, nCD As Long
    Open f For Output As #n
    Print #n, "cface=" & Replace(CStr(ThisWorkbook.Names("k_cface").RefersToRange.Value / 1000#), ",", ".")
    For r = COMBO_ROW0 To COMBO_ROW0 + COMBO_N - 1
        If Len(ws.Cells(r, 2).Value) > 0 Then
            If LCase(Trim(CStr(ws.Cells(r, 3).Value))) = "x" Then Print #n, "CD=" & ws.Cells(r, 2).Value: nCD = nCD + 1
            If LCase(Trim(CStr(ws.Cells(r, 4).Value))) = "x" Then Print #n, "NH=" & ws.Cells(r, 2).Value
            If LCase(Trim(CStr(ws.Cells(r, 5).Value))) = "x" Then Print #n, "DH=" & ws.Cells(r, 2).Value
        End If
    Next
    Close #n
    VietCfg = nCD
End Function

Public Sub LayDuLieuETABS()
    Dim cfg As String: cfg = TepTam("etabs_cfg.txt")
    Dim f As String: f = TepTam("etabs_out.csv")
    If VietCfg(cfg) = 0 Then
        ThisWorkbook.Worksheets(SH_CFG).Activate
        ThisWorkbook.Worksheets(SH_CFG).Range("C" & COMBO_ROW0).Select
        MsgBox "Chua chon combo CUONG DO. Da chuyen sang sheet CauHinh:" & vbCrLf & _
               "NHAP DUP vao o cot CD / NH / DH de danh dau x, roi bam lai '3. Lay du lieu ETABS'." & vbCrLf & _
               "(Chua co danh sach combo thi bam '2. Nap combo' truoc.)", vbExclamation
        Exit Sub
    End If
    If Not ChayBridge("extract", f, cfg) Then Exit Sub

    Dim wsD As Worksheet, wsK As Worksheet
    Set wsD = ThisWorkbook.Worksheets(SH_DATA): Set wsK = ThisWorkbook.Worksheets(SH_KT)
    Dim ln() As String, fl() As String, i As Long, r As Long, nDam As Long, key As String
    ln = Split(Replace(DocTep(f), vbCr, ""), vbLf)
    Application.ScreenUpdating = False
    For i = 0 To UBound(ln)
        If Len(Trim(ln(i))) > 0 Then
            fl = Split(ln(i), ",")
            If UBound(fl) >= 13 Then
                key = fl(1) & "|" & fl(5)
                r = TimHang(wsD, key)
                If r = 0 Then
                    r = HangTrong(wsD)
                    If r = 0 Then MsgBox "Het cho (toi da " & (MAX_ROW - FIRST_ROW + 1) & " hang).", vbExclamation: Exit For
                    wsK.Cells(r, 2).Value = fl(1)
                    wsK.Cells(r, 5).Value = fl(5)
                End If
                DangKyTenDam fl(0), fl(1), fl(13)
                wsD.Cells(r, 1).Value = fl(0): wsD.Cells(r, 2).Value = fl(1)
                wsD.Cells(r, 3).Value = Val(fl(2)): wsD.Cells(r, 4).Value = Val(fl(3)): wsD.Cells(r, 5).Value = Val(fl(4))
                wsD.Cells(r, 6).Value = fl(5)
                wsD.Cells(r, 7).Value = Val(fl(6)): wsD.Cells(r, 8).Value = Val(fl(7)): wsD.Cells(r, 9).Value = Val(fl(8))
                wsD.Cells(r, 10).Value = Val(fl(9)): wsD.Cells(r, 11).Value = Val(fl(10))
                wsD.Cells(r, 12).Value = Val(fl(11)): wsD.Cells(r, 13).Value = Val(fl(12))
                If fl(5) = "Start" Then nDam = nDam + 1
            End If
        End If
    Next
    Application.ScreenUpdating = True
    Dim tenMsg As String: tenMsg = LayTenDamCAD(True)          ' tu lay ten dam CAD (group CAD- trong ETABS)
    Application.Calculate
    MsgBox "Da lay " & nDam & " dam tu ETABS." & vbCrLf & tenMsg & vbCrLf & "Hay nhap bo tri thep o sheet KiemTra.", vbInformation
End Sub

Private Function LastRow() As Long
    ' hang cuoi dang co cong thuc (TinhToan cot A)
    LastRow = ThisWorkbook.Worksheets("TinhToan").Cells(ThisWorkbook.Worksheets("TinhToan").Rows.Count, 1).End(xlUp).Row
End Function

Private Sub MoRongHang(ByVal n As Long)
    ' keo cong thuc xuong them n hang (KiemTra, TinhToan, ETABS_Data), xoa du lieu nhap o hang moi
    Dim l As Long: l = LastRow()
    If l + n > MAX_ROW Then n = MAX_ROW - l
    If n <= 0 Then Exit Sub
    Dim nm As Variant, ws As Worksheet, c As Long
    Application.ScreenUpdating = False
    For Each nm In Array(SH_KT, SH_DATA, "TinhToan")
        Set ws = ThisWorkbook.Worksheets(nm)
        Select Case nm
            Case SH_KT: c = 47
            Case SH_DATA: c = 14
            Case Else: c = ws.Cells(9, ws.Columns.Count).End(xlToLeft).Column
        End Select
        ws.Range(ws.Cells(l, 1), ws.Cells(l, c)).Copy ws.Range(ws.Cells(l + 1, 1), ws.Cells(l + n, c))
    Next
    Application.CutCopyMode = False
    With ThisWorkbook.Worksheets(SH_KT)
        .Range("B" & l + 1 & ":B" & l + n).ClearContents
        .Range("E" & l + 1 & ":E" & l + n).ClearContents
        .Range("U" & l + 1 & ":W" & l + n).ClearContents
        .Range("AJ" & l + 1 & ":AU" & l + n).ClearContents
    End With
    ThisWorkbook.Worksheets(SH_DATA).Range("A" & l + 1 & ":M" & l + n).ClearContents
    Application.ScreenUpdating = True
End Sub

Private Sub DangKyTenDam(ByVal tang As String, ByVal ten As String, ByVal nhan As String)
    ' them dam ETABS vao sheet TenDam (neu chua co); cot D (ten theo CAD) do nguoi dung nhap
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets("TenDam")
    Dim r As Long
    For r = 10 To 1009
        If ws.Cells(r, 2).Value = ten Then Exit Sub
        If Len(ws.Cells(r, 2).Value) = 0 Then
            ws.Cells(r, 1).Value = tang: ws.Cells(r, 2).Value = ten: ws.Cells(r, 3).Value = nhan
            Exit Sub
        End If
    Next
End Sub

Public Sub MoBangTenDam()
    ThisWorkbook.Worksheets("TenDam").Activate
    ThisWorkbook.Worksheets("TenDam").Range("D10").Select
End Sub

Private Function TimHang(ws As Worksheet, ByVal key As String) As Long
    Dim r As Long
    For r = FIRST_ROW To LastRow()
        If ws.Cells(r, 14).Value = key Then TimHang = r: Exit Function
    Next
End Function

Private Function HangTrong(ws As Worksheet) As Long
    Dim r As Long
    For r = FIRST_ROW To LastRow()
        If Len(ws.Cells(r, 2).Value) = 0 Then HangTrong = r: Exit Function
    Next
    MoRongHang 300                                   ' het cho -> mo rong them 300 hang
    For r = FIRST_ROW To LastRow()
        If Len(ws.Cells(r, 2).Value) = 0 Then HangTrong = r: Exit Function
    Next
End Function

'----------------------------------------------------------------------
' Xoa du lieu / tinh lai / xuat PDF
'----------------------------------------------------------------------
Public Sub XoaDuLieuCu()
    If MsgBox("XOA TOAN BO du lieu cu?" & vbCrLf & "- Noi luc, b, h, L trong ETABS_Data" & vbCrLf & _
              "- Dam ETABS, vi tri, bo tri thep, thep dai trong KiemTra" & vbCrLf & "(Cong thuc, cau hinh va bang TenDam [ten CAD] KHONG bi xoa)", _
              vbYesNo + vbExclamation, "Xoa du lieu cu") = vbNo Then Exit Sub
    Dim wsD As Worksheet, wsK As Worksheet
    Set wsD = ThisWorkbook.Worksheets(SH_DATA): Set wsK = ThisWorkbook.Worksheets(SH_KT)
    Application.ScreenUpdating = False
    wsD.Range("A" & FIRST_ROW & ":M" & MAX_ROW).ClearContents
    wsK.Range("B" & FIRST_ROW & ":B" & MAX_ROW).ClearContents
    wsK.Range("E" & FIRST_ROW & ":E" & MAX_ROW).ClearContents
    wsK.Range("U" & FIRST_ROW & ":W" & MAX_ROW).ClearContents
    wsK.Range("AJ" & FIRST_ROW & ":AU" & MAX_ROW).ClearContents
    Application.ScreenUpdating = True
    Application.Calculate
    MsgBox "Da xoa du lieu cu. Bam 'Lay du lieu ETABS' de nap mo hinh moi.", vbInformation
End Sub

Public Sub XoaNoiLuc()
    If MsgBox("Xoa noi luc / kich thuoc ETABS (giu ten dam, vi tri va bo tri thep)?", vbYesNo + vbQuestion, "Xoa noi luc") = vbNo Then Exit Sub
    ThisWorkbook.Worksheets(SH_DATA).Range("C" & FIRST_ROW & ":M" & MAX_ROW).ClearContents
    Application.Calculate
End Sub

Public Sub TinhLai()
    Application.CalculateFull
    Dim n As Long: n = Application.WorksheetFunction.CountIf(ThisWorkbook.Worksheets(SH_KT).Range("AH" & FIRST_ROW & ":AH" & MAX_ROW), "NG")
    MsgBox "Xong. So hang NG: " & n, IIf(n > 0, vbExclamation, vbInformation)
End Sub

Public Sub XuatPDF()
    Dim p As String: p = ThisWorkbook.Path
    If Len(p) = 0 Then p = Environ("USERPROFILE") & "\Desktop"
    Dim f As String: f = p & "\KiemTraDam_" & Format(Now, "yyyymmdd_hhnn") & ".pdf"
    ThisWorkbook.Worksheets(SH_KT).ExportAsFixedFormat Type:=0, Filename:=f, OpenAfterPublish:=True
End Sub

'----------------------------------------------------------------------
' Nut bam
'----------------------------------------------------------------------
Public Sub Auto_Open()
    TaoNut
End Sub

Public Sub TaoNut()
    On Error Resume Next
    TaoNutTrenSheet ThisWorkbook.Worksheets(SH_KT), "F", 6
    TaoNutTrenSheet ThisWorkbook.Worksheets(SH_CFG), "B", 2
    TaoNutTrenSheet ThisWorkbook.Worksheets(SH_DATA), "A", 5
End Sub

Private Sub TaoNutTrenSheet(ws As Worksheet, ByVal cot As String, ByVal hang As Long)
    Dim b As Object, i As Long
    For Each b In ws.Buttons
        If Left(b.Name, 4) = "btn_" Then b.Delete
    Next
    Dim caps As Variant, macs As Variant
    caps = Array("1. Ket noi ETABS", "2. Nap combo", "3. Lay du lieu ETABS", "Ten dam CAD", "Lay ten dam tu ETABS", "Xoa du lieu cu", "Xoa noi luc (giu thep)", "Tinh lai", "Xuat PDF")
    macs = Array("KiemTraKetNoi", "NapDanhSachCombo", "LayDuLieuETABS", "MoBangTenDam", "LayTenDamTuETABS", "XoaDuLieuCu", "XoaNoiLuc", "TinhLai", "XuatPDF")
    Dim x0 As Double, y0 As Double
    x0 = ws.Range(cot & hang).Left: y0 = ws.Range(cot & hang).Top
    For i = 0 To UBound(caps)
        Set b = ws.Buttons.Add(x0 + i * 128, y0 + 2, 122, 26)
        b.Name = "btn_" & i
        b.Caption = caps(i)
        b.OnAction = macs(i)
        b.Font.Bold = True
    Next
End Sub

'----------------------------------------------------------------------
' TEN DAM CAD TU ETABS (CAD -> ETABS -> Excel), khong duoc thi tu file CSV cua AutoCAD (CAD -> Excel)
'  - Plugin AutoCAD: CE_TENDAM (text song song canh dam) hoac CE_NHAPTEN dua ten vao ETABS
'    thanh group "CAD-<ten>".  etabs_tendam.py doc group nay.
'  - Khop dam theo Unique name (TenDam cot B); khong co thi Tang|Nhan (A|C).
'  - Ghi TenDam cot D (ten CAD), cot F (STT: dam lien tuc lien so nhau), cot G (Nhip).
'----------------------------------------------------------------------
Public Sub LayTenDamTuETABS()
    Dim m As String: m = LayTenDamCAD(False)
    If Len(m) > 0 Then MsgBox m, vbInformation, "Ten dam CAD"
End Sub

' imLang = True: goi tu LayDuLieuETABS (khong hoi, khong bao loi, chi tra thong bao)
Private Function LayTenDamCAD(ByVal imLang As Boolean) As String
    Dim lyDo As String, f As String
    f = CsvTuETABS(lyDo)
    If f <> "" Then
        If NapTenTuTep(f, "ETABS") > 0 Then LayTenDamCAD = LastTenMsg: Exit Function
        lyDo = "ETABS chua co group 'CAD-<ten dam>' (chay CE_TENDAM / CE_NHAPTEN trong AutoCAD khi dang noi ETABS)."
    End If
    Dim csv As String: csv = CsvMoiNhat()
    If imLang Then
        If csv <> "" Then
            If NapTenTuTep(csv, "file " & Mid(csv, InStrRev(csv, "\") + 1)) > 0 Then LayTenDamCAD = LastTenMsg: Exit Function
        End If
        LayTenDamCAD = "Ten dam CAD: chua lay duoc (" & lyDo & ") - bam 'Lay ten dam tu ETABS' hoac nhap tay o sheet TenDam."
        Exit Function
    End If
    Dim hoi As String
    hoi = "Khong lay duoc ten dam tu ETABS:" & vbCrLf & lyDo & vbCrLf & vbCrLf & "Lay tu file CSV cua AutoCAD (CE_XUATTEN)?"
    If csv <> "" Then hoi = hoi & vbCrLf & vbCrLf & "File moi nhat canh file Excel:" & vbCrLf & csv & vbCrLf & "(Yes = dung file nay, No = chon file khac)"
    Dim tl As VbMsgBoxResult
    tl = MsgBox(hoi, IIf(csv <> "", vbYesNoCancel, vbOKCancel) Or vbQuestion, "Ten dam CAD")
    If tl = vbCancel Then Exit Function
    If tl = vbNo Or csv = "" Then
        Dim v As Variant
        On Error Resume Next: ChDir ThisWorkbook.Path: On Error GoTo 0
        v = Application.GetOpenFilename("CSV ten dam (*.csv),*.csv", , "Chon file CSV xuat tu AutoCAD (CE_XUATTEN)")
        If VarType(v) = vbBoolean Then Exit Function
        csv = CStr(v)
    End If
    If NapTenTuTep(csv, "file " & Mid(csv, InStrRev(csv, "\") + 1)) > 0 Then LayTenDamCAD = LastTenMsg
End Function

Private Function LastTenMsg() As String
    LastTenMsg = mTenMsg
End Function

Private Function CsvTuETABS(ByRef lyDo As String) As String
    Dim script As String: script = ThisWorkbook.Path & "\etabs_tendam.py"
    If Dir(script) = "" Then lyDo = "Khong thay etabs_tendam.py canh file Excel.": Exit Function
    If Dir(ThisWorkbook.Path & "\etabs_bridge.py") = "" Then lyDo = "Khong thay etabs_bridge.py canh file Excel.": Exit Function
    Dim py As String
    On Error Resume Next
    py = Trim(CStr(ThisWorkbook.Names("k_py").RefersToRange.Value))
    On Error GoTo 0
    If Len(py) = 0 Then py = "py -3"
    Dim f As String: f = TepTam("etabs_tendam.csv")
    Dim lg As String: lg = TepTam("etabs_tendam.log")
    If Dir(f) <> "" Then Kill f
    If Dir(lg) <> "" Then Kill lg
    Dim cmd As String
    cmd = "cmd /c ""(" & py & " """ & script & """ --out """ & f & """) > """ & lg & """ 2>&1"""
    Application.StatusBar = "Dang doc ten dam CAD tu ETABS..."
    Dim rc As Long: rc = CreateObject("WScript.Shell").Run(cmd, 0, True)
    Application.StatusBar = False
    If rc <> 0 Or Dir(f) = "" Then
        lyDo = Trim(DocTep(lg))
        If Len(lyDo) = 0 Then lyDo = "Khong chay duoc Python hoac chua mo ETABS."
        Exit Function
    End If
    CsvTuETABS = f
End Function

Private Function CsvMoiNhat() As String
    Dim fso As Object: Set fso = CreateObject("Scripting.FileSystemObject")
    Dim fi As Object, best As Object
    On Error Resume Next
    For Each fi In fso.GetFolder(ThisWorkbook.Path).Files
        If LCase(fi.Name) Like "*_tendam.csv" Then
            If best Is Nothing Then
                Set best = fi
            ElseIf fi.DateLastModified > best.DateLastModified Then
                Set best = fi
            End If
        End If
    Next
    If Not best Is Nothing Then CsvMoiNhat = best.Path
End Function

Private Function DocUtf8(ByVal f As String) As String
    On Error GoTo loi
    Dim st As Object: Set st = CreateObject("ADODB.Stream")
    st.Type = 2: st.Charset = "utf-8": st.Open: st.LoadFromFile f
    DocUtf8 = st.ReadText: st.Close
    Exit Function
loi:
    DocUtf8 = ""
End Function

Private Function TachDong(ByVal s As String) As Variant
    Dim res() As String, n As Long, cur As String, q As Boolean, i As Long, ch As String
    ReDim res(0 To 20)
    For i = 1 To Len(s)
        ch = Mid(s, i, 1)
        If q Then
            If ch = """" Then
                If Mid(s, i + 1, 1) = """" Then cur = cur & """": i = i + 1 Else q = False
            Else
                cur = cur & ch
            End If
        ElseIf ch = """" Then
            q = True
        ElseIf ch = "," Or ch = ";" Or ch = vbTab Then
            res(n) = cur: cur = "": n = n + 1
            If n > UBound(res) Then ReDim Preserve res(0 To n + 20)
        Else
            cur = cur & ch
        End If
    Next
    res(n) = cur
    ReDim Preserve res(0 To n)
    TachDong = res
End Function

' Doc CSV (Story, Label, UniqueName, TenDamCAD, STT, Nhip, ...) -> TenDam. Tra ve so dam co ten.
Private Function NapTenTuTep(ByVal f As String, ByVal nguon As String) As Long
    Dim s As String: s = Replace(DocUtf8(f), vbCr, "")
    If Left(s, 1) = ChrW(&HFEFF) Then s = Mid(s, 2)
    Dim ds() As String: ds = Split(s, vbLf)
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets("TenDam")
    Dim byU As Object, byL As Object
    Set byU = CreateObject("Scripting.Dictionary"): Set byL = CreateObject("Scripting.Dictionary")
    byU.CompareMode = vbTextCompare: byL.CompareMode = vbTextCompare
    Dim r As Long, last As Long
    For r = 10 To 1009
        If Len(ws.Cells(r, 2).Value) = 0 And Len(ws.Cells(r, 3).Value) = 0 Then Exit For
        If Len(ws.Cells(r, 2).Value) > 0 Then byU(CStr(ws.Cells(r, 2).Value)) = r
        byL(CStr(ws.Cells(r, 1).Value) & "|" & CStr(ws.Cells(r, 3).Value)) = r
        last = r
    Next
    Dim i As Long, c As Variant, n As Long, moi As Long, k As String
    Application.ScreenUpdating = False
    For i = 0 To UBound(ds)
        If Len(Trim(ds(i))) > 0 Then
            c = TachDong(ds(i))
            If UBound(c) >= 3 Then
                If LCase(Trim(c(2))) <> "uniquename" And Len(Trim(c(3))) > 0 Then
                    r = 0
                    If byU.Exists(Trim(c(2))) Then r = byU(Trim(c(2)))
                    If r = 0 Then
                        k = Trim(c(0)) & "|" & Trim(c(1))
                        If byL.Exists(k) Then r = byL(k)
                    End If
                    If r = 0 And Len(Trim(c(2))) > 0 Then          ' dam chua co trong bang -> them
                        If last = 0 Then last = 9
                        last = last + 1
                        If last > 1009 Then Exit For
                        r = last: moi = moi + 1
                        ws.Cells(r, 1).Value = Trim(c(0)): ws.Cells(r, 2).Value = Trim(c(2)): ws.Cells(r, 3).Value = Trim(c(1))
                        byU(Trim(c(2))) = r
                    End If
                    If r > 0 Then
                        ws.Cells(r, 4).Value = Trim(c(3))
                        If UBound(c) >= 4 Then ws.Cells(r, 6).Value = IIf(IsNumeric(c(4)) And Len(Trim(c(4))) > 0, Val(c(4)), "")
                        If UBound(c) >= 7 Then ws.Cells(r, 7).Value = IIf(IsNumeric(c(5)) And Len(Trim(c(5))) > 0, Val(c(5)), "")
                        n = n + 1
                    End If
                End If
            End If
        End If
    Next
    ws.Range("F9").Value = "STT (thu tu dam lien tuc)": ws.Range("G9").Value = "Nhip"
    Application.ScreenUpdating = True
    mTenMsg = "Ten dam CAD tu " & nguon & ": " & n & " dam co ten" & IIf(moi > 0, " (them " & moi & " dam moi vao sheet TenDam)", "") & "."
    NapTenTuTep = n
End Function
