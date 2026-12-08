' Chay file nay (double-click) de Excel tu ghep macro vao file .xlsm
' Yeu cau: Excel > File > Options > Trust Center > Macro Settings > bat "Trust access to the VBA project object model"
Dim fso, folder, xl, wb
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
On Error Resume Next
Set xl = CreateObject("Excel.Application")
xl.Visible = True
Set wb = xl.Workbooks.Open(folder & "\Kiem_tra_san_strip.xlsx")
wb.VBProject.VBComponents.Import folder & "\vba\modStrip.bas"
If Err.Number = 0 Then
Dim codeName, code, fso2, ts
codeName = wb.Worksheets("CauHinh").CodeName
Set fso2 = CreateObject("Scripting.FileSystemObject")
Set ts = fso2.OpenTextFile(folder & "\vba\Sheet_CauHinh.txt", 1)
code = ts.ReadAll: ts.Close
wb.VBProject.VBComponents(codeName).CodeModule.AddFromString code
End If
If Err.Number <> 0 Then
  MsgBox "Khong import duoc macro: " & Err.Description & vbCrLf & vbCrLf & _
         "Hay bat 'Trust access to the VBA project object model' (Trust Center) roi chay lai," & vbCrLf & _
         "hoac import thu cong: Alt+F11 > File > Import File > vba\modStrip.bas", 48
  WScript.Quit 1
End If
xl.Run "modStrip.TaoNut"
wb.SaveAs folder & "\Kiem_tra_san_strip.xlsm", 52
MsgBox "Da tao Kiem_tra_san_strip.xlsm. Dong va mo lai file .xlsm, bat Enable Content.", 64
