Attribute VB_Name = "modETABS"
'==========================================================================
' KIEM TRA THEP DAM - KET NOI ETABS (late binding, ETABS v18 tro len)
' Don vi lam viec trong macro: kN, m. Ghi vao Excel: b,h,L (mm); M (kNm); Q (kN)
'==========================================================================
Option Explicit

Private Const SH_CFG As String = "CauHinh"
Private Const SH_DATA As String = "ETABS_Data"
Private Const SH_KT As String = "KiemTra"
Private Const FIRST_ROW As Long = 10
Private Const LAST_ROW As Long = 249
Private Const COMBO_ROW0 As Long = 55        ' hang dau bang combo trong CauHinh
Private Const COMBO_N As Long = 60
Private Const UNIT_KN_M As Long = 6           ' eUnits.kN_m_C

'----------------------------------------------------------------------
' Ket noi: thu GetObject, sau do ETABSv1.Helper
'----------------------------------------------------------------------
Private Function KetNoiETABS(ByRef EtabsObj As Object) As Object
    Dim helper As Object
    On Error Resume Next
    Set EtabsObj = GetObject(, "CSI.ETABS.API.ETABSObject")
    If EtabsObj Is Nothing Then
        Err.Clear
        Set helper = CreateObject("ETABSv1.Helper")
        If Not helper Is Nothing Then Set EtabsObj = helper.GetObject("CSI.ETABS.API.ETABSObject")
    End If
    On Error GoTo 0
    If EtabsObj Is Nothing Then
        MsgBox "Khong ket noi duoc ETABS." & vbCrLf & _
               "Hay mo ETABS (cung quyen Administrator/nguoi dung voi Excel) va mo mo hinh da phan tich.", vbExclamation
        Set KetNoiETABS = Nothing
    Else
        Set KetNoiETABS = EtabsObj.SapModel
    End If
End Function

'----------------------------------------------------------------------
' Nap danh sach combo vao CauHinh (giu dau x da danh dau neu ten trung)
'----------------------------------------------------------------------
Public Sub NapDanhSachCombo()
    Dim eo As Object, sm As Object
    Set sm = KetNoiETABS(eo)
    If sm Is Nothing Then Exit Sub
    Dim n As Long, names() As String, ret As Long
    ret = sm.RespCombo.GetNameList(n, names)
    If ret <> 0 Then MsgBox "RespCombo.GetNameList loi (ma " & ret & ")", vbExclamation: Exit Sub
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_CFG)
    Dim old As Object: Set old = CreateObject("Scripting.Dictionary")
    Dim i As Long, r As Long
    For i = 0 To COMBO_N - 1
        r = COMBO_ROW0 + i
        If Len(ws.Cells(r, 2).Value) > 0 Then old(ws.Cells(r, 2).Value) = Array(ws.Cells(r, 3).Value, ws.Cells(r, 4).Value, ws.Cells(r, 5).Value)
    Next
    ws.Range(ws.Cells(COMBO_ROW0, 2), ws.Cells(COMBO_ROW0 + COMBO_N - 1, 5)).ClearContents
    For i = 0 To n - 1
        If i >= COMBO_N Then MsgBox "Chi nap duoc " & COMBO_N & " combo dau tien.", vbInformation: Exit For
        r = COMBO_ROW0 + i
        ws.Cells(r, 2).Value = names(i)
        If old.Exists(names(i)) Then
            ws.Cells(r, 3).Value = old(names(i))(0): ws.Cells(r, 4).Value = old(names(i))(1): ws.Cells(r, 5).Value = old(names(i))(2)
        End If
    Next
    MsgBox "Da nap " & n & " combo. Hay danh dau 'x' vao cot CD / NH / DH.", vbInformation
End Sub

Private Function DocCombo(ByVal cot As Long) As Collection
    Dim ws As Worksheet: Set ws = ThisWorkbook.Worksheets(SH_CFG)
    Dim c As New Collection, r As Long
    For r = COMBO_ROW0 To COMBO_ROW0 + COMBO_N - 1
        If Len(ws.Cells(r, 2).Value) > 0 And LCase(Trim(CStr(ws.Cells(r, cot).Value))) = "x" Then c.Add CStr(ws.Cells(r, 2).Value)
    Next
    Set DocCombo = c
End Function

'----------------------------------------------------------------------
' Bao noi luc cua 1 thanh dam theo 1 nhom combo.
' Tra ve mang 3 phan tu (Start, Mid, End) moi phan tu: Mmin, Mmax, Vmax(|V|, giu dau)
'----------------------------------------------------------------------
Private Function BaoNoiLuc(sm As Object, ByVal ten As String, ByVal L As Double, ByVal cface As Double, _
                           cb As Collection, ByRef res() As Double) As Boolean
    ' res(zone 0..2, k 0..2): k=0 Mmin, 1 Mmax, 2 V (gia tri co |V| lon nhat)
    Dim z As Long, k As Long
    For z = 0 To 2
        res(z, 0) = 1E+30: res(z, 1) = -1E+30: res(z, 2) = 0
    Next
    If cb.Count = 0 Then BaoNoiLuc = False: Exit Function
    Dim ret As Long, i As Long, j As Long
    ret = sm.Results.Setup.DeselectAllCasesAndCombosForOutput
    For i = 1 To cb.Count
        ret = sm.Results.Setup.SetComboSelectedForOutput(cb(i), True)
    Next
    Dim nR As Long, Obj() As String, ObjSta() As Double, Elm() As String, ElmSta() As Double
    Dim LC() As String, ST() As String, SN() As Double
    Dim P() As Double, V2() As Double, V3() As Double, T() As Double, M2() As Double, M3() As Double
    ret = sm.Results.FrameForce(ten, 0, nR, Obj, ObjSta, Elm, ElmSta, LC, ST, SN, P, V2, V3, T, M2, M3)
    If ret <> 0 Or nR = 0 Then BaoNoiLuc = False: Exit Function
    Dim sMin As Double, sMax As Double, xs As Double
    ' tim station gan dau (cface) va gan cuoi (L-cface)
    Dim d1 As Double, d2 As Double, best1 As Double, best2 As Double
    best1 = 1E+30: best2 = 1E+30
    Dim x1 As Double, x2 As Double
    For i = 0 To nR - 1
        d1 = Abs(ObjSta(i) - cface): d2 = Abs(ObjSta(i) - (L - cface))
        If d1 < best1 Then best1 = d1: x1 = ObjSta(i)
        If d2 < best2 Then best2 = d2: x2 = ObjSta(i)
    Next
    Dim tol As Double: tol = 0.0005
    For i = 0 To nR - 1
        xs = ObjSta(i)
        If Abs(xs - x1) < tol Then CapNhat res, 0, M3(i), V2(i)
        If xs >= L / 3 - tol And xs <= 2 * L / 3 + tol Then CapNhat res, 1, M3(i), V2(i)
        If Abs(xs - x2) < tol Then CapNhat res, 2, M3(i), V2(i)
    Next
    BaoNoiLuc = True
End Function

Private Sub CapNhat(ByRef res() As Double, ByVal z As Long, ByVal m As Double, ByVal v As Double)
    If m < res(z, 0) Then res(z, 0) = m
    If m > res(z, 1) Then res(z, 1) = m
    If Abs(v) > Abs(res(z, 2)) Then res(z, 2) = v
End Sub

'----------------------------------------------------------------------
' LAY DU LIEU: dam duoc chon trong ETABS (hoac tat ca dam neu khong chon)
'----------------------------------------------------------------------
Public Sub LayDuLieuETABS()
    Dim eo As Object, sm As Object
    Set sm = KetNoiETABS(eo)
    If sm Is Nothing Then Exit Sub
    If sm.GetModelIsLocked() = False Then
        MsgBox "Mo hinh chua chay phan tich (chua khoa). Hay Run Analysis trong ETABS truoc.", vbExclamation: Exit Sub
    End If
    Dim cCD As Collection, cNH As Collection, cDH As Collection
    Set cCD = DocCombo(3): Set cNH = DocCombo(4): Set cDH = DocCombo(5)
    If cCD.Count = 0 Then MsgBox "Chua chon combo CUONG DO (cot CD) trong sheet CauHinh.", vbExclamation: Exit Sub
    If cNH.Count = 0 Or cDH.Count = 0 Then
        If MsgBox("Chua chon combo NH hoac DH -> kiem tra nut/vong se bi bo qua (gia tri 0)." & vbCrLf & "Tiep tuc?", vbYesNo + vbQuestion) = vbNo Then Exit Sub
    End If

    Dim oldUnit As Long: oldUnit = sm.GetPresentUnits()
    sm.SetPresentUnits UNIT_KN_M
    Application.ScreenUpdating = False
    On Error GoTo LoiChung

    ' --- danh sach dam
    Dim nSel As Long, oType() As Long, oName() As String, i As Long
    Dim dsDam As New Collection
    sm.SelectObj.GetSelected nSel, oType, oName
    If nSel > 0 Then
        For i = 0 To nSel - 1
            If oType(i) = 2 Then dsDam.Add oName(i)          ' 2 = Frame
        Next
    End If
    If dsDam.Count = 0 Then
        Dim nAll As Long, aName() As String
        sm.FrameObj.GetNameList nAll, aName
        For i = 0 To nAll - 1: dsDam.Add aName(i): Next
    End If

    Dim wsD As Worksheet, wsK As Worksheet
    Set wsD = ThisWorkbook.Worksheets(SH_DATA): Set wsK = ThisWorkbook.Worksheets(SH_KT)
    Dim cface As Double: cface = ThisWorkbook.Names("k_cface").RefersToRange.Value / 1000#

    Dim nOK As Long, nBo As Long, ten As Variant
    Dim ori As Long, ret As Long, lbl As String, story As String
    Dim prop As String, sAuto As String, fn As String, mat As String, t3 As Double, t2 As Double, col As Long, nt As String, gu As String
    Dim p1 As String, p2 As String, x1 As Double, y1 As Double, z1 As Double, x2 As Double, y2 As Double, z2 As Double, L As Double
    Dim rCD() As Double, rNH() As Double, rDH() As Double
    ReDim rCD(0 To 2, 0 To 2): ReDim rNH(0 To 2, 0 To 2): ReDim rDH(0 To 2, 0 To 2)
    Dim posName As Variant: posName = Array("Start", "Mid", "End")
    Dim z As Long
    For Each ten In dsDam
        ret = sm.FrameObj.GetDesignOrientation(CStr(ten), ori)
        If ret = 0 And ori <> 2 Then GoTo TiepDam                       ' chi lay dam (Beam = 2)
        ret = sm.FrameObj.GetSection(CStr(ten), prop, sAuto)
        ret = sm.PropFrame.GetRectangle(prop, fn, mat, t3, t2, col, nt, gu)
        If ret <> 0 Or t3 <= 0 Then nBo = nBo + 1: GoTo TiepDam         ' khong phai tiet dien chu nhat
        sm.FrameObj.GetPoints CStr(ten), p1, p2
        sm.PointObj.GetCoordCartesian p1, x1, y1, z1
        sm.PointObj.GetCoordCartesian p2, x2, y2, z2
        L = Sqr((x2 - x1) ^ 2 + (y2 - y1) ^ 2 + (z2 - z1) ^ 2)
        sm.FrameObj.GetLabelFromName CStr(ten), lbl, story
        If Not BaoNoiLuc(sm, CStr(ten), L, cface, cCD, rCD) Then nBo = nBo + 1: GoTo TiepDam
        Call BaoNoiLuc(sm, CStr(ten), L, cface, cNH, rNH)
        Call BaoNoiLuc(sm, CStr(ten), L, cface, cDH, rDH)
        For z = 0 To 2
            Dim key As String, r As Long
            key = CStr(ten) & "|" & posName(z)
            r = TimHang(wsD, key)
            If r = 0 Then
                r = HangTrong(wsD)
                If r = 0 Then MsgBox "Het cho (toi da " & (LAST_ROW - FIRST_ROW + 1) & " hang).", vbExclamation: GoTo Xong
                wsK.Cells(r, 1).Value = IIf(Len(lbl) > 0, story & "-" & lbl, CStr(ten))
                wsK.Cells(r, 2).Value = CStr(ten)
                wsK.Cells(r, 5).Value = posName(z)
            End If
            wsD.Cells(r, 1).Value = story
            wsD.Cells(r, 2).Value = CStr(ten)
            wsD.Cells(r, 3).Value = Round(t2 * 1000#, 0)
            wsD.Cells(r, 4).Value = Round(t3 * 1000#, 0)
            wsD.Cells(r, 5).Value = Round(L * 1000#, 0)
            wsD.Cells(r, 6).Value = posName(z)
            wsD.Cells(r, 7).Value = Gan(rCD(z, 0)): wsD.Cells(r, 8).Value = Gan(rCD(z, 1)): wsD.Cells(r, 9).Value = rCD(z, 2)
            wsD.Cells(r, 10).Value = Gan(rNH(z, 0)): wsD.Cells(r, 11).Value = Gan(rNH(z, 1))
            wsD.Cells(r, 12).Value = Gan(rDH(z, 0)): wsD.Cells(r, 13).Value = Gan(rDH(z, 1))
        Next
        nOK = nOK + 1
TiepDam:
    Next
Xong:
    sm.SetPresentUnits oldUnit
    Application.ScreenUpdating = True
    Application.Calculate
    MsgBox "Da lay " & nOK & " dam tu ETABS" & IIf(nBo > 0, " (bo qua " & nBo & " dam: khong chu nhat / khong co ket qua).", "."), vbInformation
    Exit Sub
LoiChung:
    On Error Resume Next
    sm.SetPresentUnits oldUnit
    Application.ScreenUpdating = True
    MsgBox "Loi: " & Err.Description, vbCritical
End Sub

Private Function Gan(ByVal v As Double) As Double      ' 1E30 (khong co du lieu) -> 0
    If Abs(v) > 1E+20 Then Gan = 0 Else Gan = Round(v, 2)
End Function

Private Function TimHang(ws As Worksheet, ByVal key As String) As Long
    Dim r As Long
    For r = FIRST_ROW To LAST_ROW
        If ws.Cells(r, 14).Value = key Then TimHang = r: Exit Function
    Next
    TimHang = 0
End Function

Private Function HangTrong(ws As Worksheet) As Long
    Dim r As Long
    For r = FIRST_ROW To LAST_ROW
        If Len(ws.Cells(r, 2).Value) = 0 Then HangTrong = r: Exit Function
    Next
    HangTrong = 0
End Function

'----------------------------------------------------------------------
' Tien ich
'----------------------------------------------------------------------
Public Sub XoaDuLieuCu()
    ' Xoa toan bo du lieu cu de nap mo hinh moi: ETABS_Data + ten dam/vi tri + thep + dai (giu cong thuc)
    If MsgBox("XOA TOAN BO du lieu cu?" & vbCrLf & "- Noi luc, b, h, L trong ETABS_Data" & vbCrLf & _
              "- Ten dam, vi tri, bo tri thep, thep dai trong KiemTra" & vbCrLf & "(Cong thuc va cau hinh khong bi xoa)", _
              vbYesNo + vbExclamation, "Xoa du lieu cu") = vbNo Then Exit Sub
    Dim wsD As Worksheet, wsK As Worksheet
    Set wsD = ThisWorkbook.Worksheets(SH_DATA): Set wsK = ThisWorkbook.Worksheets(SH_KT)
    Application.ScreenUpdating = False
    wsD.Range("A" & FIRST_ROW & ":M" & LAST_ROW).ClearContents
    wsK.Range("A" & FIRST_ROW & ":B" & LAST_ROW).ClearContents
    wsK.Range("E" & FIRST_ROW & ":E" & LAST_ROW).ClearContents
    wsK.Range("U" & FIRST_ROW & ":W" & LAST_ROW).ClearContents
    wsK.Range("AJ" & FIRST_ROW & ":AU" & LAST_ROW).ClearContents
    Application.ScreenUpdating = True
    Application.Calculate
    MsgBox "Da xoa du lieu cu. Bam 'Lay du lieu ETABS' de nap mo hinh moi.", vbInformation
End Sub

Public Sub XoaNoiLuc()
    ' Chi xoa noi luc va kich thuoc lay tu ETABS, GIU ten dam, vi tri va thep da nhap
    If MsgBox("Xoa noi luc / kich thuoc ETABS (giu ten dam, vi tri va bo tri thep)?", vbYesNo + vbQuestion, "Xoa noi luc") = vbNo Then Exit Sub
    ThisWorkbook.Worksheets(SH_DATA).Range("C" & FIRST_ROW & ":M" & LAST_ROW).ClearContents
    Application.Calculate
End Sub

'----------------------------------------------------------------------
' Kiem tra ket noi ETABS
'----------------------------------------------------------------------
Public Sub KiemTraKetNoi()
    Dim eo As Object, sm As Object
    Set sm = KetNoiETABS(eo)
    If sm Is Nothing Then Exit Sub
    Dim ver As String, mv As Double, f As String, kh As String
    On Error Resume Next
    sm.GetVersion ver, mv
    f = sm.GetModelFilename(True)
    If sm.GetModelIsLocked() Then kh = "Da phan tich (khoa)" Else kh = "CHUA phan tich"
    On Error GoTo 0
    MsgBox "KET NOI THANH CONG" & vbCrLf & "ETABS: " & ver & vbCrLf & "Mo hinh: " & f & vbCrLf & "Trang thai: " & kh, vbInformation, "ETABS"
End Sub

Public Sub TinhLai()
    Application.CalculateFull
    Dim n As Long: n = Application.WorksheetFunction.CountIf(ThisWorkbook.Worksheets(SH_KT).Range("AH" & FIRST_ROW & ":AH" & LAST_ROW), "NG")
    MsgBox "Xong. So hang NG: " & n, IIf(n > 0, vbExclamation, vbInformation)
End Sub

Public Sub XuatPDF()
    Dim p As String: p = ThisWorkbook.Path
    If Len(p) = 0 Then p = Environ("USERPROFILE") & "\Desktop"
    Dim f As String: f = p & "\KiemTraDam_" & Format(Now, "yyyymmdd_hhnn") & ".pdf"
    ThisWorkbook.Worksheets(SH_KT).ExportAsFixedFormat Type:=0, Filename:=f, OpenAfterPublish:=True
End Sub

'----------------------------------------------------------------------
' Tu tao nut bam khi mo file (hoac chay thu cong macro TaoNut)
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
    caps = Array("1. Ket noi ETABS", "2. Nap combo", "3. Lay du lieu ETABS", "Xoa du lieu cu", "Xoa noi luc (giu thep)", "Tinh lai", "Xuat PDF")
    macs = Array("KiemTraKetNoi", "NapDanhSachCombo", "LayDuLieuETABS", "XoaDuLieuCu", "XoaNoiLuc", "TinhLai", "XuatPDF")
    Dim x0 As Double, y0 As Double, col As Long, row As Long
    x0 = ws.Range(cot & hang).Left: y0 = ws.Range(cot & hang).Top
    For i = 0 To UBound(caps)
        col = i: row = 0
        Set b = ws.Buttons.Add(x0 + col * 128, y0 + 2, 122, 26)
        b.Name = "btn_" & i
        b.Caption = caps(i)
        b.OnAction = macs(i)
        b.Font.Bold = True
    Next
End Sub
