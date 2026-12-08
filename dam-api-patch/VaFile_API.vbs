' VA FILE EXCEL CUA ANH: thay copy/paste ETABS + keo cong thuc thu cong bang API.
' Cach dung: KEO THA file .xlsm len file nay (hoac double-click roi chon file). File goc KHONG bi sua - tao file moi "..._API.xlsm".
' Yeu cau: Excel > File > Options > Trust Center > Macro Settings > bat "Trust access to the VBA project object model".
Option Explicit
Dim fso, folder, xl, wb, src, dst, cm, txt, ts, nm, ws, b

Function ThayThuTuc(mod_name, proc, code)
    Dim comp, st, cnt
    Set comp = wb.VBProject.VBComponents(mod_name)
    Set cm = comp.CodeModule
    On Error Resume Next
    st = cm.ProcStartLine(proc, 0)
    If Err.Number = 0 Then
        cnt = cm.ProcCountLines(proc, 0)
        cm.DeleteLines st, cnt
    End If
    Err.Clear
    On Error GoTo 0
    cm.AddFromString code
End Function

Function TimModule(proc)
    Dim c, m, st
    For Each c In wb.VBProject.VBComponents
        If c.Type = 1 Then
            On Error Resume Next
            st = 0
            st = c.CodeModule.ProcStartLine(proc, 0)
            If Err.Number = 0 And st > 0 Then TimModule = c.Name: Exit Function
            Err.Clear
            On Error GoTo 0
        End If
    Next
    TimModule = ""
End Function

Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
Set xl = CreateObject("Excel.Application")
xl.Visible = True
xl.DisplayAlerts = False
If WScript.Arguments.Count > 0 Then
    src = WScript.Arguments(0)
Else
    src = xl.GetOpenFilename("Excel macro (*.xlsm),*.xlsm", 1, "Chon file Thep dam .xlsm")
    If src = False Then xl.Quit: WScript.Quit
End If
dst = fso.GetParentFolderName(src) & "\" & fso.GetBaseName(src) & "_API.xlsm"

On Error Resume Next
Set wb = xl.Workbooks.Open(src)
If Err.Number <> 0 Then MsgBox "Khong mo duoc file: " & Err.Description, 48: xl.Quit: WScript.Quit 1
wb.SaveAs dst, 52

wb.VBProject.VBComponents.Import folder & "\modEtabsAPI.bas"
If Err.Number <> 0 Then
    MsgBox "Khong import duoc macro: " & Err.Description & vbCrLf & vbCrLf & _
           "Bat 'Trust access to the VBA project object model' (Trust Center) roi chay lai," & vbCrLf & _
           "hoac lam thu cong: Alt+F11 > File > Import File > modEtabsAPI.bas", 48
    wb.Close False: xl.Quit: WScript.Quit 1
End If

' 1) cac macro cu goi API / loc tu dong
Dim m1, m2, m3
m1 = TimModule("past_data_forces_beam_5574")
m2 = TimModule("Past_Assignments_beam_5574")
m3 = TimModule("Get_data_sl")
If m1 <> "" Then ThayThuTuc m1, "past_data_forces_beam_5574", vbCrLf & "Sub past_data_forces_beam_5574()" & vbCrLf & "    EtabsApi_LayDuLieu" & vbCrLf & "End Sub" & vbCrLf
If m2 <> "" Then ThayThuTuc m2, "Past_Assignments_beam_5574", vbCrLf & "Sub Past_Assignments_beam_5574()" & vbCrLf & "    EtabsApi_LayDuLieu" & vbCrLf & "End Sub" & vbCrLf
If m3 <> "" Then ThayThuTuc m3, "Get_data_sl", vbCrLf & "Sub Get_data_sl()" & vbCrLf & "    EtabsApi_LocSoLieu" & vbCrLf & "End Sub" & vbCrLf

' 2) doi chu tren cac nut cu
For Each nm In Array("Etabs data", "loc sl")
    Set ws = wb.Worksheets(nm)
    For Each b In ws.Buttons
        If InStr(b.OnAction, "past_data_forces_beam_5574") > 0 Then b.Caption = "Lay du lieu ETABS (API)"
        If InStr(b.OnAction, "Past_Assignments_beam_5574") > 0 Then b.Caption = "Lay lai (API)"
        If InStr(b.OnAction, "Get_data_sl") > 0 Then b.Caption = "Loc so lieu"
    Next
Next

' 3) tao sheet ETABS API + nut moi
xl.Run "'" & wb.Name & "'!EtabsApi_TaoSheet"
xl.Run "'" & wb.Name & "'!EtabsApi_TaoNut"
Err.Clear
wb.Save
MsgBox "Da tao: " & dst & vbCrLf & "Hay copy etabs_bridge.py vao CUNG THU MUC voi file nay, cai Python (Cai_Python.bat)," & vbCrLf & _
       "roi vao sheet 'ETABS API' bam 'Nap combo' -> chon x -> 'Lay du lieu ETABS (API)'.", 64
