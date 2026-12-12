# BeforeCredits for Windows

BeforeCredits gives selected Windows apps a reveal step. If you protect WhatsApp, both an ordinary conversation and a possible spoiler open behind that step. The app does not read messages or identify Avengers scenes.

## Set up in three steps

1. **Open BeforeCredits.** Download and start **BeforeCredits-Windows.exe** on Windows 10 or 11. The first run opens with an empty list. This build is unsigned. Windows installations that enforce trusted publisher signing require an approved build. [Download BeforeCredits for Windows](https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Windows.exe)
2. **Pick an app.** Choose a running app or type a name such as **WhatsApp.exe**, then click **Protect app**. BeforeCredits minimizes its ordinary windows, including background windows. Repeat for additional apps. Select **Keep in tray** to keep protection running.
3. **Choose when to reveal.** Open a protected window and choose **Reveal once** or **Keep covered**. If a prompt does not appear, open BeforeCredits, select the app, and click **Open once…**. Window numbers let you choose a window without exposing its title.

Switching away ends a reveal. Choose **Cover all** in settings or **Cover all now** in the tray menu to close any reveal prompt and cover every protected window. Double-click the tray icon to reopen settings. In the protected apps list, **Enter** opens the same window chooser as **Open once…**. **Remove** stops guarding one app. **Quit shield** or closing settings ends protection, and minimized apps can then be restored normally. Launch BeforeCredits each time you want the shield.

## Sound

**Mute selected apps, including during reveals** is off initially. When enabled, BeforeCredits checks active playback devices for Windows shared-mode audio sessions that belong to the selected executable names. Muting continues during a visual reveal. Clearing the checkbox, removing an app or exiting normally releases the mute on sessions that BeforeCredits changed. Sessions that were already muted stay muted.

A new audio session can play before the guard detects it. Audio from a helper process or exclusive-mode device can escape detection. For silence from the first instant, mute the app or device before opening media. The **Volume mixer** button opens Windows' own settings. If Windows killed the guard while it held a mute, use that mixer to restore the app's sound.

## Coverage

The guard minimizes matching foreground and background windows. Windows reports visibility and focus changes after they happen, so a newly shown or restored window may flash briefly. Privileged apps, certain custom or non-activating windows, system dialogs, notifications, taskbar thumbnails, Alt+Tab previews, lock screens and other desktops can fall outside the guard. Turn off preview text and images in the messaging app or Windows notification settings if you need that protection. Inside a revealed window, everything remains visible until you switch away or re-cover it.

The program uses local window handles, process names and visible/minimized state. It stores your selected executable names and mute preference at `%LOCALAPPDATA%\BeforeCredits\windows.ini`. It does not record screen pixels, audio, window titles, conversations, URLs or activity history. It requests ordinary user privileges and makes no network calls.

## Windows signing and verification

This release is an **unsigned local build**. On the development PC, Windows 11 Smart App Control rejected the release EXE and the native integration-test executable with error 4551. A trusted signed build or a distribution approved by the device administrator is needed on a PC enforcing that policy.

The previous hosted Windows Server 2025 run passed all 38 checks with zero skips. That included 16 guard and settings checks and 22 native checks. The latter exercised the production settings and reveal forms against two real fixture windows on a private desktop. They covered foreground and background minimize, single-window reveal, switching away, manual cover, removal and quit. The current suite also checks retry timing, process changes, filtered scans and the settings button for covering all windows.

Three of the native checks used a signed VB-CABLE virtual playback device and a real Windows Core Audio session playing silent PCM. The shield muted the selected session, restored its original unmuted state when disabled, and preserved a previously muted session on quit. Physical speaker output and first-sample timing remain unmeasured.

## Build and test from source

Run `powershell -File .\build.ps1` from this folder on Windows. The script uses the Windows .NET Framework C# compiler and writes `BeforeCredits-Windows.exe`. Use `-Output <path>` for a different output location.

With a .NET 8 SDK, run `dotnet run --project tests/logic/GuardChecks.csproj` for the state and settings tests. On a Windows machine that permits local test executables, run `powershell -File .\tests\run-windows-checks.ps1`. The native harness creates a private unswitched desktop, launches disposable fixture windows and checks the actual UI, minimize/restore operations and a silent fixture audio session when available. Its test executables and report go into a fresh temporary directory.

The optional `virtual_audio` input in the Windows GitHub Actions workflow evaluates playback on a disposable hosted runner. It downloads VB-CABLE from its publisher, verifies the pinned package digest, verifies the driver and installer signatures, and requires all three audio assertions to run. The normal build has no driver dependency. Review the publisher's terms before using this optional fixture in ongoing CI. [VB-Audio licensing](https://vb-audio.com/Services/licensing.htm)
