Attribute VB_Name = "modTenDamCAD"
'==========================================================================
' TEN DAM THEO BAN VE CAD -> FILE KIEM TRA THEP DAM
'  Nut chinh TenDamCAD_LayTen: uu tien CAD -> ETABS -> Excel, khong duoc thi CAD -> Excel
'   1) Truc tiep tu ETABS: group "CAD-<ten>" do plugin AutoCAD (lenh CE_TENDAM) tao
'      -> can Python + comtypes + etabs_bridge.py + etabs_tendam.py canh file Excel
'   2) File CSV xuat tu AutoCAD (lenh CE_XUATTEN), tu tim <ban ve>_TenDam.csv moi nhat canh file Excel
'  Khop dam: Story|Label (M|N), khong co thi Unique Name (cot O)
'  Ghi vao (sheet nao co thi ghi):
'   - 'Etabs data' cot U (ten CAD), V (STT) theo M|N (Story|Label)
'   - 'ETABS API' bang nho F:I (Story, Label, Ten dam CAD, STT)
'   - 'TenDam' cot D theo cot B (Unique name) hoac A|C (Tang|Nhan)
'  STT = so thu tu sap xep trong tang: cac nhip cua 1 dam lien tuc (ETABS chia doan
'  tai nut cot / dam phu) lien so nhau, dam gan nhau gan so nhau. Sau khi nap, khoi
'  M:V 'Etabs data' duoc sap theo Tang + STT -> 'loc sl' ra dung thu tu do.
'  (Lay lai du lieu tu ETABS lam mat thu tu -> bam 'Sap xep theo STT'.)
'==========================================================================
Option Explicit

Private Const SH_ED As String = "Etabs data"
Private Const SH_API As String = "ETABS API"
Private Const SH_TD As String = "TenDam"
Private Const SH_LOC As String = "loc sl"
Private Const MAP_R0 As Long = 12
Private Const MAP_N As Long = 3000

Public Sub TenDamCAD_LayTuETABS()
    Dim lyDo As String, f As String
    f = CsvTuETABS(lyDo)
    If f = "" Then MsgBox "Khong doc duoc tu ETABS:" & vbCrLf & lyDo, vbExclamation: Exit Sub
    NapTuTep f, "ETABS"
End Sub

' Uu tien CAD -> ETABS -> Excel; khong duoc (khong co Python/ETABS, chua co group CAD-) thi CAD -> Excel (CSV)
Public Sub TenDamCAD_LayTen()
    Dim lyDo As String, f As String
    f = CsvTuETABS(lyDo)
    If f <> "" Then
        If NapTuTep(f, "ETABS (group CAD-)", True) > 0 Then Exit Sub
        lyDo = "ETABS chua co group 'CAD-<ten dam>' (chua chay CE_TENDAM trong AutoCAD khi dang noi ETABS)."
    End If
    Dim csv As String: csv = CsvMoiNhat()
    Dim hoi As String
    hoi = "Khong lay duoc ten dam tu ETABS:" & vbCrLf & lyDo & vbCrLf & vbCrLf & _
          "Chuyen sang lay tu file CSV cua AutoCAD (lenh CE_XUATTEN)?"
    If csv <> "" Then hoi = hoi & vbCrLf & vbCrLf & "File moi nhat canh file Excel:" & vbCrLf & csv & vbCrLf & _
                              "(Yes = dung file nay, No = chon file khac)"
    Dim tl As VbMsgBoxResult
    tl = MsgBox(hoi, IIf(csv <> "", vbYesNoCancel, vbOKCancel) Or vbQuestion, "Ten dam CAD")
    If tl = vbCancel Then Exit Sub
    If tl = vbYes Then NapTuTep csv, "file " & Mid(csv, InStrRev(csv, "\") + 1): Exit Sub
    TenDamCAD_NapCSV
End Sub

' Lay du lieu ETABS (API) roi lay ten dam CAD + sap xep
Public Sub TenDamCAD_CapNhatTatCa()
    On Error Resume Next
    Application.Run "EtabsApi_LayDuLieu"
    If Err.Number <> 0 Then MsgBox "Khong chay duoc EtabsApi_LayDuLieu: " & Err.Description, vbExclamation: Exit Sub
    On Error GoTo 0
    TenDamCAD_LayTen
End Sub

Private Function CsvTuETABS(ByRef lyDo As String) As String
    Dim script As String: script = ThisWorkbook.Path & "\etabs_tendam.py"
    If Dir(script) = "" Then lyDo = "Khong thay etabs_tendam.py canh file Excel (" & script & ")": Exit Function
    If Dir(ThisWorkbook.Path & "\etabs_bridge.py") = "" Then lyDo = "Khong thay etabs_bridge.py canh file Excel.": Exit Function
    Dim py As String: py = "py -3"
    On Error Resume Next
    If Len(Trim(CStr(ThisWorkbook.Worksheets(SH_API).Range("C3").Value))) > 0 Then py = Trim(CStr(ThisWorkbook.Worksheets(SH_API).Range("C3").Value))
    On Error GoTo 0
    Dim f As String: f = Environ("TEMP") & "\etabs_tendam.csv"
    Dim lg As String: lg = Environ("TEMP") & "\etabs_tendam.log"
    If Dir(f) <> "" Then Kill f
    Dim cmd As String
    cmd = "cmd /c ""(" & py & " """ & script & """ --out """ & f & """) > """ & lg & """ 2>&1"""
    Application.StatusBar = "Dang doc ten dam CAD tu ETABS..."
    Dim rc As Long: rc = CreateObject("WScript.Shell").Run(cmd, 0, True)
    Application.StatusBar = False
    If rc <> 0 Or Dir(f) = "" Then
        lyDo = Trim(DocUtf8(lg))
        If Len(lyDo) = 0 Then lyDo = "Khong chay duoc Python (o C3 sheet '" & SH_API & "') hoac chua mo ETABS."
        Exit Function
    End If
    CsvTuETABS = f
End Function

' file *_TenDam.csv moi nhat canh file Excel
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

Public Sub TenDamCAD_NapCSV()
    Dim f As Variant
    On Error Resume Next: ChDir ThisWorkbook.Path: On Error GoTo 0
    f = Application.GetOpenFilename("CSV ten dam (*.csv),*.csv", , "Chon file CSV xuat tu AutoCAD (CE_XUATTEN)")
    If VarType(f) = vbBoolean Then Exit Sub
    NapTuTep CStr(f), "file " & Mid(f, InStrRev(f, "\") + 1)
End Sub

'---------------------------------------------------------------- doc CSV (UTF-8)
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
    ' tach 1 dong CSV (dau phay; o co ngoac kep)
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

Private Function NapTuTep(ByVal f As String, ByVal nguon As String, Optional ByVal imLangNeuTrong As Boolean = False) As Long
    Dim s As String: s = Replace(DocUtf8(f), vbCr, "")
    If Left(s, 1) = ChrW(&HFEFF) Then s = Mid(s, 2)
    Dim ds() As String: ds = Split(s, vbLf)
    Dim byLab As Object: Set byLab = CreateObject("Scripting.Dictionary")   ' Story|Label -> Array(ten, stt)
    Dim byUni As Object: Set byUni = CreateObject("Scripting.Dictionary")   ' UniqueName -> Array(ten, stt)
    byLab.CompareMode = vbTextCompare: byUni.CompareMode = vbTextCompare
    Dim i As Long, c As Variant, n As Long
    For i = 0 To UBound(ds)
        If Len(Trim(ds(i))) > 0 Then
            c = TachDong(ds(i))
            If UBound(c) >= 3 Then
                If LCase(Trim(c(2))) <> "uniquename" And Len(Trim(c(3))) > 0 Then
                    Dim v As Variant: v = Array(Trim(c(3)), IIf(UBound(c) >= 4, Trim(c(4)), ""))
                    If Len(Trim(c(0))) > 0 And Len(Trim(c(1))) > 0 Then byLab(Trim(c(0)) & "|" & Trim(c(1))) = v
                    If Len(Trim(c(2))) > 0 Then byUni(Trim(c(2))) = v
                    n = n + 1
                End If
            End If
        End If
    Next
    If n = 0 Then
        If Not imLangNeuTrong Then MsgBox "Khong co ten dam nao trong " & nguon & ".", vbExclamation
        Exit Function
    End If

    Application.ScreenUpdating = False
    Dim ghiED As Long, ghiAPI As Long, ghiTD As Long, chuaCo As Long
    Dim ws As Worksheet, r As Long, k As String

    ' 1) 'Etabs data' M|N (Story|Label) -> U,V; khong khop thi theo O (Unique Name)
    Set ws = Nothing: On Error Resume Next: Set ws = ThisWorkbook.Worksheets(SH_ED): On Error GoTo 0
    If Not ws Is Nothing Then
        r = 4
        Do While Len(ws.Cells(r, 13).Value) > 0 Or Len(ws.Cells(r, 14).Value) > 0
            k = CStr(ws.Cells(r, 13).Value) & "|" & CStr(ws.Cells(r, 14).Value)
            If Not byLab.Exists(k) And byUni.Exists(CStr(ws.Cells(r, 15).Value)) Then byLab(k) = byUni(CStr(ws.Cells(r, 15).Value))
            If byLab.Exists(k) Then
                ws.Cells(r, 21).Value = byLab(k)(0): ws.Cells(r, 22).Value = byLab(k)(1): ghiED = ghiED + 1
            ElseIf Len(CStr(ws.Cells(r, 21).Value)) = 0 Then
                chuaCo = chuaCo + 1
            End If
            r = r + 1
        Loop
    End If

    ' 2) 'ETABS API' bang nho F:I (cap nhat dong da co, them dong moi)
    Set ws = Nothing: On Error Resume Next: Set ws = ThisWorkbook.Worksheets(SH_API): On Error GoTo 0
    If Not ws Is Nothing Then
        Dim viTri As Object: Set viTri = CreateObject("Scripting.Dictionary"): viTri.CompareMode = vbTextCompare
        Dim cuoi As Long: cuoi = MAP_R0
        For r = MAP_R0 To MAP_R0 + MAP_N - 1
            If Len(ws.Cells(r, 6).Value) = 0 And Len(ws.Cells(r, 7).Value) = 0 Then Exit For
            viTri(CStr(ws.Cells(r, 6).Value) & "|" & CStr(ws.Cells(r, 7).Value)) = r
            cuoi = r + 1
        Next
        Dim key As Variant, p() As String
        For Each key In byLab.Keys
            If Left(CStr(key), 1) = "|" Or Right(CStr(key), 1) = "|" Then GoTo tiep   ' CSV khong co Story/Label
            If viTri.Exists(key) Then
                r = viTri(key)
            Else
                r = cuoi: cuoi = cuoi + 1
                If r >= MAP_R0 + MAP_N Then Exit For
                p = Split(CStr(key), "|")
                ws.Cells(r, 6).NumberFormat = "@": ws.Cells(r, 7).NumberFormat = "@"
                ws.Cells(r, 6).Value = p(0): ws.Cells(r, 7).Value = p(1)
            End If
            ws.Cells(r, 8).Value = byLab(key)(0): ws.Cells(r, 9).Value = byLab(key)(1)
            ghiAPI = ghiAPI + 1
tiep:
        Next
    End If

    ' 3) 'TenDam' (file Kiem_tra_dam_ETABS): cot D theo B (unique) hoac A|C
    Set ws = Nothing: On Error Resume Next: Set ws = ThisWorkbook.Worksheets(SH_TD): On Error GoTo 0
    If Not ws Is Nothing Then
        For r = 10 To 1009
            If Len(ws.Cells(r, 2).Value) = 0 And Len(ws.Cells(r, 3).Value) = 0 Then Exit For
            If byUni.Exists(CStr(ws.Cells(r, 2).Value)) Then
                ws.Cells(r, 4).Value = byUni(CStr(ws.Cells(r, 2).Value))(0): ghiTD = ghiTD + 1
            ElseIf byLab.Exists(CStr(ws.Cells(r, 1).Value) & "|" & CStr(ws.Cells(r, 3).Value)) Then
                ws.Cells(r, 4).Value = byLab(CStr(ws.Cells(r, 1).Value) & "|" & CStr(ws.Cells(r, 3).Value))(0): ghiTD = ghiTD + 1
            End If
        Next
    End If
    Application.ScreenUpdating = True

    ' sap 'Etabs data' theo Tang + STT, keo lai cong thuc 'loc sl'
    Dim sx As Long: sx = SapXepED()

    MsgBox "Da nap " & n & " ten dam tu " & nguon & ":" & vbCrLf & _
           "- 'Etabs data' (cot U, V): " & ghiED & " dong" & IIf(chuaCo > 0, ", con " & chuaCo & " dong chua co ten", "") & vbCrLf & _
           "- 'ETABS API' bang nho: " & ghiAPI & " dong" & vbCrLf & _
           "- 'TenDam': " & ghiTD & " dong" & IIf(sx > 0, vbCrLf & "- Da sap " & sx & " dong 'Etabs data' theo Tang + STT", ""), vbInformation
    NapTuTep = n
End Function

'---------------------------------------------------------------- sap xep theo STT
Public Sub TenDamCAD_SapXep()
    Dim n As Long: n = SapXepED()
    If n < 0 Then MsgBox "Khong thay sheet '" & SH_ED & "' hoac chua co du lieu.", vbExclamation: Exit Sub
    MsgBox "Da sap " & n & " dong 'Etabs data' (M:V) theo Tang + STT." & vbCrLf & _
           "Dong chua co STT nam cuoi tang.", vbInformation
End Sub

' Sap khoi M:V (Story, Label, ..., Ten CAD, STT) theo: thu tu tang nhu dang co, STT tang dan,
' dong chua co STT xuong cuoi tang (giu thu tu cu). Noi luc A:J khong doi (tra theo ten dam).
' Sau do chay EtabsApi_LocSoLieu (neu co) de 'loc sl' theo dung thu tu. Tra ve so dong, -1 neu khong co.
Private Function SapXepED() As Long
    Dim ws As Worksheet
    On Error Resume Next: Set ws = ThisWorkbook.Worksheets(SH_ED): On Error GoTo 0
    SapXepED = -1
    If ws Is Nothing Then Exit Function
    Dim n As Long
    Do While Len(ws.Cells(4 + n, 13).Value) > 0 Or Len(ws.Cells(4 + n, 14).Value) > 0: n = n + 1: Loop
    If n = 0 Then Exit Function
    Dim v As Variant: v = ws.Range("M4").Resize(n, 10).Value
    Dim tang As Object: Set tang = CreateObject("Scripting.Dictionary"): tang.CompareMode = vbTextCompare
    Dim k() As String, idx() As Long, i As Long, j As Long, st As Double
    ReDim k(1 To n): ReDim idx(1 To n)
    For i = 1 To n
        If Not tang.Exists(CStr(v(i, 1))) Then tang(CStr(v(i, 1))) = tang.Count
        st = Val(CStr(v(i, 10))): If st <= 0 Then st = 999999
        k(i) = Format(tang(CStr(v(i, 1))), "0000") & Format(st, "000000") & Format(i, "000000")
        idx(i) = i
    Next
    QSort k, idx, 1, n
    Dim o() As Variant: ReDim o(1 To n, 1 To 10)
    For i = 1 To n
        For j = 1 To 10: o(i, j) = v(idx(i), j): Next
    Next
    Application.ScreenUpdating = False
    ws.Range("N4").Resize(n, 2).NumberFormat = "@"
    ws.Range("M4").Resize(n, 10).Value = o
    Application.ScreenUpdating = True
    SuaVung False
    On Error Resume Next
    Application.Run "EtabsApi_LocSoLieu"
    On Error GoTo 0
    SapXepED = n
End Function

'---------------------------------------------------------------- vung cong thuc 'loc sl'
' Cong thuc mang dong 4 'loc sl' chi tra 'Etabs data'!A4:J10000 (noi luc) va M4:U1000 (tiet dien);
' noi luc dai hon (vd 29544 dong) -> dam phia sau ra 0. Mo rong theo so dong that (J1, T1).
Public Sub TenDamCAD_SuaVungCongThuc()
    Dim s As String: s = SuaVung(True)
    If Len(s) > 0 Then MsgBox s, vbInformation
End Sub

Private Function SuaVung(ByVal chay As Boolean) As String
    Dim ed As Worksheet, ws As Worksheet
    On Error Resume Next
    Set ed = ThisWorkbook.Worksheets(SH_ED): Set ws = ThisWorkbook.Worksheets(SH_LOC)
    On Error GoTo 0
    If ed Is Nothing Or ws Is Nothing Then Exit Function
    Dim nF As Long, nA As Long
    nF = Val(ed.Cells(1, "J").Value): If nF <= 0 Then nF = ed.Cells(ed.Rows.Count, 1).End(xlUp).Row - 3
    nA = Val(ed.Cells(1, "T").Value): If nA <= 0 Then nA = ed.Cells(ed.Rows.Count, 13).End(xlUp).Row - 3
    Dim bF As Long, bA As Long
    bF = Application.WorksheetFunction.Max(10000, -Int(-(nF + 3) / 10000) * 10000)
    bA = Application.WorksheetFunction.Max(1000, -Int(-(nA + 3) / 1000) * 1000)
    Dim rF As Object, rA As Object
    Set rF = CreateObject("VBScript.RegExp"): rF.Global = True: rF.IgnoreCase = True
    rF.Pattern = "('Etabs data'!\$[A-J]\$4:\$[A-J]\$)(\d+)"
    Set rA = CreateObject("VBScript.RegExp"): rA.Global = True: rA.IgnoreCase = True
    rA.Pattern = "('Etabs data'!\$[M-V]\$4:\$[M-V]\$)(\d+)"
    Dim c As Range, f As String, g As String, sua As Long
    Application.ScreenUpdating = False
    For Each c In ws.Range("A4:Z4").Cells
        If c.HasFormula Then
            If c.HasArray Then f = c.FormulaArray Else f = c.Formula
            ' "$1" + dau ngan ChrW(1) de so dong moi khong dinh vao so nhom ($110000)
            g = Replace(rA.Replace(rF.Replace(f, "$1" & ChrW(1) & bF), "$1" & ChrW(1) & bA), ChrW(1), "")
            If g <> f Then
                On Error Resume Next
                If c.HasArray Then c.FormulaArray = g Else c.Formula = g
                If Err.Number = 0 Then sua = sua + 1
                Err.Clear
                On Error GoTo 0
            End If
        End If
    Next
    Application.ScreenUpdating = True
    If sua > 0 Then
        SuaVung = "Da mo rong " & sua & " cong thuc dong 4 'loc sl': noi luc den dong " & bF & ", tiet dien den dong " & bA & "."
        If chay Then
            On Error Resume Next
            Application.Run "EtabsApi_LocSoLieu"
            On Error GoTo 0
        End If
    Else
        SuaVung = "Vung cong thuc 'loc sl' da du (noi luc " & nF & " dong, tiet dien " & nA & " dong)."
    End If
End Function

Private Sub QSort(k() As String, idx() As Long, ByVal lo As Long, ByVal hi As Long)
    Dim i As Long, j As Long, p As String, t As String, ti As Long
    i = lo: j = hi: p = k((lo + hi) \ 2)
    Do While i <= j
        Do While k(i) < p: i = i + 1: Loop
        Do While k(j) > p: j = j - 1: Loop
        If i <= j Then
            t = k(i): k(i) = k(j): k(j) = t
            ti = idx(i): idx(i) = idx(j): idx(j) = ti
            i = i + 1: j = j - 1
        End If
    Loop
    If lo < j Then QSort k, idx, lo, j
    If i < hi Then QSort k, idx, i, hi
End Sub

'---------------------------------------------------------------- tu tao nut khi mo file (lan dau sau khi gan module)
Public Sub Auto_Open()
    On Error Resume Next
    Dim ws As Worksheet, b As Object, co As Boolean
    Set ws = ThisWorkbook.Worksheets(SH_API)
    If ws Is Nothing Then Exit Sub
    For Each b In ws.Buttons
        If b.OnAction Like "*TenDamCAD_LayTen" Then co = True
    Next
    If Not co Then TenDamCAD_TaoNut
End Sub

'---------------------------------------------------------------- cai dat (VaFile_TenDam.vbs goi)
Public Function TenDamCAD_CaiDat() As String
    TenDamCAD_TaoNut
    Application.StatusBar = "Dang mo rong vung cong thuc 'loc sl'..."
    TenDamCAD_CaiDat = SuaVung(True)
    Application.StatusBar = False
End Function

'---------------------------------------------------------------- nut bam
Public Sub TenDamCAD_TaoNut()
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Worksheets(SH_API)
    If ws Is Nothing Then Set ws = ThisWorkbook.Worksheets(SH_TD)
    If ws Is Nothing Then Set ws = ActiveSheet
    On Error GoTo 0
    Dim b As Object, x As Double, y As Double
    x = ws.Range("K3").Left: y = ws.Range("K3").Top
    For Each b In ws.Buttons
        If b.OnAction Like "*TenDamCAD_*" Then b.Delete
    Next
    Dim nut As Variant, i As Long
    For Each nut In Array( _
        Array("Lay ETABS + ten dam CAD (tat ca)", "TenDamCAD_CapNhatTatCa"), _
        Array("Ten dam CAD: ETABS, khong duoc thi CSV", "TenDamCAD_LayTen"), _
        Array("Ten dam CAD: nap file CSV", "TenDamCAD_NapCSV"), _
        Array("Sap xep theo STT", "TenDamCAD_SapXep"), _
        Array("Sua vung cong thuc 'loc sl'", "TenDamCAD_SuaVungCongThuc"))
        With ws.Buttons.Add(x, y + i * 28, 230, 24)
            .Caption = nut(0): .OnAction = nut(1)
        End With
        i = i + 1
    Next
End Sub
