# Optional CI fixture, separate from the BeforeCredits build and installer.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'This fixture is limited to a disposable GitHub-hosted Windows runner.'
}
$folder = Join-Path $env:RUNNER_TEMP 'beforecredits-evaluation-cable'
New-Item -ItemType Directory -Path $folder | Out-Null
$archive = Join-Path $folder 'VBCABLE_Driver_Pack46.zip'
Invoke-WebRequest 'https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack46.zip' -OutFile $archive
if ((Get-FileHash -Algorithm SHA256 $archive).Hash -ne 'BC44E8974191A5A2427D6C979E2DAB08DBB09925F3F435DFA2F0BA3E45B6EB90') {
    throw 'VB-Audio package digest mismatch.'
}
Expand-Archive $archive -DestinationPath $folder
$files = @{
    'vbaudio_cable64_win10.cat' = 'Microsoft Windows Hardware Compatibility Publisher'
    'vbaudio_cable64_win10.sys' = 'BUREL VINCENT Entrepreneur individuel'
    'VBCABLE_Setup_x64.exe' = 'BUREL VINCENT Entrepreneur individuel'
}
foreach ($file in $files.Keys) {
    $signature = Get-AuthenticodeSignature -LiteralPath (Join-Path $folder $file)
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.GetNameInfo('SimpleName',$false) -ne $files[$file]) {
        throw "Unrecognized signature on $file."
    }
    Write-Output "$file verified: $($files[$file])"
}
Start-Service AudioEndpointBuilder
Start-Service Audiosrv
$inf = Join-Path $folder 'vbMmeCable64_win10.inf'
pnputil.exe /add-driver $inf
if ($LASTEXITCODE) { throw 'Windows rejected the signed driver package.' }
$installer = Start-Process -FilePath (Join-Path $folder 'VBCABLE_Setup_x64.exe') -ArgumentList '-i','-h' -WorkingDirectory $folder -WindowStyle Hidden -PassThru
$limit = [DateTime]::UtcNow.AddSeconds(35)
do {
    $cable = Get-PnpDevice -Class Media -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'OK' -and $_.FriendlyName -eq 'VB-Audio Virtual Cable' } | Select-Object -First 1
    if ($cable) { break }
    Start-Sleep -Seconds 2
} until ([DateTime]::UtcNow -ge $limit)
if (!$cable) { throw 'Windows did not enumerate the signed virtual audio device.' }
$cable | Format-Table Status,FriendlyName,InstanceId
pnputil.exe /restart-device $cable.InstanceId
if ($LASTEXITCODE) { throw 'Windows could not restart the test device.' }
Restart-Service AudioEndpointBuilder -Force
Start-Service Audiosrv
Start-Sleep -Seconds 4
Get-PnpDevice -Class AudioEndpoint -PresentOnly -ErrorAction SilentlyContinue | Format-Table Status,FriendlyName
