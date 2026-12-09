# NextPass for iPhone and Android

The apps are a native shell (Capacitor 8) around nextpasssoccer.com. Website updates show up in
the apps straight away; you only send a new app version when this folder changes.

Inside the apps, the site switches to app mode (it sees `NextPassApp` in the browser name):
no prices, plans, checkout or billing links, because the stores don't allow paying outside their
own systems. People buy on nextpasssoccer.com, and what they paid for works in the app.

| | |
|---|---|
| App ID (bundle ID / package name) | `com.nextpasssoccer.app` |
| App name | NextPass |
| Icon and splash | `assets/` (made from `brand/mark.svg`) |
| Offline screen | `www/offline.html` |

## Android (on your Windows PC)

1. Install Node.js 22 or newer and Android Studio.
2. In this folder: `npm install`, then `npm run add:android` (creates `android/`, icons and splash).
3. `npm run open:android` opens Android Studio. Use **Build → Generate Signed App Bundle**,
   create an upload key (keep the file and passwords safe; you need them for every update),
   and build the **release** `.aab`.
4. Upload the `.aab` in Google Play Console.

For later versions: raise `versionCode` and `versionName` in `android/app/build.gradle`, then build again.

## iPhone (no Mac needed)

`codemagic.yaml` in the repo root builds the iPhone app on a cloud Mac and sends it to TestFlight.
In Codemagic: add this GitHub repo, add your App Store Connect API key under
Team settings → Integrations named **NextPass App Store Connect**, put your app's Apple ID number
in `APP_STORE_APPLE_ID`, then start **NextPass iOS**.

With a Mac instead: `npm install`, `npm run add:ios`, `npm run open:ios`, then Product → Archive in Xcode.
Add the camera, photo library and microphone descriptions from `codemagic.yaml` to `ios/App/App/Info.plist`.
