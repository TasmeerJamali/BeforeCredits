# BeforeCredits for iPhone and iPad

This source project builds an iOS 16+ app that asks Screen Time to cover the native apps you pick. Choose the social apps whose feeds you want to avoid. iOS then presents its standard shielding screen when you open one. Safari’s webpage filtering is available separately in the mobile-web package.

## Build on a Mac

1. Open `BeforeCredits.xcodeproj` in Xcode with a current iOS SDK. Select the **BeforeCredits** target and open **Signing & Capabilities**.
2. Set a unique bundle identifier and choose your Apple Developer team. Keep **Automatically manage signing** enabled. Verify that **Family Controls** is available for your App ID and signing profile. The project includes the development entitlement. [Configure Family Controls](https://developer.apple.com/documentation/xcode/configuring-family-controls)
3. Choose a connected iPhone or iPad running iOS 16 or later. Enable Developer Mode if iOS asks, then run the BeforeCredits scheme. A physical device is needed to validate Screen Time authorization and shielding.
4. To distribute through TestFlight, the App Store or Ad Hoc, the account holder must request Apple’s Family Controls distribution entitlement for this app’s identifier. Apple approval and an appropriately signed build are required. [Request the distribution entitlement](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)

For an unsigned compiler and packaging check on a Mac, run this from the `ios` directory.

```sh
xcodebuild -project BeforeCredits.xcodeproj -scheme BeforeCredits \
  -configuration Debug -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
```

## Use the app

1. Tap **Allow Screen Time access** and authorize your own device. Tap **Choose apps**. Expand the categories and select individual apps. Apple supports shielding up to 50 at once. Leave BeforeCredits, Settings, and any apps you need for essential communication available. [Apple’s app shield limits](https://developer.apple.com/documentation/managedsettings/shieldsettings/applications-swift.property)
2. Tap **Save list**, then **Turn shield on**. Open one selected app to check that iOS shows its shield. An unselected app should still open normally.
3. Use **Edit app list** to prepare the next shield. The picker shows the app count. **Save list** requires 1 to 50 individual apps. **Cancel** discards your draft. The home screen indicates when the saved list differs from the apps currently guarded, even if both lists contain the same number of apps.
4. To release the current group, open BeforeCredits, tap **Reveal apps…**, and confirm **Reveal apps**. It stays off across app launches until you turn it on again. Other Screen Time controls can still restrict an app.
5. You can also revoke this app’s access in **Settings → Screen Time → Apps with Screen Time Access**. Revocation voids the opaque selections. Reauthorize and choose fresh apps before using the shield again. [Apple’s individual authorization walkthrough](https://developer.apple.com/videos/play/wwdc2022/110336/) · [Selection token lifecycle](https://developer.apple.com/documentation/familycontrols/familyactivityselection)

To delete the selection saved on this device, tap **Forget saved list…** and confirm. An active shield keeps its own copy of the current selection until you reveal the apps. To remove both, forget the saved list and reveal the apps.

## Privacy and coverage

Apple’s picker returns opaque tokens. The app saves the selection in a device-protected file in its own Application Support folder, excluded from backup. The named Managed Settings store holds the selection currently shielded. At startup the app reads that store. A fresh authorization check can require a new selection if the saved tokens’ validity is uncertain. The app makes no network requests, collects no usage history and requests only the basic Family Controls entitlement.

Screen Time covers access to an entire selected app. Notifications, widgets, search and Siri suggestions, screenshots, background audio, calls, external playback, and content in other apps or browsers can still expose spoilers. Before your first test, hide notification previews in Settings and reduce media volume if you need silence.

## Verification status

This is source only. The Windows build workspace had no Xcode, iOS SDK or Apple device. Project structure and file formats were checked locally. Compilation, signing, permission prompts, and actual iPhone or iPad enforcement still need validation on a Mac and device.

### Device checks still to run

| Action | Expected result |
| --- | --- |
| Open the picker with an empty list, then choose a whole category. | Save stays disabled and the picker explains what to change. |
| Guard app A. Edit the list to app B and cancel. Then repeat and save. | Cancel retains A. Saving B shows a different next list. Only A stays guarded until reveal. |
| Forget the list while A is guarded, then relaunch. | A remains guarded and Reveal is available. After reveal, choose a fresh list to arm again. |
| Revoke access in Settings while the editor is open, then return. | The draft closes. After reauthorization, the app requires a fresh selection. |
| Reveal and relaunch. Try the controls with VoiceOver and large text. | The shield stays off. Check that the status, app count and confirmation actions are readable and reachable. |
