Attribute VB_Name = "modXuatThuyetMinh"
Option Explicit
'==============================================================================
' CC1 - XUAT THUYET MINH TINH LUN COPPHA DAT (TCVN 9362:2026) RA WORD
' Doc so lieu tu cac sheet: Thong_tin, Dia_chat, Dam, San
' Doc noi dung tu sheet Mau_TM (kich ban), dung file mau CC1_Mau_ThuyetMinh.dotx
' Chay: Alt+F8 -> XuatThuyetMinh
' Khong can tham chieu thu vien Word (late binding). Can Word 2010 tro len.
' File nay chi chua ky tu ASCII; chu tieng Viet nam trong sheet Mau_TM.
'==============================================================================

Private wbk As Workbook
Private wd As Object        ' Word.Application
Private doc As Object       ' Word.Document
Private decSep As String    ' dau thap phan dung trong Word
Private sysSep As String    ' dau thap phan cua he thong
Private useEq As Boolean    ' True: chen cong thuc dang Equation
Private chapNo As Long
Private figNo As Long
Private tblNo As Long
Private baseDir As String

Private Const FIRST_LUN_ROW As Long = 91     ' hang dau bang lop tinh lun trong sheet Dam/San
Private Const LAST_LUN_ROW As Long = 240

'------------------------------------------------------------------------------
Public Sub XuatThuyetMinh()
    Dim ws As Worksheet, tpl As String, r As Long, lastRow As Long
    Dim outFile As String, typ As String

    On Error GoTo EH
    Set wbk = ThisWorkbook
    If wbk.Path = "" Then
        MsgBox "Hay luu file Excel truoc khi xuat thuyet minh.", vbExclamation
        Exit Sub
    End If
    baseDir = wbk.Path
    Application.Calculate
    Application.StatusBar = "Dang xuat thuyet minh..."
    sysSep = Application.International(3)          ' xlDecimalSeparator
    decSep = Cfg("C33")
    If decSep = "" Then decSep = ","
    useEq = Not (LCase$(Left$(Cfg("C34"), 1)) = "k")   ' "Khong" -> False

    tpl = Cfg("C35")
    If tpl = "" Then tpl = baseDir & "\CC1_Mau_ThuyetMinh.dotx"
    If Dir(tpl) = "" Then
        tpl = PickTemplate()
        If tpl = "" Then GoTo Done
    End If

    Set wd = CreateObject("Word.Application")
    wd.Visible = True
    Set doc = wd.Documents.Add(Template:=tpl)

    ' --- thay token bia, dau trang, trang ky
    ReplaceAll "[[DU_AN]]", Cfg("C4")
    ReplaceAll "[[GOI_THAU]]", Cfg("C25")
    ReplaceAll "[[HANG_MUC]]", Cfg("C24")
    ReplaceAll "[[CHU_DAU_TU]]", Cfg("C26")
    ReplaceAll "[[TU_VAN_GS]]", Cfg("C27")
    ReplaceAll "[[NHA_THAU]]", Cfg("C28")
    ReplaceAll "[[DV_THAM_TRA]]", Cfg("C29")
    ReplaceAll "[[TRANG_THAI]]", Cfg("C30")
    ReplaceAll "[[TIEU_DE_BIA]]", Cfg("C31")
    ReplaceAll "[[TIEU_DE]]", Cfg("C32")

    ' --- dung noi dung theo kich ban
    Set ws = wbk.Worksheets("Mau_TM")
    lastRow = ws.Cells(ws.Rows.Count, 1).End(-4162).Row     ' xlUp
    chapNo = 0: figNo = 0: tblNo = 0
    r = 2
    Do While r <= lastRow
        typ = UCase$(Trim$(Txt(ws, r, 1)))
        Select Case typ
            Case "H1"
                chapNo = chapNo + 1: figNo = 0: tblNo = 0
                AddText Expand(Txt(ws, r, 3)), -2, ""
            Case "H2": AddText Expand(Txt(ws, r, 3)), -3, ""
            Case "H3": AddText Expand(Txt(ws, r, 3)), -4, ""
            Case "P": AddText Expand(Txt(ws, r, 3)), BodyStyle(), ""
            Case "PB": AddText Expand(Txt(ws, r, 3)), BodyStyle(), "B"
            Case "LBL": AddText Expand(Txt(ws, r, 3)), BodyStyle(), "BI"
            Case "BUL": AddBullet Expand(Txt(ws, r, 3))
            Case "EQ": AddEquation Expand(Txt(ws, r, 3))
            Case "FIG": AddFigure Txt(ws, r, 2), Txt(ws, r, 3)
            Case "CAPT"
                tblNo = tblNo + 1
                AddText Expand(Txt(ws, r, 3)), -35, ""
                doc.Paragraphs(doc.Paragraphs.Count - 1).KeepWithNext = True
            Case "BOX": r = DoBox(ws, r)
            Case "TBL": r = DoTbl(ws, r)
            Case "LUN": DoLun Txt(ws, r, 2), Txt(ws, r, 3), Txt(ws, r, 4)
        End Select
        r = r + 1
    Loop

    ' --- cap nhat muc luc, truong
    On Error Resume Next
    If doc.TablesOfContents.Count > 0 Then doc.TablesOfContents(1).Update
    doc.Fields.Update
    On Error GoTo EH

    outFile = baseDir & "\ThuyetMinh_TinhLunCoppha_" & Format$(Now, "yyyymmdd") & "_" & Format$(Now, "hhnn") & ".docx"
    On Error Resume Next
    doc.SaveAs2 FileName:=outFile, FileFormat:=16
    If Err.Number <> 0 Then
        Err.Clear
        doc.SaveAs FileName:=outFile, FileFormat:=16
    End If
    On Error GoTo EH
    Application.StatusBar = False
    MsgBox "Da xuat thuyet minh:" & vbCrLf & outFile, vbInformation
    Exit Sub

Done:
    Application.StatusBar = False
    Exit Sub
EH:
    Application.StatusBar = False
    MsgBox "Loi khi xuat thuyet minh (hang kich ban " & r & "): " & Err.Description, vbCritical
End Sub

'------------------------------------------------------------------------------
' Doc cau hinh tu sheet Thong_tin
Private Function Cfg(ByVal addr As String) As String
    Dim v As Variant
    v = wbk.Worksheets("Thong_tin").Range(addr).Value2
    If IsError(v) Or IsEmpty(v) Then
        Cfg = ""
    Else
        Cfg = Trim$(CStr(v))
    End If
End Function

Private Function Txt(ws As Worksheet, ByVal r As Long, ByVal c As Long) As String
    Dim v As Variant
    v = ws.Cells(r, c).Value2
    If IsError(v) Or IsEmpty(v) Then
        Txt = ""
    Else
        Txt = CStr(v)
    End If
End Function

Private Function PickTemplate() As String
    With Application.FileDialog(3)               ' msoFileDialogFilePicker
        .Title = "Chon file mau CC1_Mau_ThuyetMinh.dotx"
        .Filters.Clear
        .Filters.Add "Mau Word", "*.dotx;*.dotm;*.docx"
        If .Show = -1 Then PickTemplate = .SelectedItems(1)
    End With
End Function

'------------------------------------------------------------------------------
' Thay token trong tat ca vung van ban (than, dau trang, chan trang, hop van ban)
Private Sub ReplaceAll(ByVal tok As String, ByVal newTxt As String)
    Dim sr As Object, rg As Object
    newTxt = Replace(Left$(newTxt, 250), "^", "^^")
    For Each sr In doc.StoryRanges
        Set rg = sr
        Do While Not rg Is Nothing
            With rg.Find
                .ClearFormatting
                .Replacement.ClearFormatting
                .Text = tok
                .Replacement.Text = newTxt
                .Forward = True
                .Wrap = 0
                .MatchWildcards = False
                .MatchCase = False
                .Execute Replace:=2
            End With
            Set rg = rg.NextStoryRange
        Loop
    Next sr
End Sub

'------------------------------------------------------------------------------
' Thay token {Sheet!O:n} {#CH} {#FIG} {#TBL} trong chuoi
Private Function Expand(ByVal s As String) As String
    Dim p1 As Long, p2 As Long, outS As String
    Do
        p1 = InStr(s, "{")
        If p1 = 0 Then Exit Do
        p2 = InStr(p1, s, "}")
        If p2 = 0 Then Exit Do
        outS = outS & Left$(s, p1 - 1) & TokenValue(Mid$(s, p1 + 1, p2 - p1 - 1))
        s = Mid$(s, p2 + 1)
    Loop
    Expand = outS & s
End Function

Private Function TokenValue(ByVal tok As String) As String
    Dim p As Long, q As Long, ref As String, f As String, sh As String, ad As String, v As Variant
    If Left$(tok, 1) = "#" Then
        Select Case UCase$(Mid$(tok, 2))
            Case "CH": TokenValue = CStr(chapNo)
            Case "FIG": TokenValue = CStr(figNo)
            Case "TBL": TokenValue = CStr(tblNo)
        End Select
        Exit Function
    End If
    p = InStrRev(tok, ":")
    If p = 0 Then
        ref = tok: f = "t"
    Else
        ref = Left$(tok, p - 1): f = Mid$(tok, p + 1)
    End If
    q = InStr(ref, "!")
    If q = 0 Then Exit Function
    sh = Left$(ref, q - 1): ad = Mid$(ref, q + 1)
    v = wbk.Worksheets(sh).Range(ad).Value2
    If LCase$(f) = "t" Then
        If IsError(v) Or IsEmpty(v) Then TokenValue = "" Else TokenValue = CStr(v)
    Else
        TokenValue = FmtNum(v, CLng(Val(f)))
    End If
End Function

Private Function FmtNum(ByVal v As Variant, ByVal nd As Long) As String
    Dim s As String, fm As String
    If IsError(v) Then FmtNum = "#N/A": Exit Function
    If IsEmpty(v) Then FmtNum = "-": Exit Function
    If VarType(v) = vbString Then FmtNum = CStr(v): Exit Function
    fm = "0"
    If nd > 0 Then fm = "0." & String$(nd, "0")
    s = Format$(CDbl(v), fm)
    If sysSep <> decSep Then s = Replace(s, sysSep, decSep)
    FmtNum = s
End Function

'------------------------------------------------------------------------------
' Style helpers
Private Function StyleExists(ByVal nm As String) As Boolean
    Dim s As Object
    Set s = Nothing
    On Error Resume Next
    Set s = doc.Styles(nm)
    On Error GoTo 0
    StyleExists = Not (s Is Nothing)
End Function

Private Function BodyStyle() As Variant
    If StyleExists("AP. Text VN") Then BodyStyle = "AP. Text VN" Else BodyStyle = -1
End Function

Private Sub ResetLast()
    Dim p As Object
    Set p = doc.Paragraphs.Last
    p.Range.Style = -1
    p.Range.ParagraphFormat.Reset
    p.Range.Font.Reset
End Sub

' Them 1 doan vao cuoi tai lieu
Private Sub AddText(ByVal s As String, ByVal sty As Variant, ByVal fmt As String)
    Dim p As Object, rg As Object
    Set p = doc.Paragraphs.Last
    p.Range.Style = sty
    p.Range.InsertBefore s
    If fmt <> "" Then
        Set rg = p.Range
        rg.MoveEnd 1, -1
        If InStr(fmt, "B") > 0 Then rg.Font.Bold = True
        If InStr(fmt, "I") > 0 Then rg.Font.Italic = True
    End If
    doc.Content.InsertParagraphAfter
    ResetLast
End Sub

Private Sub AddBullet(ByVal s As String)
    If StyleExists("CC1 Bullet") Then
        AddText s, "CC1 Bullet", ""
    Else
        AddText "- " & s, BodyStyle(), ""
    End If
End Sub

' Cong thuc dang Equation cua Word (UnicodeMath -> BuildUp). Loi thi giu dang chu.
Private Sub AddEquation(ByVal lin As String)
    Dim p As Object, rg As Object, okSty As Boolean
    okSty = StyleExists("CC1 Cong thuc")
    If Not useEq Then lin = Replace(lin, ChrW(&H2592), "")
    Set p = doc.Paragraphs.Last
    If okSty Then p.Range.Style = "CC1 Cong thuc" Else p.Range.Style = -1
    p.Range.InsertBefore lin
    If Not okSty Then p.Range.ParagraphFormat.Alignment = 1
    If useEq Then
        Set rg = p.Range
        rg.MoveEnd 1, -1
        On Error Resume Next
        doc.OMaths.Add rg
        If Err.Number = 0 Then
            doc.OMaths(doc.OMaths.Count).BuildUp
            doc.OMaths(doc.OMaths.Count).Type = 0       ' wdOMathDisplay
        End If
        Err.Clear
        On Error GoTo 0
    End If
    doc.Content.InsertParagraphAfter
    ResetLast
End Sub

Private Sub AddFigure(ByVal fn As String, ByVal cap As String)
    Dim p As Object, rg As Object, f As String, pic As Object
    f = baseDir & "\" & fn
    figNo = figNo + 1
    Set p = doc.Paragraphs.Last
    p.Range.Style = -1
    p.Range.ParagraphFormat.Alignment = 1
    p.KeepWithNext = True
    If Dir(f) <> "" Then
        Set rg = p.Range
        rg.Collapse 1                                   ' wdCollapseStart
        Set pic = doc.InlineShapes.AddPicture(FileName:=f, LinkToFile:=False, SaveWithDocument:=True, Range:=rg)
        pic.LockAspectRatio = True
        pic.Width = wd.CentimetersToPoints(11.5)
    Else
        p.Range.InsertBefore "[Khong tim thay hinh: " & fn & "]"
    End If
    doc.Content.InsertParagraphAfter
    ResetLast
    AddText Expand(cap), -35, ""
End Sub

'------------------------------------------------------------------------------
' Bang thong so dang hop (tieu de do, hang: nhan | ky hieu | gia tri | don vi)
Private Function DoBox(ws As Worksheet, ByVal r0 As Long) As Long
    Dim title As String, w() As String, n As Long, r As Long, k As Long, i As Long
    Dim t As Object, rg As Object, flag As String

    title = Expand(Txt(ws, r0, 3))
    r = r0 + 1: n = 0
    Do While UCase$(Trim$(Txt(ws, r, 1))) = "KV"
        n = n + 1: r = r + 1
    Loop

    Set rg = doc.Paragraphs.Last.Range
    rg.Collapse 1
    Set t = doc.Tables.Add(rg, n + 1, 4)
    w = Split(Txt(ws, r0, 2), ";")
    If UBound(w) < 3 Then w = Split("7.6;2.3;2.5;2.0", ";")
    FormatTable t
    For i = 0 To 3
        t.Columns(i + 1).Width = wd.CentimetersToPoints(Val(w(i)))
    Next i

    For i = 1 To n
        k = r0 + i
        flag = UCase$(Trim$(Txt(ws, k, 7)))
        t.Cell(i + 1, 1).Range.Text = Expand(Txt(ws, k, 3))
        t.Cell(i + 1, 2).Range.Text = Expand(Txt(ws, k, 4))
        t.Cell(i + 1, 3).Range.Text = Expand(Txt(ws, k, 5))
        t.Cell(i + 1, 4).Range.Text = Expand(Txt(ws, k, 6))
        t.Cell(i + 1, 2).Range.ParagraphFormat.Alignment = 2
        t.Cell(i + 1, 3).Range.ParagraphFormat.Alignment = 1
        If flag = "IN" Then t.Cell(i + 1, 3).Range.Font.Color = 255
        If flag = "HL" Then t.Cell(i + 1, 3).Shading.BackgroundPatternColor = 65535
        If flag = "B" Then t.Rows(i + 1).Range.Font.Bold = True
    Next i

    t.Rows(1).Cells.Merge
    t.Cell(1, 1).Range.Text = title
    If StyleExists("CC1 Bang tieu de") Then
        t.Cell(1, 1).Range.Style = "CC1 Bang tieu de"
    Else
        t.Cell(1, 1).Range.Font.Bold = True
        t.Cell(1, 1).Range.Font.Color = 192
        t.Cell(1, 1).Range.ParagraphFormat.Alignment = 1
    End If
    t.Borders.InsideLineStyle = 0
    t.Borders.OutsideLineStyle = 1
    t.Rows(1).Borders(-3).LineStyle = 1              ' wdBorderBottom
    t.Range.ParagraphFormat.KeepWithNext = True
    t.Rows(t.Rows.Count).Range.ParagraphFormat.KeepWithNext = False

    If UCase$(Trim$(Txt(ws, r, 1))) = "ENDBOX" Then DoBox = r Else DoBox = r - 1
End Function

'------------------------------------------------------------------------------
' Bang tong quat: TBL (tieu de) / TH2 (tieu de phu) / TR (hang) / ENDTBL
Private Function DoTbl(ws As Worksheet, ByVal r0 As Long) As Long
    Dim w() As String, hdr() As String, cl() As String, al As String
    Dim data() As String, nr As Long, nc As Long, nh As Long
    Dim r As Long, c As Long, i As Long, typ As String
    Dim t As Object, rg As Object, ch As String

    hdr = Split(Expand(Txt(ws, r0, 3)), "|")
    nc = UBound(hdr) + 1
    al = Txt(ws, r0, 4)
    w = Split(Txt(ws, r0, 2), ";")
    ReDim data(1 To 300, 1 To nc)
    nr = 1: nh = 1
    For c = 1 To nc
        data(1, c) = hdr(c - 1)
    Next c

    r = r0 + 1
    Do
        typ = UCase$(Trim$(Txt(ws, r, 1)))
        If typ <> "TH2" And typ <> "TR" Then Exit Do
        If CondOk(Txt(ws, r, 2)) Then
            cl = Split(Expand(Txt(ws, r, 3)), "|")
            nr = nr + 1
            If typ = "TH2" Then nh = nh + 1
            For c = 1 To nc
                If c - 1 <= UBound(cl) Then data(nr, c) = cl(c - 1)
            Next c
        End If
        r = r + 1
    Loop

    Set rg = doc.Paragraphs.Last.Range
    rg.Collapse 1
    Set t = doc.Tables.Add(rg, nr, nc)
    FormatTable t
    t.Borders.Enable = True
    For c = 1 To nc
        If c - 1 <= UBound(w) Then t.Columns(c).Width = wd.CentimetersToPoints(Val(w(c - 1)))
    Next c
    For i = 1 To nr
        For c = 1 To nc
            t.Cell(i, c).Range.Text = data(i, c)
            ch = "c"
            If c <= Len(al) Then ch = Mid$(al, c, 1)
            Select Case ch
                Case "l": t.Cell(i, c).Range.ParagraphFormat.Alignment = 0
                Case "r": t.Cell(i, c).Range.ParagraphFormat.Alignment = 2
                Case Else: t.Cell(i, c).Range.ParagraphFormat.Alignment = 1
            End Select
        Next c
    Next i
    t.Rows(1).Range.Font.Bold = True
    t.Rows(1).HeadingFormat = True
    If nr <= 14 Then
        t.Range.ParagraphFormat.KeepWithNext = True
        t.Rows(t.Rows.Count).Range.ParagraphFormat.KeepWithNext = False
    End If

    If UCase$(Trim$(Txt(ws, r, 1))) = "ENDTBL" Then DoTbl = r Else DoTbl = r - 1
End Function

Private Function CondOk(ByVal ref As String) As Boolean
    Dim q As Long, v As Variant
    ref = Trim$(ref)
    If ref = "" Then CondOk = True: Exit Function
    q = InStr(ref, "!")
    If q = 0 Then CondOk = True: Exit Function
    v = wbk.Worksheets(Left$(ref, q - 1)).Range(Mid$(ref, q + 1)).Value2
    CondOk = Not (IsEmpty(v) Or IsError(v))
    If CondOk Then CondOk = (Len(CStr(v)) > 0)
End Function

'------------------------------------------------------------------------------
' Bang tinh lun tung lop: doc khoi 2 cua sheet Dam / San
Private Sub DoLun(ByVal sh As String, ByVal hdrTxt As String, ByVal widths As String)
    Dim ws As Worksheet, r As Long, n As Long, i As Long, c As Long
    Dim t As Object, rg As Object, v As Variant, w() As String, hdr() As String
    Dim rowsIdx() As Long

    Set ws = wbk.Worksheets(sh)
    ReDim rowsIdx(1 To LAST_LUN_ROW - FIRST_LUN_ROW + 1)
    n = 0
    For r = FIRST_LUN_ROW To LAST_LUN_ROW
        v = ws.Cells(r, 23).Value2                   ' cot W: hi
        If IsNumeric(v) And Not IsEmpty(v) Then
            If CDbl(v) > 0.000000001 Then n = n + 1: rowsIdx(n) = r
        End If
    Next r
    If n = 0 Then Exit Sub

    hdr = Split(hdrTxt, "|")
    w = Split(widths, ";")
    Set rg = doc.Paragraphs.Last.Range
    rg.Collapse 1
    Set t = doc.Tables.Add(rg, n + 1, 8)
    FormatTable t
    t.Borders.Enable = True
    For c = 1 To 8
        If c - 1 <= UBound(w) Then t.Columns(c).Width = wd.CentimetersToPoints(Val(w(c - 1)))
        If c - 1 <= UBound(hdr) Then t.Cell(1, c).Range.Text = hdr(c - 1)
    Next c
    For i = 1 To n
        r = rowsIdx(i)
        t.Cell(i + 1, 1).Range.Text = CStr(r - FIRST_LUN_ROW + 1)
        t.Cell(i + 1, 2).Range.Text = FmtNum(ws.Cells(r - 1, 16).Value2, 2)   ' z tren
        t.Cell(i + 1, 3).Range.Text = FmtNum(ws.Cells(r, 16).Value2, 2)       ' z duoi
        t.Cell(i + 1, 4).Range.Text = FmtNum(ws.Cells(r, 23).Value2, 3)       ' hi
        t.Cell(i + 1, 5).Range.Text = FmtNum(ws.Cells(r, 28).Value2, 2)       ' sigma zp,i
        t.Cell(i + 1, 6).Range.Text = FmtNum(ws.Cells(r, 26).Value2, 0)       ' Ei
        t.Cell(i + 1, 7).Range.Text = FmtNum(ws.Cells(r, 27).Value2, 0)       ' Ee,i
        t.Cell(i + 1, 8).Range.Text = FmtNum(ws.Cells(r, 29).Value2, 4)       ' ds (cm)
    Next i
    t.Range.Font.Size = 10
    t.Range.ParagraphFormat.Alignment = 1
    t.Rows(1).Range.Font.Bold = True
    t.Rows(1).HeadingFormat = True
End Sub

'------------------------------------------------------------------------------
' Dinh dang chung cho bang: style "CC1 Bang" (neu co), can giua trang
Private Sub FormatTable(t As Object)
    If StyleExists("CC1 Bang") Then
        t.Range.Style = "CC1 Bang"
    Else
        t.Range.Font.Size = 11
        t.Range.ParagraphFormat.SpaceBefore = 0
        t.Range.ParagraphFormat.SpaceAfter = 0
        t.Range.ParagraphFormat.LineSpacingRule = 0
        t.Range.ParagraphFormat.Alignment = 0
    End If
    t.AllowAutoFit = False
    t.Rows.Alignment = 1
    t.Rows.AllowBreakAcrossPages = False
End Sub
