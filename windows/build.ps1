param([string]$Output = (Join-Path $PSScriptRoot 'BeforeCredits-Windows.exe'))
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { $compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319/csc.exe' }
$Output = [IO.Path]::GetFullPath($Output)
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($Output)) | Out-Null
$iconPath = Join-Path ([IO.Path]::GetTempPath()) ('BeforeCredits-' + [Guid]::NewGuid() + '.ico')
try {
    Add-Type -AssemblyName System.Drawing
    $bitmap = New-Object Drawing.Bitmap 64,64
    $canvas = [Drawing.Graphics]::FromImage($bitmap)
    $canvas.Clear([Drawing.Color]::FromArgb(25,28,25))
    $lime = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(205,244,100))
    $ink = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(25,28,25))
    $canvas.FillRectangle($lime,8,13,48,38)
    $canvas.FillRectangle($ink,16,23,32,5)
    $canvas.FillRectangle($ink,16,35,21,5)
    $memory = New-Object IO.MemoryStream
    $bitmap.Save($memory,[Drawing.Imaging.ImageFormat]::Png)
    $png = $memory.ToArray()
    $bytes = New-Object IO.BinaryWriter ([IO.File]::Create($iconPath))
    try {
        $bytes.Write([uint16]0); $bytes.Write([uint16]1); $bytes.Write([uint16]1)
        $bytes.Write([byte]64); $bytes.Write([byte]64); $bytes.Write([byte]0); $bytes.Write([byte]0)
        $bytes.Write([uint16]1); $bytes.Write([uint16]32); $bytes.Write([uint32]$png.Length)
        $bytes.Write([uint32]22); $bytes.Write([byte[]]$png)
    } finally { $bytes.Dispose(); $memory.Dispose(); $ink.Dispose(); $lime.Dispose(); $canvas.Dispose(); $bitmap.Dispose() }
    $sources = @(Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*.cs' -File | Sort-Object Name | ForEach-Object FullName)
    & $compiler /nologo /target:winexe /platform:anycpu /optimize+ /utf8output /codepage:65001 "/win32manifest:$PSScriptRoot/app.manifest" "/win32icon:$iconPath" "/out:$Output" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll $sources
    if ($LASTEXITCODE) { throw 'Windows build failed.' }
    Write-Output $Output
} finally { if (Test-Path -LiteralPath $iconPath) { Remove-Item -LiteralPath $iconPath } }
