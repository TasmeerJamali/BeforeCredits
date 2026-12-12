# BeforeCredits release verification

## Version 1.3 local checks

On December 13, 2026, the packaged guard handled 100 caption changes in a median of 2.0 ms across five alternating Chromium runs. The same test took 72.9 ms on version 1.2.1. This measures mutation delivery and protection updates for one recycled card in a 500-card fixture with 50 players. It excludes painting, network time and video decoding. Set `BC_BASELINE_DIR` to a previous unpacked browser directory to repeat the comparison. The regression checks use card behavior and unrelated attribute writes, so a slower machine can still run them.

The scroll test keeps all 100 matching posts covered while retaining at most 12 offscreen drawings. Overlay fixtures exercise nested and late-created open shadow players, media source swaps and stale playback promises. An open component that attaches its player after the delayed check may need a subsequent rescan. Closed site components cannot be inspected.

In disposable Chromium profiles, muted previews played on public Instagram Reels and YouTube Shorts. The covers returned 15.07 and 15.13 seconds after the clicks. A second preview on each closed on scroll. On the YouTube Doomsday search, 20 of 20 result rows matched, and the sampled thumbnails and links were hidden. Search had no eligible preview. The ordinary HTML5 video site started with protection off and its settings were restored after an opt-in test. Reddit presented a human check, WhatsApp an unsupported-browser screen, and X returned HTTP 403. The public checks used no signed-in data.

The desktop popup and phone script can test a caption and reset one site's override. Phone tests use an unmodified closed control panel for the privacy check. The separate interaction fixtures expose its controls to the test driver. A desktop Firefox profile imported the actual ZIP through Violentmonkey, enabled protection on a local fixture and retained the choice on navigation. Windows WebKit could not decode the unprotected test clip, so its neutral-media check measured pause and mute calls.

The Android 9 emulator exercised a QA-signed 1.1 to 1.2 upgrade, selection and consent retention, filtering, re-entry, lock and rapid switches. The distribution APK was signed separately and its certificate matched the old release. Windows Server 2025 CI ran 21 logic checks and 27 native checks, including the three virtual audio assertions. Physical phones, iOS compilation, physical speaker output and native first-frame timing remain unverified.

## Browser 1.2.1 live smoke test

Real Chrome sessions on December 11, 2026 (Asia/Karachi) exposed failures in 1.2.0 that the local practice feed could not reproduce. On YouTube, individual search-result headings and descriptions received separate covers, and a matching Short and watch-page player kept playing. On Reddit search, the document body could become inert when metadata echoed the query.

The patch scopes classification to real result rows, individual video cards, the current Short and the identity-checked primary watch player. It keeps page shells, search chrome, other result cards, queued videos and stale navigation metadata outside that classification. Overlay input follows native scrolling and stacking, with compact artwork and clipping tests for transformed, virtualized, and slotted layouts. Open-shadow media is handled without blanking the site's entire component or controls.

The release's live smoke report distinguishes signed-in browsing through the ChatGPT Chrome extension, public pages tested with the actual BeforeCredits toolbar popup in disposable Chromium, and regression fixtures. It includes cropped live screenshots and the limits of each test. Run the optional network suite with `node tests/live-feeds.cjs`; availability and results can vary with login state, public feeds, and site access controls. No credential is needed for the disposable profile. Physical devices are outside this web smoke test.

## Browser 1.2.0 coverage contract

On an enabled site, the default checks local captions, hashtags, nearby text and readable media labels against enabled terms. Ordinary reels should remain visible with normal playback and sound. New installs enable Avengers: Doomsday and leave the general spoiler preset off. Saved preset choices carry over. **Protect all sites** controls where matching runs. **Cover all media** separately opts into shielding media without a text match. A neutrally labeled clip can reveal a spoiler in its final frame. The browser does not analyze video frames or speech.

## Browser 1.2.0 checks

- **Signed-in desktop Chrome.** Reloaded the same unpacked extension and confirmed Chrome displayed 1.2.0. On Instagram's Reels page, the first unrelated Reel was visible and playing at 6.8 seconds with no shutter. A browser mouse-wheel gesture advanced to the next Reel, which also played visibly without a preview click and reached 7.0 seconds. Instagram had those players muted. The extension left them unlocked. Physical speaker output was not measured.
- **Doomsday positive control.** With **Cover all media** off, opened an actual Instagram Doomsday fan clip on its post and canonical Reel pages. The DOM supplied matching caption/metadata. On both URLs the video was paused, muted, transparent and behind a visible shutter at about 0.02 seconds. No film frames were inspected or classified.
- **Regression tests.** A real Chromium test with adjacent virtualized feed items checked that unrelated video advanced without a forced mute, matching video stayed covered, a late caption triggered protection, and reusing the same item with an unrelated caption restored playback. An unrelated image and audio element stayed untouched. Standalone post metadata applied only to the main player and expired on navigation. The opt-in blanket mode retained its previous behavior.
- **Desktop settings and audio.** Eleven policy/matcher checks and the popup flow passed, including a neutral reel producing decoded audio with a matching player paused. Switching off blanket coverage or restarting the extension worker released an old extension-owned tab mute. User and other-extension mutes remained untouched in ownership tests. The offline demo uses a labeled Doomsday fan edit.
- **Phone browser scripts.** Mobile-sized Chromium verified already-playing neutral video and unmuted PCM audio continued. The shipped ZIP passed a real Violentmonkey import in Firefox. Windows WebKit verified that the guard issued no pause or mute commands to ordinary players and that site, title and media settings worked. Its test environment could not decode the local playback fixture even without the guard. Physical mobile browsers remain unverified.

## Historical browser 1.1.0 results

These December 10, 2026 checks used the earlier blanket-media default. They document that release and the behavior now offered as an opt-in. They do not verify the selective 1.2.0 default or the implementation of its new switch. Automated fixtures used disposable profiles. The signed-in Instagram checks used an approved personal Chrome profile, and the observations below contain no personal feed content.

| Area | Verified evidence |
| --- | --- |
| Site policy, words and custom packs | Nine matcher and policy tests. English, Urdu, Hindi, zero-width obfuscation, exact-host overrides, strict mode, first-install social curtains, separate presets, title/hashtag variants and midnight date handling passed. |
| Packaged desktop behavior | Chromium rendered a loopback feed, processed new and recycled messages, protected an iframe, restored site and tab settings, played a deliberate silent preview, and re-covered a replaced video source. A synthetic 35-message run measured 0.70 ms at the 95th percentile from DOM insertion to the protection marker under parallel QA load. This timing covers text marking in that fixture; it excludes display latency, OS app switching and arbitrary real-world feeds. |
| First paint and popup | Two independent fresh-profile popup runs passed after the cold-start fix. The default social feed was covered on its first animation frame. A regular site and an explicitly excluded social host stayed untouched. A manual opt-in and strict mode survived reload. The popup saved packs, handled concurrent tab counts, rolled over at local midnight and synthesized sound while the protected tab remained muted. |
| Bouncer and playback | Headless Chromium, Firefox and WebKit exercised the actual SVG / shutter cards, trusted and keyboard preview, a changing countdown, the full 15-second timeout, leaving view, recycled content, reduced motion and restoration. The test recorded zero remote requests. |
| Practice feed and recording | The actual offline file displayed the bouncer on the timeline and an incoming group message. A muted preview showed the original train film and closed before its 17-second test reveal. Narrow viewport and reduced-motion checks passed. The release MP4 is a screen recording of the practice controls and real timer, without an audio track. |
| Signed-in Instagram Reels, 1.1.0 blanket coverage | The installed 1.1.0 extension covered the first visible Reel at 0:00 with the player paused and muted. Its preview played muted. Using Instagram’s next-Reel control stopped and covered the outgoing player about four seconds into that preview. The next Reel was paused and muted at 0:00. On a 19-second Reel the 15-second countdown ended with the shutter closed, the player paused and muted, and video opacity zero. A separate clip from the Avengers: Doomsday hashtag results had matching text masked and its player covered, paused and muted at 0:00 without previewing it. The guard was also active on the original Instagram tab after reload. |
| Mouse-wheel scrolling on signed-in Instagram, 1.1.0 blanket coverage | Browser wheel input was sent over the center of the video on the Reels page. Scrolling during a muted preview re-covered and paused the outgoing player at about 1.9 seconds. The newly centered Reel was hidden, paused and muted at 0:00. A light wheel movement stayed on the current Reel. A larger downward gesture advanced to another covered Reel. At the final settled observation, all 11 loaded video elements were hidden, paused and muted. These observations describe desktop wheel input. |
| Public web spot checks | Logged-out public Instagram and WhatsApp Web returned HTTP 200 with the guard and tab mute active. X would not load in unattended public browsing. The exact X hostname was separately exercised with an intercepted, local fixture. Signed-in X, signed-in WhatsApp Web and desktop Edge remain unverified. |
| Phone browsers | The shipped userscript passed mobile-sized Chromium and WebKit tests for opt-in, presets, custom titles, strict settings, optional FX, inline preview and navigation re-arm. A fresh Firefox 144.0.2 imported the actual ZIP through Violentmonkey 2.50.0 and exercised its controls. Physical Safari Userscripts and Firefox Android installations remain unverified. |

## Native release evidence

The browser policy change is scoped to web filtering. The Android APK is version 1.1. The Windows and iOS companions retain the versions checked below.

| Area | Verified evidence |
| --- | --- |
| Android native | The signed 1.1 APK (version code 2) upgraded 1.0 on Android 9 and 16 emulators and preserved app selections and service consent. Tests covered the real Accessibility overlay, moving finger artwork, a still cover with animations disabled, muted launch, both new buttons, reveal/re-arm, leaving an unselected app alone, and lock/re-entry. The packaged manifest declares only MODIFY_AUDIO_SETTINGS, with no INTERNET permission. The packaged service disables window-content retrieval and screenshots. V2 and V3 signing checks passed using the previous release certificate. A physical device remains untested. |
| Windows native | Windows Server 2025 hosted CI passed all 38 checks with zero skips: 16 state/settings checks and 22 native checks. The latter include real window minimize/restore and three production Core Audio assertions using a signed virtual endpoint. Physical speaker output and first-sample latency were not measured. The Windows release remains unsigned and Smart App Control rejected it on the development PC. |
| iOS native | The Xcode project, 24 project objects, scheme, entitlement, icon and privacy manifest passed structural checks; both Swift files parsed. Compilation, provisioning and native iPhone behavior require a Mac and device. The deliverable is source only. |

## Distribution checks

`tests/verify-release.py` compares ZIP members with source and unpacked files, checks local guide links, compares the userscript forms byte for byte, verifies the embedded WebM, requires the MIT license and `connect-src 'none'`, and audits runtime scripts for outbound network calls. The script also rejects private signing material in the source archive.

## Reproduce

From the source root, run:

```sh
node --test tests/matcher.test.cjs tests/policy.test.cjs
node tests/browser.cjs
node tests/selective.cjs
node tests/feed-updates.cjs
node tests/site-owners.cjs
node tests/overlay-layout.cjs
node tests/popup.cjs
node tests/bouncer.cjs
node tests/mobile.cjs
node tests/practice.cjs
python tests/verify-release.py <release-folder>
```

The JavaScript integration tests need Playwright Core and a Chromium build that supports loading unpacked extensions. Use `BC_PLAYWRIGHT` for a module path and `BC_CHROMIUM` for a browser executable. For the bouncer suite, set `BC_BROWSER` to `webkit` or `firefox` with the matching Playwright engine installed. The mobile suite accepts `BC_BROWSER=webkit` and `BC_USERSCRIPT` to select the exact release file. `BC_PRACTICE_HTML` selects the standalone practice file. With FFmpeg available, set `BC_DEMO_VIDEO` to an MP4 output path when running the practice test to record the 30-second demonstration.

For native coverage, see the Android emulator command in [Android](android/README.md), and the hosted Windows workflow and virtual-audio dispatch steps in [Windows](windows/README.md). The optional virtual audio driver is test infrastructure on a disposable runner. It is not part of the product.
