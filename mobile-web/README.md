# BeforeCredits on a phone browser

BeforeCredits puts an animated cinema bouncer over posts and clips that match your topic. Ordinary photos, videos and audio keep their normal behavior on protected feeds. X/Twitter, Instagram, WhatsApp Web, YouTube, Reddit, TikTok, Facebook and Threads are protected by default. Other websites start with **Shield off**. The control appears in the lower-right corner of HTTP and HTTPS pages where the script manager may run.

## Firefox on Android

1. Save **BeforeCredits-Firefox-Android.zip** to your phone. Keep it zipped. [Download the Firefox import ZIP](https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Firefox-Android.zip)
2. In Firefox for Android, install **Violentmonkey** from [Mozilla Add-ons](https://addons.mozilla.org/en-US/android/addon/violentmonkey/). It needs permission to run on the websites you want covered.
3. From Firefox’s extensions menu, open **Violentmonkey**, choose **Open Dashboard** (the gear button), then open **Settings**. Tap **Import from zip** and choose the downloaded file using Android’s file picker.
4. Check that **BeforeCredits** appears in the dashboard and its switch is on. Reload a regular webpage that has no spoilers. Tap **Shield off**, then **Protect this site**. Check that the control reads **Shield on** and ordinary pictures stay visible. If you browse in private tabs, allow the extension in private browsing in Firefox settings and repeat the check there.

The ZIP contains one script with the same contents as the Safari file. [Violentmonkey import format](https://github.com/violentmonkey/violentmonkey/discussions/2434)

## Safari on iPhone or iPad

1. Install [Userscripts on the App Store](https://apps.apple.com/app/userscripts/id1463298887). Open the app, choose **Set Userscripts Directory** if needed, and select a folder under **On My iPhone** or **On My iPad** in Files.
2. Save **BeforeCredits.user.js** into that exact folder using Files. Keep the full filename, including the final `.user.js`. A second `.txt` extension will prevent recognition. [Download the Safari userscript](https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits.user.js)
3. In **Settings → Apps → Safari → Extensions → Userscripts**, turn the extension on. Earlier iOS versions use **Settings → Safari → Extensions**. Allow access on the sites you want guarded. Choose **All Websites → Allow** for coverage across sites.
4. Open a regular webpage in Safari. Open Safari’s page menu, choose **Userscripts** and let its panel finish loading so it detects the new file. Confirm **BeforeCredits** is enabled, then reload. On an ordinary site tap **Shield off → Protect this site** to test coverage. On a supported social feed, look for **Shield on**. If you use Safari profiles or private browsing, grant extension access and confirm the control there too. [Userscripts installation and usage](https://github.com/quoid/userscripts#usage)

## Using the shield

- Tap the shield to open settings. **Protect this site** changes the exact hostname shown. **Protect all sites** enables protection on other permitted sites. Your site choice takes priority until you tap **Use site default**. The default follows the social site list and the current **Protect all sites** setting. Scroll within the panel on shorter screens. **Close controls** or Escape returns you to the page.
- **Avengers: Doomsday** starts on. Enable **General movie / TV spoilers** to cover phrases such as “ending explained” even on posts without your movie title. The script preserves preset choices you saved before upgrading.
- Under **Your titles**, enter one movie, show or match per line, then tap **Save titles**. You can save 40 different titles of up to 120 characters each. The script checks each title, its joined hashtag spelling and common ending or spoiler tags. Remove a line and save to drop a title. **Test a caption** checks text against your active packs and saved titles. Closing the panel clears the test text.
- Settings stay in the script manager’s local storage. If a setting fails to load, BeforeCredits keeps changes to it on this page to avoid replacing the previous value. If a save fails, the panel warns you. Check the script manager and retry before leaving the page. Reload other open tabs after changing settings.
- The controls use a closed shadow root to keep the saved list and test field out of ordinary page queries. A website can still observe keystrokes or infer matches from the posts that get covered. Only enter titles or captions on sites you trust.
- **Cover all media** is a separate option for clips and pictures that have no identifying text. It covers media across protected sites, including ordinary media, and quiets top-level HTML audio and video. **Protect all sites** only changes where the filter runs. You can use it with selective filtering.
- Tap **Preview 15s muted** on the specific covered reel you want to watch. A pill counts down and **Cover now** closes the shutter immediately. It also closes when time runs out, the clip leaves view, or the feed replaces it. **Preview nearest covered clip** in the control panel selects a covered video near the center of the screen. A player with an unsupported format or a site-specific playback restriction can stay covered.
- **Reveal page** uncovers the current main document for 15 seconds and permits normal playback. Tap **Re-arm shield** to finish early. Hiding the tab, loading a new page or changing its URL restores the guard. A feed can change at the same URL during reveal. Re-arm before scrolling if you want the next post guarded.
- **Sound FX** enables a locally synthesized two-tone boop and shutter thud. It starts off and does not unmute page media. The bouncer follows your system’s reduced-motion setting.
- To remove the script, delete **BeforeCredits** in Violentmonkey, or remove its file from the Safari scripts directory and reopen the Userscripts panel. Reload any open pages.

## Coverage

Selective filtering uses available page text and labels to identify the topic. It can miss an uncaptioned reel, an indirect reference, or a newly invented phrase. BeforeCredits cannot inspect an image or transcribe a recording. The userscript runs in the top-level document. It pauses and mutes the HTML media it covers on a best-effort basis. Mobile script managers provide no tab-wide mute control. An embedded frame, Web Audio, speech synthesis, an external player or another app can still produce sound. Use device media volume for silence.

The script works inside supported web documents. Browser home pages, address-bar suggestions, notifications, browser chrome, image or PDF viewers, password prompts, in-app browsers and native social apps can fall outside its reach. Script-manager startup, site permissions and browser restrictions can delay or prevent injection. On sites added manually or via strict mode, the manager must read local preferences before applying the shield, so the first paint can be visible. Look for the shield on each site you plan to use. The script sends no page data, stores no browsing history and needs no account or cloud sync.

## Build

From this folder, run `python build.py --output <destination>`. The build includes the site policy, matcher, bouncer artwork, guard, styles, synthesized sound code and MIT license. The ZIP contains the exact standalone userscript. There are no remote script or asset dependencies.

## Verification

Violentmonkey 2.50.0 imported version 1.2.0 in a fresh headless Firefox 144.0.2 profile on Windows. On a protected fixture, ordinary photos stayed visible and ordinary audio stayed unmuted. The all-media toggle covered them, and switching it off restored them. The manager also persisted site and strict-mode choices across two hostnames and passed custom-title, trusted inline preview, full-page reveal and re-arm checks.

In mobile-sized Chromium, an already-playing ordinary video and audio track continued unmuted after the shield turned on. Mobile-sized WebKit passed the interaction checks and recorded zero pause or mute attempts on ordinary players. The Windows WebKit fixture decoder could not play the test recording, so playback continuity there still needs a device check.

Run `node tests/mobile.cjs` from the source root with Playwright Core and Chromium installed. Set `BC_BROWSER=webkit` for WebKit or `BC_USERSCRIPT` to test a specific packaged file. The mobile-sized regression supplies an in-memory script-manager adapter, serves synthetic pages inside the test, and fails if the page tries to load another resource. It exercises delayed and failed saves, unread settings, title limits, caption checks, restored site defaults, keyboard focus and 44-pixel touch targets in portrait and landscape. Physical Firefox Android installation and the Safari Userscripts host still need an on-device check.
