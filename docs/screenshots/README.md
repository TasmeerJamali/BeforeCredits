# Screenshots and app guides

**Jump to an app:** [Instagram](#instagram-reels) · [Reddit](#reddit) · [X / Twitter](#x-twitter) · [YouTube and Shorts](#youtube-search-and-shorts) · [WhatsApp Web](#whatsapp-web) · [TikTok, Facebook and Threads](#tiktok-facebook-and-threads) · [Phone controls](#phone-browser-controls) · [Android app cover](#android-app-cover)

Select a picture to open it full-size. The browser filters individual posts and videos. The standalone Android app covers an entire selected app. For installation instructions, see the [main setup guide](../../README.md#filter-posts-in-a-browser).

## Instagram Reels

Open Instagram Web and go to **Reels**. Leave **Cover all media** off. A football Reel can play with Instagram’s usual sound setting. When a Reel’s caption, hashtags or readable labels mention an enabled title, BeforeCredits pauses and mutes the video and puts a shutter over it. A fan edit or trailer can match even if its caption never says “spoiler.”

<a href="instagram-reel.jpg"><img src="instagram-reel.jpg" width="600" alt="A shutter covers the player on a real Doomsday Instagram Reel. Its button offers a 15-second muted preview."></a>

Choose **Preview 15s muted** to reveal just that clip. Scroll to the next Reel to end the preview early. In the signed-in test, two unrelated Reels played without a preview click, while the Doomsday fan edit stayed covered. For a trip to the cinema where even an unlabeled clip is too risky, turn on **Cover all media**. That setting also covers unrelated clips.

<a href="instagram-controls.jpg"><img src="instagram-controls.jpg" width="260" alt="The desktop BeforeCredits popup on Instagram Web with Cover all media enabled."></a>

*The second picture shows the desktop popup during the all-media test. That switch starts off on a fresh install.*

[Open the Reel screenshot](instagram-reel.jpg) · [Open the Instagram toolbar screenshot](instagram-controls.jpg)

## Reddit

Open a community such as **r/marvelstudios** in your browser. A post title or visible card label can trigger the bouncer before you open the thread. In the community feed below, several highlights matched. An unrelated neighboring post remained readable, and the page could still scroll.

<a href="reddit-community.jpg"><img src="reddit-community.jpg" width="500" alt="Individual covers on public r/marvelstudios community highlights and a feed post."></a>

Reddit search has a different layout from the community feed. Version 1.2.1 narrows a search match to its own result row so the search field stays usable. The picture is from the live community feed. The search fix passed a regression test; Reddit’s access challenge limited the subsequent public retest.

[Open the Reddit community screenshot](reddit-community.jpg)

## X (Twitter)

Use the timeline or search on **x.com**. A matching post gets its own cover. The query remains visible in the search box, as it does above the shutter in the picture. Nearby posts continue to use X’s normal controls. In the live test, an ordinary football video kept playing and scrolling away from a covered video’s preview stopped it.

<a href="x-search.jpg"><img src="x-search.jpg" width="460" alt="A real X search for Avengers Doomsday with the search field visible and a single matching post covered."></a>

You can still type a title when composing a post. The composer was tested with an unsent draft. The shield does not prevent you from publishing a spoiler yourself.

[Open the X search screenshot](x-search.jpg)

## YouTube search and Shorts

Search for your movie on YouTube. You can type the full title in the search box. Shutters cover matching result cards, including their thumbnails, so the thumbnail cannot give the scene away while the title is hidden. The screenshot shows a search for **Avengers Doomsday**, where the results and the trailer panel on the right both matched.

<a href="youtube-search.jpg"><img src="youtube-search.jpg" width="760" alt="Live YouTube search results with one bouncer per matching row and a separate shutter on the trailer panel."></a>

On a **watch page**, the current video’s title can trigger a cover. On **Shorts**, each clip is checked separately. Swipe or scroll away during a muted preview and the shutter closes. The next Short can play normally if it has no match and **Cover all media** is off.

<a href="youtube-shorts.jpg"><img src="youtube-shorts.jpg" width="240" alt="A vertical YouTube Short behind the red cinema shutter with its muted-preview button."></a>

*Real YouTube Short, captured during the all-media test. The same Doomsday Short was also checked with selective filtering.*

[Open the search results screenshot](youtube-search.jpg) · [Open the Shorts screenshot](youtube-shorts.jpg)

## WhatsApp Web

With a linked WhatsApp Web session, read the conversation normally. BeforeCredits checks the messages rendered in the page. An ordinary “meet me at the cinema” message can stay readable beside a message that mentions your protected movie. Typing the movie title in chat search or the message box should leave your input visible and editable.

<a href="whatsapp-practice.jpg"><img src="whatsapp-practice.jpg" width="575" alt="Fictional group chat with an ordinary incoming message, an outgoing reply, and a covered incoming movie message."></a>

*This is the offline practice chat. The real WhatsApp Web check used search and an unsent self-chat draft. No private conversation is pictured.* To try the example, open the [practice feed][practice], choose **Group chat**, and press **Send incoming spoiler**.

This filter reads text already displayed by WhatsApp Web. Phone notifications, lock-screen previews and messages in the native WhatsApp app are separate surfaces. For a whole-app cover on Android, use the APK and select WhatsApp in **Choose apps**.

[Open the fictional group chat screenshot](whatsapp-practice.jpg)

## TikTok, Facebook and Threads

These three websites are in the default site list. They have not had the same live test coverage as Instagram and YouTube. The examples below explain what the filter can use; there are no live screenshots for these three in this release.

**TikTok.** Open `tiktok.com` in the protected browser and scroll the video feed. A caption or hashtag such as `#AvengersDoomsday` can identify a clip. The same words spoken by the creator or burned into the footage supply no text for the matcher. If you want every clip kept behind a shutter for the evening, use **Cover all media**.

**Facebook.** Open the feed on `facebook.com`. A post that names your movie in its text or media labels can be covered, while a neighboring family update can stay readable. A shared video with only “watch until the end” in its caption may give the filter nothing to match. Use the page-reveal control only when you are ready to see nearby posts as well.

**Threads.** On `threads.com` or `threads.net`, a written post that names your film or show can trigger a cover. An indirect reply such as “I can’t believe that ending” can pass through. If people use an unfamiliar nickname for your movie, add it to your local titles and return to the conversation.

Open the BeforeCredits control on the site to check whether protection is on. **Protect this site** controls which website is filtered. **Cover all media** controls what gets covered there. Installing a browser add-on does not change what happens in the native TikTok, Facebook or Threads apps.

## Phone browser controls

On a phone browser, tap the small **Shield on** control at the lower right of a supported page. Turn a pack on or off, enter one custom title per line, and tap **Save titles**. To check a change without revealing any posts, reopen the control and check which switches are on.

<a href="phone-controls.jpg"><img src="phone-controls.jpg" width="290" alt="The real phone userscript panel with the current site enabled, Avengers selected and Cover all media off."></a>

*Phone-sized browser test of the shipped userscript on a fictional page. This is the panel inside a webpage, after the script manager has been installed.*

- **Titles.** Avengers: Doomsday is enabled on a fresh install. Its pack includes English, Urdu and Hindi terms and handles zero-width characters. Add another movie, show or match to your titles. Turn on **General Movie/TV Spoilers** if you also want phrases such as “ending explained” to count.
- **Sites.** Matching starts on X/Twitter, Instagram, WhatsApp Web, YouTube, Reddit, TikTok, Facebook and Threads. **Protect this site** changes the current host. **Protect all sites** extends matching to other permitted sites. Your saved choice for a specific host takes priority.
- **Media.** **Cover all media** is a separate switch and starts off. Turn it on to cover ordinary images and clips too. The desktop extension also mutes protected tabs in this mode. On mobile, use the device volume controls for silence across audio sources.
- **Previews.** **Preview 15s muted** opens one covered video for up to 15 seconds. Scrolling it out of view, replacing the clip, or pressing **Cover now** closes it early. Anything shown during those seconds is visible. The page reveal opens the whole page.

[Open the phone controls screenshot](phone-controls.jpg) · [Install on Firefox for Android or Safari for iPhone](../../mobile-web/README.md)

## Android app cover

1. Install the [signed Android 1.1 APK][android] on Android 8 or later. In BeforeCredits, open Accessibility settings and enable **BeforeCredits app cover**. Return to the dashboard and wait for **Your shield is on**.
2. Tap **Choose apps**, check the apps you want covered, then tap **Done**. The test below uses Clock so you can see exactly what happens without opening a real feed.
3. For the earliest cover, use **Open Clock** (or your chosen app’s name) under **Open with cover in place**. **Back to safety** takes you home. **Reveal anyway** lets you enter that app for the current visit. Leaving it or locking the phone re-arms the cover.

<a href="android-dashboard.png"><img src="android-dashboard.png" width="200" alt="Android dashboard showing the shield is on, Choose apps, and Open Clock."></a>
<a href="android-app-picker.png"><img src="android-app-picker.png" width="200" alt="Android app picker with Clock selected and a Done button."></a>
<a href="android-cover.png"><img src="android-cover.png" width="200" alt="The cover over Clock with Back to safety and Reveal anyway."></a>

*The screenshots show the dashboard, app picker, and cover in order. All three are from the signed APK running on an emulator.* **Mute media on this output** changes the device’s media volume until you raise it. Opening a protected app directly from a notification or the launcher can expose a frame first. [Android setup details](../../android/README.md)

[Open the Android dashboard](android-dashboard.png) · [Open the app picker](android-app-picker.png) · [Open the cover](android-cover.png)

## About the captures

The Instagram Reel, Reddit community and X search crops are from version 1.2.0 on signed-in desktop sessions. The YouTube search image shows the repaired 1.2.1 result rows and trailer panel. The Shorts player and Instagram toolbar were captured during live all-media tests. The WhatsApp illustration uses the offline practice feed; no real chat is pictured. The phone controls are the 1.2.1 userscript in mobile-sized Chromium. The Android dashboard and picker are from the signed 1.1 APK on an Android 9 emulator, and the whole-app cover is from Android 16.

[Read the verification results](../../VERIFICATION.md) for the difference between live website checks, local regressions, and device tests. The original BeforeCredits mascot and overlay are available under the [MIT license](../../LICENSE). Third-party interfaces and trademarks belong to their respective owners.

[practice]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Practice.html
[android]: https://github.com/TasmeerJamali/BeforeCredits/releases/download/v1.2.1/BeforeCredits-Android.apk
