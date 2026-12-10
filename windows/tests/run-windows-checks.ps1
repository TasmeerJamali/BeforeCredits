param([string]$Artifacts = (Join-Path ([IO.Path]::GetTempPath()) ('BeforeCreditsQA-' + [Guid]::NewGuid())))
$ErrorActionPreference = 'Stop'
$Artifacts = [IO.Path]::GetFullPath($Artifacts)
[IO.Directory]::CreateDirectory($Artifacts) | Out-Null
$source = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { $compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319/csc.exe' }
$sources = @((Get-ChildItem -LiteralPath $source -Filter '*.cs' -File).FullName) + @((Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*.cs' -File).FullName)
$exe = Join-Path $Artifacts 'BcPrivateChecks.exe'
$report = Join-Path $Artifacts ('native-checks-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmssfff') + '.txt')
& $compiler /nologo /target:winexe /main:BeforeCredits.NativeChecks /platform:anycpu /optimize+ /utf8output /codepage:65001 "/win32manifest:$source/app.manifest" "/out:$exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll $sources
if ($LASTEXITCODE) { throw 'Could not compile QA harness.' }
$job = Start-Process -FilePath $exe -ArgumentList @('harness', ('"' + $report + '"')) -WindowStyle Hidden -PassThru -Wait
Get-Content -LiteralPath $report
if ($job.ExitCode) { throw "Windows integration checks failed. See $report" }
