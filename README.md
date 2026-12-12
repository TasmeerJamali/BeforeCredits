# BeforeCredits

BeforeCredits covers posts and videos about titles you want to avoid. A Reel captioned “Avengers: Doomsday ending” gets a shutter. A cooking Reel beside it keeps playing with the site’s usual sound.

The browser checks rendered page text and labels on your device, including captions, hashtags and thumbnail descriptions. It uses local word matching with no LLM or cloud service. It cannot recognize faces, inspect video frames or transcribe speech. A clip with an ordinary caption can still give away the ending.

**Try it before installing.** Download the practice feed and open the HTML file in a browser. Send a fictional spoiler, then try the muted preview on the covered Reel. [Offline practice feed][practice] · [30-second demo][demo]

<a href="docs/screenshots/youtube-search.jpg"><img src="docs/screenshots/youtube-search.jpg" width="720" alt="BeforeCredits shutters matching YouTube search results and the trailer panel."></a>

[Instagram, Reddit and X test screenshots](docs/screenshots/) · [What the tests covered](VERIFICATION.md)

## Filter posts in a browser

### Chrome or Edge on a computer

1. Download and extract the extension ZIP. Keep the extracted folder. [Desktop extension 1.2.1][desktop]
2. Open `chrome://extensions` or `edge://extensions`. Turn on **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
3. Pin BeforeCredits and reload a social tab. Open the toolbar popup to check **Guard on** or add a title. For an existing unpacked install, replace the files in its folder, click **Reload** in the extensions manager, then refresh the tab.

The desktop build requires Chrome or Edge 116 or later.

### Firefox on Android

1. Install Violentmonkey in **Firefox for Android**. Download the BeforeCredits import ZIP to your phone and leave it zipped. [Violentmonkey on Mozilla Add-ons](https://addons.mozilla.org/en-US/android/addon/violentmonkey/) · [Firefox import ZIP][firefox]
2. In Firefox’s extensions menu, open **Violentmonkey → Open Dashboard → Settings → Import from zip**. Select the downloaded file.
3. Confirm that BeforeCredits is enabled in the dashboard. Reload a supported feed and tap **Shield on** to manage it.

### Safari on iPhone or iPad

1. Install and open Userscripts. Choose a scripts directory under **On My iPhone** or **On My iPad** in Files. [Userscripts on the App Store](https://apps.apple.com/app/userscripts/id1463298887)
2. Save the script in that exact directory as `BeforeCredits.user.js`. In **Settings → Apps → Safari → Extensions**, enable Userscripts and allow access to the sites you want to filter. Older iOS versions put Safari directly under Settings. [Safari userscript][safari]
3. Open a feed in Safari, open **Userscripts** from the page menu, and confirm BeforeCredits is enabled. Reload the page and look for **Shield on**. [Phone browser setup and troubleshooting](mobile-web/README.md)

## Choose what to cover

In the 1.3 source build, open **Test a caption** in the desktop popup or phone controls to check a phrase against your saved filters. The practice feed uses its own examples and count. **Use site default** clears the current site's override so it follows your general site settings again. The download links on this page point to the published 1.2.1 release.

- **Titles.** Avengers: Doomsday is enabled on a fresh install. Its pack includes English, Urdu and Hindi terms and handles zero-width characters. Add another movie, show or match to your titles. Turn on **General Movie/TV Spoilers** if you also want phrases such as “ending explained” to count.
- **Sites.** Matching starts on X/Twitter, Instagram, WhatsApp Web, YouTube, Reddit, TikTok, Facebook and Threads. **Protect this site** changes the current host. **Protect all sites** extends matching to other permitted sites. Your saved choice for a specific host takes priority.
- **Media.** **Cover all media** is a separate switch and starts off. Turn it on to cover ordinary images and clips too. The desktop extension also mutes protected tabs in this mode. On mobile, use the device volume controls for silence across audio sources.
- **Previews.** **Preview 15s muted** opens one covered video for up to 15 seconds. Scrolling it out of view, replacing the clip, or pressing **Cover now** closes it early. Anything shown during those seconds is visible. The page reveal opens the whole page.

## Cover a native app

The native companions work at the app or window level. They cannot pick out an individual message or Reel inside another app.

- **Android 8 or later.** Install the signed APK, open BeforeCredits, enable **BeforeCredits app cover** in Accessibility settings, then tap **Choose apps**. For the earliest cover, launch a selected app from the BeforeCredits dashboard. **Back to safety** goes home. **Reveal anyway** opens that visit. Opening from another app or a notification can expose a frame first. [Android 1.1 APK][android] · [Android setup and mute controls](android/README.md)
- **Windows 10 or 11.** Run the companion, choose a running app or enter its executable name, then click **Protect app**. BeforeCredits minimizes that app’s windows and lets you reveal one. Per-app mute is optional. The EXE is unsigned. Windows Smart App Control can block it. [Windows EXE][windows] · [Windows setup and limitations](windows/README.md)
- **Native iPhone or iPad apps.** Developers can build the iOS 16+ Screen Time companion from source. It requires a Mac, Xcode, signing and Family Controls authorization. The release includes no installable iOS app. For filtering posts in Safari, use the userscript above. [iOS build instructions](ios/README.md)

## Permissions and privacy

- **Desktop extension.** Its manifest requests `storage` for local settings and the daily count, `scripting` for site-specific startup rules, and `offscreen` for optional synthesized sound effects. Host permissions cover `http://*/*` and `https://*/*`, so you can enable filtering on a site you choose. The code examines page text in memory. It does not upload posts or save browsing history. The extension page policy sets `connect-src 'none'`. [Manifest](browser/manifest.json)
- **Mobile userscript.** It runs in the top-level web document on sites your script manager permits. It requests only `GM.getValue` and `GM.setValue` for settings. The filtering code makes no network calls. The website and script manager have their own permissions and network behavior. [Userscript source](mobile-web/mobile.template.js)
- **Android.** You enable the accessibility service in Settings. Android binds it with `BIND_ACCESSIBILITY_SERVICE`. It receives window-change events, with `canRetrieveWindowContent="false"` and screenshot capture disabled. The APK’s only requested permission is `MODIFY_AUDIO_SETTINGS` for the manual mute button. It has no `INTERNET` permission.
- **Windows and iOS.** Windows uses process names, window state and optional audio sessions with ordinary user privileges. The iOS source requests the `com.apple.developer.family-controls` entitlement and individual Screen Time authorization. Apple’s picker supplies opaque tokens for the selected apps.

Coverage depends on the browser, site and operating system. Notifications, app-switcher previews, casting and picture-in-picture can show content outside the cover. A harmless mention can trigger it, and an unlabeled spoiler can get through. It cannot guarantee a spoiler-free screen or silence.

## Develop and test

The desktop extension loads directly from the [browser directory](browser/). Run the matcher and site-policy tests from the repository root.

```sh
node --test tests/matcher.test.cjs tests/policy.test.cjs
```

To package the browser extension, practice feed and phone scripts, choose an output directory outside the repository.

```sh
python mobile-web/build.py --output ../beforecredits-release
python package.py ../beforecredits-release
```

The verification guide lists browser integration tests, live-site checks, native build checks and remaining device gaps. Physical Android and iPhone behavior still needs on-device validation. [Tests and verification](VERIFICATION.md) · [Release files and checksums](https://github.com/TasmeerJamali/BeforeCredits/releases/tag/v1.2.1)

To report a missed match or send a patch, see [Contributing](CONTRIBUTING.md). For a private security report, see [Security](SECURITY.md).

The code, original bouncer artwork and generated practice media are available under the [MIT License](LICENSE). Third-party site marks and content in test screenshots belong to their respective owners.

[practice]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Practice.html
[demo]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Demo.mp4
[desktop]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Browser.zip
[firefox]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Firefox-Android.zip
[safari]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits.user.js
[android]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Android.apk
[windows]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Windows.exe
