param(
    [Parameter(Mandatory=$true)][string]$Keystore,
    [Parameter(Mandatory=$true)][string]$KeyAlias,
    [Parameter(Mandatory=$true)][string]$Output,
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Jdk = $env:JAVA_HOME,
    [string]$BuildTools = '36.0.0',
    [string]$Platform = 'android-33'
)
$ErrorActionPreference = 'Stop'
function Run([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$([IO.Path]::GetFileName($Program)) failed (exit $LASTEXITCODE)" }
}
if (-not $env:BC_KEYSTORE_PASS) { throw 'Set BC_KEYSTORE_PASS in the current process before signing.' }
if (-not $Sdk -or -not $Jdk) { throw 'Set ANDROID_HOME and JAVA_HOME or pass -Sdk and -Jdk.' }
$toolsDir = Join-Path $Sdk "build-tools/$BuildTools"
$androidJar = Join-Path $Sdk "platforms/$Platform/android.jar"
$src = Join-Path $PSScriptRoot 'src/main'
$keystoreFile = (Resolve-Path -LiteralPath $Keystore).Path
$outputFile = [IO.Path]::GetFullPath($Output)
$scratch = Join-Path ([IO.Path]::GetTempPath()) ('beforecredits-' + [Guid]::NewGuid().ToString('N'))
$classDir = Join-Path $scratch 'classes'
$generated = Join-Path $scratch 'generated'
$dexDir = Join-Path $scratch 'dex'
$compiled = Join-Path $scratch 'resources.zip'
$unsigned = Join-Path $scratch 'unsigned.apk'
$aligned = Join-Path $scratch 'aligned.apk'
$signed = Join-Path $scratch 'signed.apk'
$classJar = Join-Path $scratch 'classes.jar'
$previousJava = $env:JAVA_HOME
$previousPath = $env:Path
try {
    $env:JAVA_HOME = $Jdk
    $env:Path = (Join-Path $Jdk 'bin') + ';' + $previousPath
    [IO.Directory]::CreateDirectory($classDir) | Out-Null
    [IO.Directory]::CreateDirectory($generated) | Out-Null
    [IO.Directory]::CreateDirectory($dexDir) | Out-Null
    Run (Join-Path $toolsDir 'aapt2.exe') @('compile', '--dir', (Join-Path $src 'res'), '-o', $compiled)
    Run (Join-Path $toolsDir 'aapt2.exe') @('link', '-o', $unsigned, '--manifest', (Join-Path $src 'AndroidManifest.xml'), '--java', $generated, '-I', $androidJar, $compiled)
    $javaFiles = @(Get-ChildItem -Path @((Join-Path $src 'java'), $generated) -Recurse -File -Filter '*.java' | ForEach-Object { $_.FullName })
    Run (Join-Path $Jdk 'bin/javac.exe') (@('--release', '8', '-encoding', 'UTF-8', '-classpath', $androidJar, '-d', $classDir) + $javaFiles)
    Run (Join-Path $Jdk 'bin/jar.exe') @('cf', $classJar, '-C', $classDir, '.')
    Run (Join-Path $toolsDir 'd8.bat') @('--lib', $androidJar, '--min-api', '26', '--output', $dexDir, $classJar)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::Open($unsigned, 'Update')
    try { [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $dexDir 'classes.dex'), 'classes.dex') | Out-Null }
    finally { $zip.Dispose() }
    Run (Join-Path $toolsDir 'zipalign.exe') @('-f', '4', $unsigned, $aligned)
    $signArgs = @('sign', '--ks', $keystoreFile, '--ks-key-alias', $KeyAlias, '--ks-pass', 'env:BC_KEYSTORE_PASS', '--v4-signing-enabled', 'false', '--out', $signed)
    if ($env:BC_KEY_PASS) { $signArgs += @('--key-pass', 'env:BC_KEY_PASS') }
    Run (Join-Path $toolsDir 'apksigner.bat') ($signArgs + $aligned)
    Run (Join-Path $toolsDir 'apksigner.bat') @('verify', '--verbose', $signed)
    Run (Join-Path $toolsDir 'zipalign.exe') @('-c', '4', $signed)
    [IO.Directory]::CreateDirectory((Split-Path -Parent $outputFile)) | Out-Null
    Copy-Item -LiteralPath $signed -Destination $outputFile
    Get-FileHash -Algorithm SHA256 -LiteralPath $outputFile | Select-Object Algorithm,Hash
} finally {
    $env:JAVA_HOME = $previousJava
    $env:Path = $previousPath
    $tmp = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    $resolvedScratch = [IO.Path]::GetFullPath($scratch)
    if ($resolvedScratch.StartsWith($tmp, [StringComparison]::OrdinalIgnoreCase) -and (Split-Path $resolvedScratch -Leaf) -match '^beforecredits-[0-9a-f]{32}$' -and (Test-Path -LiteralPath $resolvedScratch)) {
        Remove-Item -LiteralPath $resolvedScratch -Recurse -Force
    }
}
