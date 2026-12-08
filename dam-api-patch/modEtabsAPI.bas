Attribute VB_Name = "modEtabsAPI"
'==========================================================================
' THAY COPY/PASTE + KEO CONG THUC THU CONG BANG API ETABS
'  - Lay 2 bang 'Beam Forces' va 'Frame Assignments - Sections' qua cau noi Python
'    ghi vao sheet 'Etabs data' (A:J va M:T) dung vi tri nhu truoc
'  - Giu ten dam CAD (cot U) va STT (cot V) theo khoa Story|Label
'  - Tu keo cong thuc sheet 'loc sl' (A:Z) dung so dam
'==========================================================================
Option Explicit

Private Const SH_API As String = "ETABS API"
Private Const SH_ED As String = "Etabs data"
Private Const SH_LOC As String = "loc sl"
Private Const COMBO_R0 As Long = 12
Private Const COMBO_N As Long = 150
Private Const MAP_N As Long = 3000

'---------------------------------------------------------------- sheet cau hinh
Public Sub EtabsApi_TaoSheet()
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Worksheets(SH_API)
    On Error GoTo 0
    If Not ws Is Nothing Then Exit Sub
    Set ws = ThisWorkbook.Worksheets.Add(After:=ThisWorkbook.Worksheets(SH_ED))
    ws.Name = SH_API
    ws.Tab.Color = RGB(0, 176, 240)
    ws.Cells.Font.Name = "Arial": ws.Cells.Font.Size = 10
    With ws.Range("B1:I1")
        .Merge: .Value = "KET NOI ETABS (API) - THAY COPY/PASTE": .Font.Bold = True: .Font.Size = 14
        .Interior.Color = RGB(98, 230, 200): .HorizontalAlignment = xlCenter
    End With
    ws.Range("B3").Value = "Lenh chay Python": ws.Range("C3").Value = "py -3"
    ws.Range("C3").Interior.Color = RGB(255, 242, 204): ws.Range("C3").Font.Color = RGB(0, 0, 255)
    ws.Range("D3").Value = "(cai 1 lan: Cai_Python.bat; etabs_bridge.py de CANH file Excel)"
    DatDonViTietDien ws
    ws.Range("B5").Value = "Cach dung:"
    ws.Range("B5").Font.Bold = True
    ws.Range("B6").Value = "1) Mo ETABS, mo mo hinh, Run Analysis.   2) Bam 'Nap combo' roi chon x o cot 'Chon' (combo dung de lay luc)."
    ws.Range("B7").Value = "3) (Tuy chon) chon cac dam can lay trong ETABS - khong chon = lay tat ca dam.   4) Bam 'Lay du lieu ETABS (API)'."
    ws.Range("B8").Value = "Ten dam CAD (cot U sheet 'Etabs data') va STT (cot V) duoc nho theo Story|Label o bang ben phai; chi can nhap 1 lan."
    ws.Range("B10").Value = "Ten combo ETABS": ws.Range("C10").Value = "Chon (x)"
    ws.Range("F9").Value = "Bang nho ten dam CAD (tu cap nhat, co the sua tay)"
    ws.Range("F10").Value = "Story": ws.Range("G10").Value = "Label": ws.Range("H10").Value = "Ten dam CAD": ws.Range("I10").Value = "STT"
    Dim hdr As Variant
    For Each hdr In Array("B10:C10", "F10:I10")
        With ws.Range(hdr)
            .Font.Bold = True: .Interior.Color = RGB(98, 230, 200): .HorizontalAlignment = xlCenter
            .Borders.LineStyle = xlContinuous
        End With
    Next
    With ws.Range("C" & COMBO_R0 & ":C" & COMBO_R0 + COMBO_N - 1)
        .Interior.Color = RGB(255, 242, 204): .Font.Color = RGB(0, 0, 255): .HorizontalAlignment = xlCenter
        .Validation.Delete
        .Validation.Add Type:=xlValidateList, AlertStyle:=xlValidAlertStop, Formula1:="x"
    End With
    ws.Columns("A").ColumnWidth = 2: ws.Columns("B").ColumnWidth = 34: ws.Columns("C").ColumnWidth = 14
    ws.Columns("D:E").ColumnWidth = 10: ws.Columns("F").ColumnWidth = 14: ws.Columns("G").ColumnWidth = 12
    ws.Columns("H").ColumnWidth = 22: ws.Columns("I").ColumnWidth = 8
    EtabsApi_TaoNut
End Sub

Private Function Sh() As Worksheet
    EtabsApi_TaoSheet
    Set Sh = ThisWorkbook.Worksheets(SH_API)
End Function

'---------------------------------------------------------------- goi Python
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

Private Function ChayBridge(ByVal lenh As String, ByVal tepRa As String, Optional ByVal tepCfg As String = "", Optional ByVal tepRa2 As String = "") As Boolean
    Dim script As String: script = DuongDanScript()
    If Dir(script) = "" Then
        MsgBox "Khong thay etabs_bridge.py canh file Excel:" & vbCrLf & script, vbCritical: Exit Function
    End If
    Dim py As String: py = Trim(CStr(Sh().Range("C3").Value))
    If Len(py) = 0 Then py = "py -3"
    Dim log As String: log = TepTam("etabs_bridge.log")
    If Dir(tepRa) <> "" Then Kill tepRa
    If Len(tepRa2) > 0 Then If Dir(tepRa2) <> "" Then Kill tepRa2
    If Dir(log) <> "" Then Kill log
    Dim cmd As String
    cmd = "cmd /c ""(" & py & " """ & script & """ " & lenh & " --out """ & tepRa & """"
    If Len(tepRa2) > 0 Then cmd = cmd & " --out2 """ & tepRa2 & """"
    If Len(tepCfg) > 0 Then cmd = cmd & " --cfg """ & tepCfg & """"
    cmd = cmd & ") > """ & log & """ 2>&1"""
    Application.StatusBar = "Dang lay du lieu tu ETABS (Python)..."
    Dim rc As Long: rc = CreateObject("WScript.Shell").Run(cmd, 0, True)
    Application.StatusBar = False
    If rc <> 0 Or Dir(tepRa) = "" Then
        Dim msg As String: msg = Trim(DocTep(log))
        If Len(msg) = 0 Then msg = "Khong chay duoc Python. Kiem tra lenh Python (sheet '" & SH_API & "', o C3) va da cai comtypes (Cai_Python.bat)."
        MsgBox msg, vbExclamation, "Ket noi ETABS"
        Exit Function
    End If
    ChayBridge = True
End Function

'---------------------------------------------------------------- kiem tra ket noi / combo
Public Sub EtabsApi_KiemTraKetNoi()
    Dim f As String: f = TepTam("etabs_status.txt")
    If Not ChayBridge("ping", f) Then Exit Sub
    Dim s As String: s = DocTep(f)
    Dim kh As String
    If InStr(s, "locked=True") > 0 Then kh = "Da phan tich (khoa)" Else kh = "CHUA phan tich - hay Run Analysis"
    MsgBox "KET NOI THANH CONG" & vbCrLf & s & "Trang thai: " & kh, vbInformation, "ETABS"
End Sub

Public Sub EtabsApi_NapCombo()
    Dim f As String: f = TepTam("etabs_combos.txt")
    If Not ChayBridge("combos", f) Then Exit Sub
    Dim ws As Worksheet: Set ws = Sh()
    Dim ds() As String, i As Long, r As Long, n As Long
    ds = Split(Replace(DocTep(f), vbCr, ""), vbLf)
    Dim old As Object: Set old = CreateObject("Scripting.Dictionary")
    For r = COMBO_R0 To COMBO_R0 + COMBO_N - 1
        If Len(ws.Cells(r, 2).Value) > 0 Then old(CStr(ws.Cells(r, 2).Value)) = ws.Cells(r, 3).Value
    Next
    ws.Range("B" & COMBO_R0 & ":C" & COMBO_R0 + COMBO_N - 1).ClearContents
    For i = 0 To UBound(ds)
        If Len(Trim(ds(i))) > 0 Then
            If n >= COMBO_N Then MsgBox "Chi nap duoc " & COMBO_N & " combo dau tien.", vbInformation: Exit For
            r = COMBO_R0 + n
            ws.Cells(r, 2).Value = Trim(ds(i))
            If old.Exists(Trim(ds(i))) Then ws.Cells(r, 3).Value = old(Trim(ds(i)))
            n = n + 1
        End If
    Next
    ws.Activate
    ws.Range("C" & COMBO_R0).Select
    MsgBox "Da nap " & n & " combo. Hay chon x o cot 'Chon' cho cac combo can lay noi luc," & vbCrLf & "roi bam 'Lay du lieu ETABS (API)'.", vbInformation
End Sub

Private Function VietCfg(ByVal f As String) As Long
    Dim ws As Worksheet: Set ws = Sh()
    Dim n As Integer: n = FreeFile
    Dim r As Long, k As Long
    Open f For Output As #n
    Print #n, "cface=0"
    For r = COMBO_R0 To COMBO_R0 + COMBO_N - 1
        If Len(ws.Cells(r, 2).Value) > 0 Then
            If LCase(Trim(CStr(ws.Cells(r, 3).Value))) = "x" Then Print #n, "CD=" & ws.Cells(r, 2).Value: k = k + 1
        End If
    Next
    Close #n
    VietCfg = k
End Function

'---------------------------------------------------------------- doc CSV
Private Function DocDong(ByVal f As String) As Variant
    Dim s As String: s = Replace(DocTep(f), vbCr, "")
    Dim ds() As String, i As Long, n As Long
    ds = Split(s, vbLf)
    Dim out() As String: ReDim out(0 To UBound(ds))
    For i = 0 To UBound(ds)
        If Len(Trim(ds(i))) > 0 Then out(n) = ds(i): n = n + 1
    Next
    If n = 0 Then DocDong = Array() Else ReDim Preserve out(0 To n - 1): DocDong = out
End Function

'---------------------------------------------------------------- LAY DU LIEU (thay copy/paste)
Public Sub EtabsApi_LayDuLieu()
    Dim cfg As String: cfg = TepTam("etabs_cfg.txt")
    Dim f1 As String: f1 = TepTam("etabs_forces.csv")
    Dim f2 As String: f2 = TepTam("etabs_assign.csv")
    If VietCfg(cfg) = 0 Then
        Sh().Activate
        Sh().Range("C" & COMBO_R0).Select
        MsgBox "Chua chon combo. Da chuyen sang sheet '" & SH_API & "':" & vbCrLf & _
               "bam 'Nap combo' roi chon x o cot 'Chon', sau do bam lai.", vbExclamation
        Exit Sub
    End If
    If Not ChayBridge("beamdata", f1, cfg, f2) Then Exit Sub

    Dim fr As Variant, ar As Variant: fr = DocDong(f1): ar = DocDong(f2)
    Dim nF As Long, nA As Long: nF = UBound(fr) + 1: nA = UBound(ar) + 1
    If nF <= 0 Or nA <= 0 Then MsgBox "ETABS khong tra ve du lieu dam (kiem tra combo/phan tich).", vbExclamation: Exit Sub

    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_ED)
    Dim wsA As Worksheet: Set wsA = Sh()
    Application.ScreenUpdating = False
    Application.Calculation = xlCalculationManual

    ' --- 1. gom ten dam CAD / STT cu theo khoa Story|Label (bang nho + sheet hien tai)
    Dim mp As Object: Set mp = CreateObject("Scripting.Dictionary")
    Dim r As Long, k As String
    For r = COMBO_R0 To COMBO_R0 + MAP_N - 1
        If Len(wsA.Cells(r, 6).Value) = 0 And Len(wsA.Cells(r, 7).Value) = 0 Then Exit For
        mp(CStr(wsA.Cells(r, 6).Value) & "|" & CStr(wsA.Cells(r, 7).Value)) = Array(wsA.Cells(r, 8).Value, wsA.Cells(r, 9).Value)
    Next
    r = 4
    Do While Len(ws.Cells(r, 13).Value) > 0 Or Len(ws.Cells(r, 14).Value) > 0
        If Len(ws.Cells(r, 21).Value) > 0 Or Len(ws.Cells(r, 22).Value) > 0 Then
            mp(CStr(ws.Cells(r, 13).Value) & "|" & CStr(ws.Cells(r, 14).Value)) = Array(ws.Cells(r, 21).Value, ws.Cells(r, 22).Value)
        End If
        r = r + 1
    Loop

    ' --- 2. ghi 'Beam Forces' vao A4:J
    Dim i As Long, j As Long, p() As String
    ws.Range("A4:J20000").ClearContents
    Dim a1() As Variant: ReDim a1(1 To nF, 1 To 10)
    For i = 1 To nF
        p = Split(fr(i - 1), ",")
        a1(i, 1) = p(0): a1(i, 2) = p(1): a1(i, 3) = p(2)
        For j = 3 To 9: a1(i, j + 1) = Val(p(j)): Next
    Next
    ws.Range("B4").Resize(nF, 1).NumberFormat = "@"
    ws.Range("A4").Resize(nF, 10).Value = a1
    ws.Cells(1, "J").Value = nF

    ' --- 3. ghi 'Frame Assignments - Sections' vao M4:T + U,V (ten CAD / STT)
    ws.Range("M4:V20000").ClearContents
    Dim a2() As Variant: ReDim a2(1 To nA, 1 To 10)
    Dim thieu As Long
    For i = 1 To nA
        p = Split(ar(i - 1), ",")
        For j = 0 To 7: a2(i, j + 1) = p(j): Next
        k = p(0) & "|" & p(1)
        If mp.Exists(k) Then
            a2(i, 9) = mp(k)(0): a2(i, 10) = mp(k)(1)
        End If
        If Len(CStr(a2(i, 9))) = 0 Then thieu = thieu + 1
    Next
    ws.Range("N4").Resize(nA, 2).NumberFormat = "@"
    ws.Range("M4").Resize(nA, 10).Value = a2
    ws.Cells(1, "T").Value = nA

    ' --- 4. cap nhat bang nho
    wsA.Range("F" & COMBO_R0 & ":I" & COMBO_R0 + MAP_N - 1).ClearContents
    Dim key As Variant, q() As String, rr As Long: rr = COMBO_R0
    For Each key In mp.Keys
        q = Split(CStr(key), "|")
        wsA.Cells(rr, 6).Value = q(0): wsA.Cells(rr, 7).Value = q(1)
        wsA.Cells(rr, 8).Value = mp(key)(0): wsA.Cells(rr, 9).Value = mp(key)(1)
        rr = rr + 1
        If rr >= COMBO_R0 + MAP_N Then Exit For
    Next

    Application.Calculation = xlCalculationAutomatic
    Application.ScreenUpdating = True

    ' --- 5. tu keo cong thuc 'loc sl'
    EtabsApi_LocSoLieu
    MsgBox "Da lay tu ETABS: " & nA & " dam, " & nF & " dong noi luc." & vbCrLf & _
           IIf(thieu > 0, thieu & " dam chua co 'Ten dam CAD' (cot U sheet 'Etabs data') - nhap 1 lan, lan sau tu nho.", "Tat ca dam da co ten CAD."), vbInformation
End Sub

'---------------------------------------------------------------- LOC SO LIEU (thay keo thu cong)
Public Sub EtabsApi_LocSoLieu()
    Dim ed As Worksheet: Set ed = ThisWorkbook.Worksheets(SH_ED)
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_LOC)
    Dim n As Long: n = Val(ed.Cells(1, "T").Value)
    If n <= 0 Then
        Do While Len(ed.Cells(4 + n, 13).Value) > 0: n = n + 1: Loop
    End If
    If n <= 0 Then MsgBox "Chua co du lieu 'Etabs data'.", vbExclamation: Exit Sub
    Dim calc As Long: calc = Application.Calculation
    Application.ScreenUpdating = False
    Application.Calculation = xlCalculationManual
    SuaCongThucTietDien ws
    ws.Range("A5:Z20000").ClearContents
    If n > 1 Then ws.Range("A4:Z4").Copy ws.Range("A5:Z" & n + 3)
    Application.CutCopyMode = False
    Application.Calculation = calc
    Application.Calculate
    Application.ScreenUpdating = True
End Sub

' Chon don vi kich thuoc tiet dien dam (ten tiet dien ETABS, vd B60x60 / D200X400):
'   mm = so trong ten la mm | cm = so trong ten la cm (x10 ra mm) | Theo tien to = chu D -> mm, chu khac -> cm
Private Sub DatDonViTietDien(ws As Worksheet)
    ws.Range("B4").Value = "Don vi kich thuoc tiet dien"
    Dim v As String: v = CStr(ws.Range("C4").Value)
    If v <> "mm" And v <> "cm" Then ws.Range("C4").Value = "Theo tien to"
    With ws.Range("C4")
        .Interior.Color = RGB(255, 242, 204): .Font.Color = RGB(0, 0, 255): .HorizontalAlignment = xlCenter
        .Validation.Delete
        .Validation.Add Type:=xlValidateList, AlertStyle:=xlValidAlertStop, Formula1:="mm,cm,Theo tien to"
    End With
    ws.Range("D4").Value = "(Theo tien to: D200X400 = mm, B60x60 = cm. Doi xong bam 'Loc so lieu')"
End Sub

' Cot V (b) va W (h) cua 'loc sl': doc tiet dien dang <chu><b>X<h>, khong phan biet hoa/thuong, ra mm.
Private Sub SuaCongThucTietDien(ws As Worksheet)
    Dim a As Worksheet: Set a = Sh()
    DatDonViTietDien a
    Dim u As String, f0 As String, k As String, c As String
    u = "UPPER(U4)"
    c = "'" & SH_API & "'!$C$4"
    f0 = "MIN(FIND({0,1,2,3,4,5,6,7,8,9}," & u & "&""0123456789""))"
    k = "IF(" & c & "=""mm"",1,IF(" & c & "=""cm"",10,IF(LEFT(" & u & ",1)=""D"",1,10)))"
    On Error Resume Next
    ws.Range("V4").Formula = "=VALUE(MID(" & u & "," & f0 & ",FIND(""X""," & u & ")-" & f0 & "))*" & k
    If Err.Number <> 0 Then MsgBox "Khong ghi duoc cong thuc o V4 (co the dang nam trong vung mang): " & Err.Description, vbExclamation: Err.Clear
    ws.Range("W4").Formula = "=VALUE(MID(" & u & ",FIND(""X""," & u & ")+1,10))*" & k
    If Err.Number <> 0 Then MsgBox "Khong ghi duoc cong thuc o W4: " & Err.Description, vbExclamation: Err.Clear
    On Error GoTo 0
End Sub

'---------------------------------------------------------------- nut
Public Sub EtabsApi_TaoNut()
    On Error Resume Next
    TaoNut ThisWorkbook.Worksheets(SH_ED), "X", 1
    TaoNut ThisWorkbook.Worksheets(SH_LOC), "AB", 1
    TaoNut ThisWorkbook.Worksheets(SH_API), "B", 2
End Sub

Private Sub TaoNut(ws As Worksheet, ByVal cot As String, ByVal hang As Long)
    Dim b As Object, i As Long
    For Each b In ws.Buttons
        If Left(b.Name, 8) = "btn_api_" Then b.Delete
    Next
    Dim caps As Variant, macs As Variant
    caps = Array("1. Ket noi ETABS", "2. Nap combo", "3. Lay du lieu ETABS (API)", "Loc so lieu (tu dong)")
    macs = Array("EtabsApi_KiemTraKetNoi", "EtabsApi_NapCombo", "EtabsApi_LayDuLieu", "EtabsApi_LocSoLieu")
    Dim x0 As Double, y0 As Double
    x0 = ws.Range(cot & hang).Left: y0 = ws.Range(cot & hang).Top
    For i = 0 To UBound(caps)
        Set b = ws.Buttons.Add(x0 + i * 150, y0 + 2, 144, 26)
        b.Name = "btn_api_" & i
        b.Caption = caps(i)
        b.OnAction = macs(i)
        b.Font.Bold = True
    Next
End Sub
