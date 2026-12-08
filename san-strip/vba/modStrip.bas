Attribute VB_Name = "modStrip"
'==========================================================================
' KIEM TRA THEP SAN THEO STRIP - ETABS qua cau noi Python (etabs_bridge.py)
' Noi luc strip: M (kNm), V (kN) TONG tren be rong strip; bang tu chia cho B.
'==========================================================================
Option Explicit

Private Const SH_CFG As String = "CauHinh"
Private Const SH_DATA As String = "ETABS_Data"
Private Const SH_KT As String = "KiemTra"
Private Const SH_STRIP As String = "Strip"
Private Const FIRST_ROW As Long = 10
Private Const MAX_ROW As Long = 6009
Private Const COMBO_ROW0 As Long = 55
Private Const COMBO_N As Long = 60
Private Const STRIP_LAST As Long = 309

'---------------------------------------------------------------- goi Python
Private Function TepTam(ByVal ten As String) As String
    TepTam = Environ("TEMP") & "\" & ten
End Function

Private Function DuongDanScript() As String
    Dim p As String
    p = ThisWorkbook.Path & "\etabs_bridge.py"
    If Dir(p) = "" Then p = ThisWorkbook.Path & "\py\etabs_bridge.py"
    If Dir(p) = "" Then p = ThisWorkbook.Path & "\..\dam-etabs\etabs_bridge.py"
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
    Application.StatusBar = "Dang ket noi ETABS (Python)..."
    Dim rc As Long: rc = CreateObject("WScript.Shell").Run(cmd, 0, True)
    Application.StatusBar = False
    If rc <> 0 Or Dir(tepRa) = "" Then
        Dim msg As String: msg = Trim(DocTep(log))
        If Len(msg) = 0 Then msg = "Khong chay duoc Python. Kiem tra lenh Python trong CauHinh (vi du: py -3) va da cai comtypes (Cai_Python.bat)."
        MsgBox msg, vbExclamation, "Ket noi ETABS"
        Exit Function
    End If
    ChayBridge = True
End Function

'---------------------------------------------------------------- ket noi / combo
Public Sub KiemTraKetNoi()
    Dim f As String: f = TepTam("etabs_status.txt")
    If Not ChayBridge("ping", f) Then Exit Sub
    Dim s As String: s = DocTep(f)
    Dim kh As String
    If InStr(s, "locked=True") > 0 Then kh = "Da phan tich (khoa)" Else kh = "CHUA phan tich - hay Run Analysis"
    MsgBox "KET NOI THANH CONG" & vbCrLf & s & "Trang thai: " & kh, vbInformation, "ETABS"
End Sub

Public Sub LietKeBangStrip()
    Dim f As String: f = TepTam("etabs_tables.txt")
    If Not ChayBridge("tables", f) Then Exit Sub
    Dim s As String: s = Trim(DocTep(f))
    If Len(s) = 0 Then s = "(khong co bang nao chua chu 'Strip' - mo hinh co Design Strip chua?)"
    MsgBox "Bang du lieu ETABS co chu 'Strip':" & vbCrLf & s & vbCrLf & vbCrLf & _
           "Neu bang Strip Forces khac ten, nhap ten bang vao CauHinh (o 'Ten bang Strip Forces').", vbInformation, "ETABS"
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
    MsgBox "Da nap " & n & " combo." & vbCrLf & "Hay chon combo: NHAP DUP vao o cot CD (cuong do) - NH (ngan han) - DH (dai han)," & vbCrLf & _
           "roi bam '3. Lay strip ETABS'.", vbInformation
End Sub

Private Function VietCfg(ByVal f As String) As Long
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_CFG)
    Dim n As Integer: n = FreeFile
    Dim r As Long, nCD As Long
    Open f For Output As #n
    Print #n, "cface=0"
    If Len(Trim(CStr(ThisWorkbook.Names("k_tab").RefersToRange.Value))) > 0 Then Print #n, "table=" & Trim(CStr(ThisWorkbook.Names("k_tab").RefersToRange.Value))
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

'---------------------------------------------------------------- hang
Private Function LastRow() As Long
    With ThisWorkbook.Worksheets("TinhToan")
        LastRow = .Cells(.Rows.Count, 1).End(xlUp).Row
    End With
End Function

Private Sub MoRongHang(ByVal n As Long)
    Dim l As Long: l = LastRow()
    If l + n > MAX_ROW Then n = MAX_ROW - l
    If n <= 0 Then Exit Sub
    Dim nm As Variant, ws As Worksheet, c As Long
    Application.ScreenUpdating = False
    For Each nm In Array(SH_KT, SH_DATA, "TinhToan")
        Set ws = ThisWorkbook.Worksheets(nm)
        Select Case nm
            Case SH_KT: c = ws.Cells(9, ws.Columns.Count).End(xlToLeft).Column
            Case SH_DATA: c = 10
            Case Else: c = ws.Cells(9, ws.Columns.Count).End(xlToLeft).Column
        End Select
        ws.Range(ws.Cells(l, 1), ws.Cells(l, c)).Copy ws.Range(ws.Cells(l + 1, 1), ws.Cells(l + n, c))
    Next
    Application.CutCopyMode = False
    ThisWorkbook.Worksheets(SH_DATA).Range("A" & l + 1 & ":I" & l + n).ClearContents
    Application.ScreenUpdating = True
End Sub

'---------------------------------------------------------------- lay strip
Public Sub LayStripETABS()
    Dim cfg As String: cfg = TepTam("etabs_cfg.txt")
    Dim f As String: f = TepTam("etabs_out.csv")
    If VietCfg(cfg) = 0 Then
        ThisWorkbook.Worksheets(SH_CFG).Activate
        ThisWorkbook.Worksheets(SH_CFG).Range("C" & COMBO_ROW0).Select
        MsgBox "Chua chon combo CUONG DO. Da chuyen sang sheet CauHinh:" & vbCrLf & _
               "NHAP DUP vao o cot CD / NH / DH de danh dau x, roi bam lai '3. Lay strip ETABS'." & vbCrLf & _
               "(Chua co danh sach combo thi bam '2. Nap combo' truoc.)", vbExclamation
        Exit Sub
    End If
    If Not ChayBridge("strips", f, cfg) Then Exit Sub

    Dim wsD As Worksheet: Set wsD = ThisWorkbook.Worksheets(SH_DATA)
    Dim ln() As String, fl() As String, i As Long, r As Long, nRow As Long, key As String
    Dim idx As Object: Set idx = CreateObject("Scripting.Dictionary")
    For r = FIRST_ROW To LastRow()
        If Len(wsD.Cells(r, 1).Value) > 0 Then idx(CStr(wsD.Cells(r, 1).Value) & "|" & Format(CDbl(wsD.Cells(r, 2).Value) * 1000, "0")) = r
    Next
    Dim strips As Object: Set strips = CreateObject("Scripting.Dictionary")
    ln = Split(Replace(DocTep(f), vbCr, ""), vbLf)
    Application.ScreenUpdating = False
    For i = 0 To UBound(ln)
        If Len(Trim(ln(i))) > 0 Then
            fl = Split(ln(i), ",")
            If UBound(fl) >= 8 Then
                key = fl(0) & "|" & Format(Val(fl(1)) * 1000, "0")
                If idx.Exists(key) Then
                    r = idx(key)
                Else
                    r = HangTrong(wsD)
                    If r = 0 Then MsgBox "Het cho (toi da " & (MAX_ROW - FIRST_ROW + 1) & " hang).", vbExclamation: Exit For
                    idx(key) = r
                End If
                wsD.Cells(r, 1).Value = fl(0): wsD.Cells(r, 2).Value = Val(fl(1))
                Dim k As Long
                For k = 2 To 8: wsD.Cells(r, k + 1).Value = Val(fl(k)): Next
                strips(fl(0)) = 1
                nRow = nRow + 1
            End If
        End If
    Next
    Dim s As Variant
    For Each s In strips.Keys: DangKyStrip CStr(s): Next
    Application.ScreenUpdating = True
    Application.Calculate
    MsgBox "Da lay " & strips.Count & " strip (" & nRow & " tram) tu ETABS." & vbCrLf & _
           "Hay khai bao B, h, L va thep d/a cua tung strip o sheet Strip.", vbInformation
End Sub

Private Function HangTrong(ws As Worksheet) As Long
    Dim r As Long, l As Long: l = LastRow()
    For r = FIRST_ROW To l
        If Len(ws.Cells(r, 1).Value) = 0 Then HangTrong = r: Exit Function
    Next
    MoRongHang 500
    For r = l + 1 To LastRow()
        If Len(ws.Cells(r, 1).Value) = 0 Then HangTrong = r: Exit Function
    Next
End Function

Private Sub DangKyStrip(ByVal ten As String)
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_STRIP)
    Dim r As Long
    For r = 10 To STRIP_LAST
        If ws.Cells(r, 1).Value = ten Then Exit Sub
        If Len(ws.Cells(r, 1).Value) = 0 Then ws.Cells(r, 1).Value = ten: Exit Sub
    Next
End Sub

Public Sub MoBangStrip()
    ThisWorkbook.Worksheets(SH_STRIP).Activate
    ThisWorkbook.Worksheets(SH_STRIP).Range("B10").Select
End Sub

'---------------------------------------------------------------- xoa / tinh lai / pdf
Public Sub XoaDuLieuCu()
    If MsgBox("XOA du lieu strip cu trong ETABS_Data?" & vbCrLf & "(Khai bao Strip - ten CAD, B, h, thep - KHONG bi xoa)", vbYesNo + vbExclamation, "Xoa du lieu cu") = vbNo Then Exit Sub
    ThisWorkbook.Worksheets(SH_DATA).Range("A" & FIRST_ROW & ":I" & MAX_ROW).ClearContents
    Application.Calculate
    MsgBox "Da xoa du lieu cu. Bam '3. Lay strip ETABS' de nap lai.", vbInformation
End Sub

Public Sub XoaKhaiBaoStrip()
    If MsgBox("XOA TOAN BO khai bao Strip (ten CAD, B, h, L, thep)?", vbYesNo + vbExclamation, "Xoa khai bao Strip") = vbNo Then Exit Sub
    ThisWorkbook.Worksheets(SH_STRIP).Range("A10:Q" & STRIP_LAST).ClearContents
    Application.Calculate
End Sub

Public Sub TinhLai()
    Application.CalculateFull
    Dim n As Long: n = Application.WorksheetFunction.CountIf(ThisWorkbook.Worksheets(SH_KT).Range("AC" & FIRST_ROW & ":AC" & MAX_ROW), "NG")
    MsgBox "Xong. So tram NG: " & n, IIf(n > 0, vbExclamation, vbInformation)
End Sub

Public Sub XuatPDF()
    Dim p As String: p = ThisWorkbook.Path
    If Len(p) = 0 Then p = Environ("USERPROFILE") & "\Desktop"
    Dim f As String: f = p & "\KiemTraSan_" & Format(Now, "yyyymmdd_hhnn") & ".pdf"
    ThisWorkbook.Worksheets(SH_KT).ExportAsFixedFormat Type:=0, Filename:=f, OpenAfterPublish:=True
End Sub

'---------------------------------------------------------------- nut bam
Public Sub Auto_Open()
    TaoNut
End Sub

Public Sub TaoNut()
    On Error Resume Next
    TaoNutTrenSheet ThisWorkbook.Worksheets(SH_KT), "D", 6
    TaoNutTrenSheet ThisWorkbook.Worksheets(SH_CFG), "B", 2
    TaoNutTrenSheet ThisWorkbook.Worksheets(SH_STRIP), "A", 5
    TaoNutTrenSheet ThisWorkbook.Worksheets(SH_DATA), "A", 5
End Sub

Private Sub TaoNutTrenSheet(ws As Worksheet, ByVal cot As String, ByVal hang As Long)
    Dim b As Object, i As Long
    For Each b In ws.Buttons
        If Left(b.Name, 4) = "btn_" Then b.Delete
    Next
    Dim caps As Variant, macs As Variant
    caps = Array("1. Ket noi ETABS", "2. Nap combo", "3. Lay strip ETABS", "Khai bao Strip", "Liet ke bang Strip", "Xoa du lieu cu", "Tinh lai", "Xuat PDF")
    macs = Array("KiemTraKetNoi", "NapDanhSachCombo", "LayStripETABS", "MoBangStrip", "LietKeBangStrip", "XoaDuLieuCu", "TinhLai", "XuatPDF")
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
