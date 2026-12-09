' GAN MODULE TEN DAM CAD VAO FILE "THEP DAM ... _API.xlsm"
' Cach dung: KEO THA file .xlsm len file nay (hoac double-click roi chon file).
' File goc KHONG bi sua - tao file moi "..._CAD.xlsm" cung thu muc.
' Yeu cau: Excel > File > Options > Trust Center > Macro Settings > bat "Trust access to the VBA project object model".
' Can co canh file nay: modTenDamCAD.bas (va etabs_tendam.py se duoc copy sang canh file Excel).
Option Explicit
Dim fso, folder, xl, wb, src, dst, c, kq

Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
If Not fso.FileExists(folder & "\modTenDamCAD.bas") Then MsgBox "Thieu modTenDamCAD.bas canh file nay.", 48: WScript.Quit 1
Set xl = CreateObject("Excel.Application")
xl.Visible = True
xl.DisplayAlerts = False
If WScript.Arguments.Count > 0 Then
    src = WScript.Arguments(0)
Else
    src = xl.GetOpenFilename("Excel macro (*.xlsm),*.xlsm", 1, "Chon file Thep dam _API.xlsm")
    If src = False Then xl.Quit: WScript.Quit
End If
dst = fso.GetParentFolderName(src) & "\" & fso.GetBaseName(src) & "_CAD.xlsm"

On Error Resume Next
Set wb = xl.Workbooks.Open(src)
If Err.Number <> 0 Then MsgBox "Khong mo duoc file: " & Err.Description, 48: xl.Quit: WScript.Quit 1
wb.SaveAs dst, 52

' bo ban cu (neu co) roi import ban moi
For Each c In wb.VBProject.VBComponents
    If c.Name = "modTenDamCAD" Then wb.VBProject.VBComponents.Remove c
Next
Err.Clear
wb.VBProject.VBComponents.Import folder & "\modTenDamCAD.bas"
If Err.Number <> 0 Then
    MsgBox "Khong import duoc macro: " & Err.Description & vbCrLf & vbCrLf & _
           "Bat 'Trust access to the VBA project object model' (Trust Center) roi chay lai," & vbCrLf & _
           "hoac lam thu cong: Alt+F11 > File > Import File > modTenDamCAD.bas, roi chay TenDamCAD_TaoNut", 48
    wb.Close False: xl.Quit: WScript.Quit 1
End If
Err.Clear

' etabs_tendam.py phai nam canh file Excel
If fso.FileExists(folder & "\etabs_tendam.py") And LCase(folder) <> LCase(fso.GetParentFolderName(dst)) Then
    fso.CopyFile folder & "\etabs_tendam.py", fso.GetParentFolderName(dst) & "\etabs_tendam.py", True
End If

kq = xl.Run("'" & wb.Name & "'!TenDamCAD_CaiDat")
If Err.Number <> 0 Then kq = "Loi khi tao nut: " & Err.Description: Err.Clear
wb.Save
MsgBox "Da tao: " & dst & vbCrLf & kq & vbCrLf & vbCrLf & _
       "Sheet 'ETABS API' co them nut (cot K):" & vbCrLf & _
       " - Lay ETABS + ten dam CAD (tat ca)" & vbCrLf & _
       " - Ten dam CAD: ETABS, khong duoc thi CSV" & vbCrLf & vbCrLf & _
       "Sheet 'thep doc' / 'thep dai' / 'Kt xoan': o B14 chon 'Cad' de hien ten dam CAD.", 64
