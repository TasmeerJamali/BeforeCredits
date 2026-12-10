# BeforeCredits for Android

BeforeCredits puts an opaque cinema shutter over the Android apps you select. A brass-and-lime shield bouncer wags a finger behind the “No no, uh-uh!” greeting. The cover applies to the whole app. Revealing it opens every post, image and video for that visit.

<img src="../docs/screenshots/android-dashboard.png" width="200" alt="The dashboard with Choose apps and Open Clock.">
<img src="../docs/screenshots/android-app-picker.png" width="200" alt="Choose apps with Clock checked and Done at the top.">
<img src="../docs/screenshots/android-cover.png" width="200" alt="Clock behind the cover, with Back to safety and Reveal anyway.">

The first two screenshots show the Android 1.1 dashboard and app picker on an Android 9 emulator. The third shows the cover on Android 16.

## Install and enable

1. Download the signed APK on your phone and open it. Allow that installer to install this APK if Android asks. The minimum supported OS is Android 8.0. [Download BeforeCredits for Android](https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Android.apk)
2. Open **BeforeCredits → Set up app cover → Open settings**. Under downloaded or installed accessibility services, enable **BeforeCredits app cover**. If Android restricts this option for a sideload, follow the device's restricted-settings flow only if you trust the APK. On many phones this is under **Settings → Apps → BeforeCredits → ⋮ → Allow restricted settings**. Managed and manufacturer-customized phones can have different controls. [Android restricted settings](https://support.google.com/android/answer/12623953)
3. Return to BeforeCredits and tap **Choose apps**. Pick the browsers, social feeds, video players and messaging apps you want covered, then tap **Done**. The launcher, Settings, dialer and the shield itself are excluded from the picker.

Use **Open [app name]** in BeforeCredits for the earliest cover. The shortcut draws the shutter before launching the selected app. **Back to safety** goes home with the cover in place. **Reveal anyway** uncovers the entire app for this visit. Leaving the app or locking the phone ends the reveal.

For sound protection, use **Mute media on this output** before opening a protected app. This is a device media-volume change. It remains in effect after a reveal, exit or uninstall until you raise it yourself. The app shows the current media level for your selected output. Check headphones, Bluetooth, casting and non-media streams separately.

You can turn the service off in Android Accessibility settings, deselect apps at any time, or uninstall BeforeCredits. Choices stay in local app preferences. Automated backup is disabled.

After installing an update, reopen BeforeCredits and wait for **Your shield is on** before using a shortcut. Android reconnects the service asynchronously. If you launched a feed during that interval, go home and reopen it from BeforeCredits.

## Rehearse a recording

Open **Try the practice cover** on the dashboard. It shows the same original native Canvas and vector-drawable bouncer over a local practice screen, so you can record a reveal without opening another app or enabling Accessibility. The live accessibility overlay uses Android’s secure-window flag. Set Android’s animator duration scale to zero or enable the system motion-removal setting to get a still frame.

## Coverage and privacy

Use one foreground app at a time on the phone's primary display. When opening a protected app from a notification, launcher icon, link or Recents, Android can show a frame or play audio before reporting the foreground change. An OEM killing the service can prevent the cover from appearing. Check for **Your shield is on** before relying on it. Android notifications, previews in the app switcher, split-screen, picture-in-picture, external displays and casting can show content outside the cover. Hide message previews on the lock screen and in notifications separately.

The Accessibility service subscribes only to window-state changes. It uses the window's package and class names to identify a selected app and distinguish a real app switch from its own overlay or a system dialog. The cover yields on system interruptions and keeps system navigation available. The service does not access the view hierarchy, event text, screenshots, microphone, notification contents, messages or media. It does not inject gestures or maintain an activity log. The manifest's only requested permission is `android.permission.MODIFY_AUDIO_SETTINGS`, used when you press the mute button. The service declaration requires Android's system binding permission. There is no Internet permission, analytics SDK or network client. [Android AccessibilityServiceInfo](https://developer.android.com/reference/android/accessibilityservice/AccessibilityServiceInfo) · [Android AccessibilityEvent](https://developer.android.com/reference/android/view/accessibility/AccessibilityEvent)

## Build a signed APK on Windows

The source uses framework APIs, JDK 17, Android SDK Platform 33, and Build Tools 36.0.0. Once these tools are installed the build is offline. The app's minimum SDK is 26 and its target SDK is 33.

Run PowerShell from this directory. Set `JAVA_HOME` to the JDK and `ANDROID_HOME` to the SDK. Generate your own signing key once in a private directory and retain it for later updates.

```powershell
$store = Read-Host 'Full path to your private .p12 signing keystore'
$env:BC_KEYSTORE_PASS = [Net.NetworkCredential]::new('', (Read-Host 'Keystore password' -AsSecureString)).Password
try {
    if (-not (Test-Path -LiteralPath $store)) {
        & "$env:JAVA_HOME/bin/keytool.exe" -genkeypair -alias beforecredits -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=BeforeCredits Local" -storetype PKCS12 -keystore $store -storepass:env BC_KEYSTORE_PASS
        if ($LASTEXITCODE) { throw 'Key creation failed' }
    }
    .\build.ps1 -Keystore $store -KeyAlias beforecredits -Output "$PWD/BeforeCredits-Android.apk"
} finally {
    Remove-Item Env:BC_KEYSTORE_PASS -ErrorAction SilentlyContinue
}
```

The script compiles XML resources and Java, creates DEX bytecode, aligns the APK, signs it, verifies the signature and displays its SHA-256. A new signing key produces a different APK and does not update an installation signed with the distributed key. Uninstalling the old package to switch signers clears its selected apps.

## Exercise the release

Create a disposable Pixel 2 AVD named `BeforeCredits_Bouncer_QA` with the API 28 Google APIs x86_64 image, portrait 1080 × 1920 and 420 dpi. Start it headless with the Android Emulator’s `-no-window -no-snapshot` options. Use Python 3.9+ with Pillow installed. Find the emulator’s serial with `adb devices`, then run the following from this directory, substituting the serial and APK path.

```powershell
python tests/emulator_smoke.py --serial emulator-5576 --apk .\BeforeCredits-Android.apk --screenshot .\bouncer-test.png
```

The test checks the installed version and absence of Internet permission, selects the synthetic Clock app, verifies media mute, opens the shortcut, compares moving and reduced-motion frames from the emulator host, and exercises reveal, Home, reentry, lock/unlock, the notification shade and unselected Settings. It operates only on the named disposable emulator. The release app contains no test runner or screen capture code.
