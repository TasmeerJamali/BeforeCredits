# BeforeCredits

BeforeCredits covers posts and videos about titles you want to avoid. A Reel captioned “Avengers: Doomsday ending” gets a shutter. A cooking Reel beside it keeps playing with the site’s usual sound.

The browser checks rendered page text and labels on your device, including captions, hashtags and thumbnail descriptions. It uses local word matching with no LLM or cloud service. It cannot recognize faces, inspect video frames or transcribe speech. A clip with an ordinary caption can still give away the ending.

**Try it before installing.** Download the practice feed and open the HTML file in a browser. Send a fictional spoiler, then try the muted preview on the covered Reel. [Offline practice feed][practice] · [30-second demo][demo]

**Where are you using it?** [Instagram](#instagram-reels) · [YouTube and Shorts](#youtube-search-watch-pages-and-shorts) · [X](#x-twitter) · [Reddit](#reddit) · [WhatsApp Web](#whatsapp-web) · [TikTok, Facebook and Threads](#tiktok-facebook-and-threads) · [Install on your phone](#filter-posts-in-a-browser) · [Cover a native app](#cover-a-native-app)

## Using BeforeCredits in each app

Use the browser extension or phone userscript for individual posts. On Android, the standalone APK covers a whole app when you open it. If you want to keep scrolling past ordinary Reels and hide only the ones about your movie, use Instagram **in the browser**.

### Instagram Reels

Open Instagram Web and go to **Reels**. Leave **Cover all media** off. A football Reel can play with Instagram’s usual sound setting. When a Reel’s caption, hashtags or readable labels mention an enabled title, BeforeCredits pauses and mutes the video and puts a shutter over it. A fan edit or trailer can match even if its caption never says “spoiler.”

<a href="docs/screenshots/instagram-reel.jpg"><img src="docs/screenshots/instagram-reel.jpg" width="600" alt="A shutter covers the player on a real Doomsday Instagram Reel. Its button offers a 15-second muted preview."></a>

Choose **Preview 15s muted** to reveal just that clip. Scroll to the next Reel to end the preview early. In the signed-in test, two unrelated Reels played without a preview click, while the Doomsday fan edit stayed covered. For a trip to the cinema where even an unlabeled clip is too risky, turn on **Cover all media**. That setting also covers unrelated clips.

<a href="docs/screenshots/instagram-controls.jpg"><img src="docs/screenshots/instagram-controls.jpg" width="260" alt="The desktop BeforeCredits popup on Instagram Web with Cover all media enabled."></a>

*The second picture shows the desktop popup during the all-media test. That switch starts off on a fresh install.*

### YouTube search, watch pages and Shorts

Search for your movie on YouTube. You can type the full title in the search box. Shutters cover matching result cards, including their thumbnails, so the thumbnail cannot give the scene away while the title is hidden. The screenshot shows a search for **Avengers Doomsday**, where the results and the trailer panel on the right both matched.

<a href="docs/screenshots/youtube-search.jpg"><img src="docs/screenshots/youtube-search.jpg" width="760" alt="Live YouTube search results with one bouncer per matching row and a separate shutter on the trailer panel."></a>

On a **watch page**, the current video’s title can trigger a cover. On **Shorts**, each clip is checked separately. Swipe or scroll away during a muted preview and the shutter closes. The next Short can play normally if it has no match and **Cover all media** is off.

<a href="docs/screenshots/youtube-shorts.jpg"><img src="docs/screenshots/youtube-shorts.jpg" width="240" alt="A vertical YouTube Short behind the red cinema shutter with its muted-preview button."></a>

*Real YouTube Short, captured during the all-media test. The same Doomsday Short was also checked with selective filtering.*

### X (Twitter)

Use the timeline or search on **x.com**. A matching post gets its own cover. The query remains visible in the search box, as it does above the shutter in the picture. Nearby posts continue to use X’s normal controls. In the live test, an ordinary football video kept playing and scrolling away from a covered video’s preview stopped it.

<a href="docs/screenshots/x-search.jpg"><img src="docs/screenshots/x-search.jpg" width="460" alt="A real X search for Avengers Doomsday with the search field visible and a single matching post covered."></a>

You can still type a title when composing a post. The composer was tested with an unsent draft. The shield does not prevent you from publishing a spoiler yourself.

### Reddit

Open a community such as **r/marvelstudios** in your browser. A post title or visible card label can trigger the bouncer before you open the thread. In the community feed below, several highlights matched. An unrelated neighboring post remained readable, and the page could still scroll.

<a href="docs/screenshots/reddit-community.jpg"><img src="docs/screenshots/reddit-community.jpg" width="500" alt="Individual covers on public r/marvelstudios community highlights and a feed post."></a>

Reddit search has a different layout from the community feed. Version 1.2.1 narrows a search match to its own result row so the search field stays usable. The picture is from the live community feed. The search fix passed a regression test; Reddit’s access challenge limited the subsequent public retest.

### WhatsApp Web

With a linked WhatsApp Web session, read the conversation normally. BeforeCredits checks the messages rendered in the page. An ordinary “meet me at the cinema” message can stay readable beside a message that mentions your protected movie. Typing the movie title in chat search or the message box should leave your input visible and editable.

<a href="docs/screenshots/whatsapp-practice.jpg"><img src="docs/screenshots/whatsapp-practice.jpg" width="575" alt="Fictional group chat with an ordinary incoming message, an outgoing reply, and a covered incoming movie message."></a>

*This is the offline practice chat. The real WhatsApp Web check used search and an unsent self-chat draft. No private conversation is pictured.* To try the example, open the [practice feed][practice], choose **Group chat**, and press **Send incoming spoiler**.

This filter reads text already displayed by WhatsApp Web. Phone notifications, lock-screen previews and messages in the native WhatsApp app are separate surfaces. For a whole-app cover on Android, use the APK and select WhatsApp in **Choose apps**.

### TikTok, Facebook and Threads

These three websites are in the default site list. They have not had the same live test coverage as Instagram and YouTube. The examples below explain what the filter can use; there are no live screenshots for these three in this release.

**TikTok.** Open `tiktok.com` in the protected browser and scroll the video feed. A caption or hashtag such as `#AvengersDoomsday` can identify a clip. The same words spoken by the creator or burned into the footage supply no text for the matcher. If you want every clip kept behind a shutter for the evening, use **Cover all media**.

**Facebook.** Open the feed on `facebook.com`. A post that names your movie in its text or media labels can be covered, while a neighboring family update can stay readable. A shared video with only “watch until the end” in its caption may give the filter nothing to match. Use the page-reveal control only when you are ready to see nearby posts as well.

**Threads.** On `threads.com` or `threads.net`, a written post that names your film or show can trigger a cover. An indirect reply such as “I can’t believe that ending” can pass through. If people use an unfamiliar nickname for your movie, add it to your local titles and return to the conversation.

Open the BeforeCredits control on the site to check whether protection is on. **Protect this site** controls which website is filtered. **Cover all media** controls what gets covered there. Installing a browser add-on does not change what happens in the native TikTok, Facebook or Threads apps.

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

On a phone browser, tap the small **Shield on** control at the lower right of a supported page. Turn a pack on or off, enter one custom title per line, and tap **Save titles**. To check a change without revealing any posts, reopen the control and check which switches are on.

<a href="docs/screenshots/phone-controls.jpg"><img src="docs/screenshots/phone-controls.jpg" width="290" alt="The real phone userscript panel with the current site enabled, Avengers selected and Cover all media off."></a>

*Phone-sized browser test of the shipped userscript on a fictional page. This is the panel inside a webpage, after the script manager has been installed.*

- **Titles.** Avengers: Doomsday is enabled on a fresh install. Its pack includes English, Urdu and Hindi terms and handles zero-width characters. Add another movie, show or match to your titles. Turn on **General Movie/TV Spoilers** if you also want phrases such as “ending explained” to count.
- **Sites.** Matching starts on X/Twitter, Instagram, WhatsApp Web, YouTube, Reddit, TikTok, Facebook and Threads. **Protect this site** changes the current host. **Protect all sites** extends matching to other permitted sites. Your saved choice for a specific host takes priority.
- **Media.** **Cover all media** is a separate switch and starts off. Turn it on to cover ordinary images and clips too. The desktop extension also mutes protected tabs in this mode. On mobile, use the device volume controls for silence across audio sources.
- **Previews.** **Preview 15s muted** opens one covered video for up to 15 seconds. Scrolling it out of view, replacing the clip, or pressing **Cover now** closes it early. Anything shown during those seconds is visible. The page reveal opens the whole page.

## Cover a native app

The native companions work at the app or window level. They cannot pick out an individual message or Reel inside another app.

### Choose and open apps on Android

1. Install the [signed Android 1.1 APK][android] on Android 8 or later. In BeforeCredits, open Accessibility settings and enable **BeforeCredits app cover**. Return to the dashboard and wait for **Your shield is on**.
2. Tap **Choose apps**, check the apps you want covered, then tap **Done**. The test below uses Clock so you can see exactly what happens without opening a real feed.
3. For the earliest cover, use **Open Clock** (or your chosen app’s name) under **Open with cover in place**. **Back to safety** takes you home. **Reveal anyway** lets you enter that app for the current visit. Leaving it or locking the phone re-arms the cover.

<a href="docs/screenshots/android-dashboard.png"><img src="docs/screenshots/android-dashboard.png" width="200" alt="Android dashboard showing the shield is on, Choose apps, and Open Clock."></a>
<a href="docs/screenshots/android-app-picker.png"><img src="docs/screenshots/android-app-picker.png" width="200" alt="Android app picker with Clock selected and a Done button."></a>
<a href="docs/screenshots/android-cover.png"><img src="docs/screenshots/android-cover.png" width="200" alt="The cover over Clock with Back to safety and Reveal anyway."></a>

*The screenshots show the dashboard, app picker, and cover in order. All three are from the signed APK running on an emulator.* **Mute media on this output** changes the device’s media volume until you raise it. Opening a protected app directly from a notification or the launcher can expose a frame first. [Android setup details](android/README.md)

### Windows and native iOS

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
