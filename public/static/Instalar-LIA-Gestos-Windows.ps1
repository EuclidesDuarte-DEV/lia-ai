Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$form=New-Object Windows.Forms.Form
$form.Text='LIA AI | Instalador de Gestos'
$form.Size=New-Object Drawing.Size(530,355)
$form.StartPosition='CenterScreen'
$form.BackColor=[Drawing.Color]::FromArgb(22,26,39)
$form.ForeColor=[Drawing.Color]::White
$form.FormBorderStyle='FixedDialog'
$form.MaximizeBox=$false
$heading=New-Object Windows.Forms.Label
$heading.Text='LIA AI   /   GESTOS'
$heading.Font=New-Object Drawing.Font('Segoe UI',19,[Drawing.FontStyle]::Bold)
$heading.SetBounds(32,26,455,45)
$form.Controls.Add($heading)
$info=New-Object Windows.Forms.Label
$info.Text='Controle o Windows com as maos. Sua camera permanece local.\nInstale ou atualize sem abrir comandos.'
$info.Font=New-Object Drawing.Font('Segoe UI',10)
$info.SetBounds(33,84,460,55)
$form.Controls.Add($info)
$status=New-Object Windows.Forms.Label
$status.Text='Pronto para instalar ou atualizar.'
$status.SetBounds(33,155,460,26)
$form.Controls.Add($status)
$progress=New-Object Windows.Forms.ProgressBar
$progress.SetBounds(33,185,454,15)
$progress.Style='Continuous'
$form.Controls.Add($progress)
$button=New-Object Windows.Forms.Button
$button.Text='Remover antigo e instalar novo'
$button.SetBounds(33,223,214,43)
$button.BackColor=[Drawing.Color]::FromArgb(132,228,111)
$button.ForeColor=[Drawing.Color]::Black
$button.FlatStyle='Flat'
$form.Controls.Add($button)
$close=New-Object Windows.Forms.Button
$close.Text='Fechar'
$close.SetBounds(268,223,219,43)
$close.FlatStyle='Flat'
$form.Controls.Add($close)
$close.Add_Click({$form.Close()})
$button.Add_Click({
 $button.Enabled=$false
 $progress.Style='Marquee'
 $status.Text='Baixando arquivos oficiais...'
 $form.Refresh()
 try {
  $ErrorActionPreference='Stop'
  $dir=Join-Path $env:LOCALAPPDATA 'LIA\Gestos\integracao'
  $parent=Split-Path $dir -Parent
  [IO.Directory]::CreateDirectory($parent)|Out-Null
  $stage=Join-Path $parent ('integracao-nova-'+[guid]::NewGuid().ToString('N'))
  $backup=Join-Path $parent ('integracao-anterior-'+[guid]::NewGuid().ToString('N'))
  [IO.Directory]::CreateDirectory($stage)|Out-Null
  $repo='EuclidesDuarte-DEV/lia-ai'
  $api='https://api.github.com/repos/'+$repo+'/commits/v2-cloud-rc1'
  $revision=(Invoke-RestMethod -Uri $api -Headers @{'User-Agent'='LIA-Gestos-Installer'}).sha
  if($revision -notmatch '^[a-f0-9]{40}$'){throw 'Versao invalida'}
  $base='https://raw.githubusercontent.com/'+$repo+'/'+$revision+'/desktop/gestos/'
  $files=@('Iniciar-LIA-Gestos.cmd','bootstrap.py','wheels.json','gestures.py','lia_gestos.py')
  foreach($name in $files){
   $status.Text='Instalando '+$name
   $form.Refresh()
   $target=Join-Path $stage $name
   $tmp=$target+'.download'
   Invoke-WebRequest -UseBasicParsing -Uri ($base+$name) -OutFile $tmp
   if((Get-Item $tmp).Length -lt 100){throw 'Download incompleto: '+$name}
   Move-Item -Force $tmp $target
  }
  Set-Content -Path (Join-Path $stage 'version.txt') -Value $revision
  $status.Text='Substituindo a instalacao anterior...'
  $form.Refresh()
  # Do not remove unrelated folders or the private Python runtime.
  # Preserve the previous integration until the new one is in place.
  if(Test-Path -LiteralPath $dir){Move-Item -LiteralPath $dir -Destination $backup -ErrorAction Stop}
  try {Move-Item -LiteralPath $stage -Destination $dir -ErrorAction Stop}
  catch {
   if(Test-Path -LiteralPath $backup){Move-Item -LiteralPath $backup -Destination $dir -ErrorAction SilentlyContinue}
   throw
  }
  $root='HKCU:\Software\Classes\lia-gestos'
  New-Item -Path ($root+'\shell\open\command') -Force|Out-Null
  Set-Item -Path $root -Value 'URL:LIA Gestos'
  New-ItemProperty -Path $root -Name 'URL Protocol' -Value '' -PropertyType String -Force|Out-Null
  $launcher=Join-Path $dir 'Iniciar-LIA-Gestos.cmd'
  Set-Item -Path ($root+'\shell\open\command') -Value ('"'+$launcher+'" --dwell-click')
  if(Test-Path -LiteralPath $backup){Remove-Item -LiteralPath $backup -Recurse -Force -ErrorAction Stop}
  $status.Text='LIA Gestos instalada e atualizada!'
  [Windows.Forms.MessageBox]::Show('Controlador antigo substituido pela versao atual. Abra a LIA para iniciar os gestos.','LIA AI')|Out-Null
 } catch {
  if($stage -and (Test-Path -LiteralPath $stage)){Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue}
  $status.Text='Falha na instalacao.'
  [Windows.Forms.MessageBox]::Show($_.Exception.Message,'LIA AI - Erro')|Out-Null
 } finally {
  $progress.Style='Continuous'
  $button.Enabled=$true
 }
})
[void]$form.ShowDialog()
