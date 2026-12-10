# NextPass for iPhone and Android

The apps are a native shell (Capacitor 8) around nextpasssoccer.com. Website updates show up in
the apps straight away; you only send a new app version when this folder changes.

Inside the apps, the site switches to app mode (it sees `NextPassApp` in the browser name).
People buy on nextpasssoccer.com, and what they paid for works in the app.

- **iPhone, US App Store:** Pricing, plans and billing show as on the website. Apple allows
  links to website checkout on the US App Store (guideline 3.1.1(a)). Checkout and the billing
  portal open in Safari; the app picks up the new plan when you switch back to it.
- **iPhone in other countries, and Android:** no prices, plans, checkout or billing links,
  because those stores don't allow pointing to payment outside their own systems.

The app tells the site its App Store country through a small `Storefront` plugin that
`scripts/ios-storefront.py` adds (Codemagic runs it). Without it, the app shows no prices.

| | |
|---|---|
| App ID (bundle ID / package name) | `com.nextpasssoccer.app` |
| App name | NextPass |
| Icon and splash | `assets/` (made from `brand/mark.svg`) |
| Offline screen | `www/offline.html` |

## Android (on your Windows PC)

1. Install Node.js 22 or newer and Android Studio.
2. Save `google-services.json` from Firebase in this folder (see Notifications below).
3. In this folder: `npm install`, then `npm run add:android` (creates `android/`, icons, splash and notifications).
4. `npm run open:android` opens Android Studio. Use **Build → Generate Signed App Bundle**,
   create an upload key (keep the file and passwords safe; you need them for every update),
   and build the **release** `.aab`.
5. Upload the `.aab` in Google Play Console.

For later versions: raise `versionCode` and `versionName` in `android/app/build.gradle`, then build again.

## iPhone (no Mac needed)

`codemagic.yaml` in the repo root builds the iPhone app on a cloud Mac and sends it to TestFlight.
In Codemagic: add this GitHub repo, add your App Store Connect API key under
Team settings → Integrations named **NextPass App Store Connect**, put your app's Apple ID number
in `APP_STORE_APPLE_ID`, then start **NextPass iOS**.

With a Mac instead: `npm install`, `npm run add:ios`, `npm run open:ios`, then Product → Archive in Xcode.
Add the camera, photo library and microphone descriptions from `codemagic.yaml` to `ios/App/App/Info.plist`.
(`npm run add:ios` already runs `scripts/ios-push.py` and `scripts/ios-storefront.py`.)

## Notifications

The apps get phone notifications for new team chat and private messages, meeting requests and
changes, coach and scout messages, new reviews, applications and answers, recruiting messages and
join requests. People turn them on from the banner after signing in, or in Settings. Signing out
takes the phone off the account.

How it works: the website registers the phone (`register_push`), the database queues each event
(migration 046), and the Supabase function `send-push` sends it through Apple (iPhone) or Google (Android).
The function skips a phone type until its keys are saved, so nothing breaks before setup.

**iPhone**
1. Apple Developer → Certificates, Identifiers & Profiles → Identifiers → `com.nextpasssoccer.app`
   → turn on **Push Notifications** → Save. Do this before the first Codemagic build.
2. Keys → **+** → name it "NextPass push", tick **Apple Push Notifications service (APNs)**,
   continue, register, then **download the .p8 file** (Apple only lets you download it once).
   Note the **Key ID** and your **Team ID** (top right of the developer site).
3. Supabase → Edge Functions → Secrets: add `APNS_KEY` (paste the whole .p8 file),
   `APNS_KEY_ID` and `APNS_TEAM_ID`.
`codemagic.yaml` runs `scripts/ios-push.py`, which adds the push entitlement and the token hook.

**Android**
1. console.firebase.google.com → Add project "NextPass" (Google Analytics not needed).
2. Add an Android app with package name `com.nextpasssoccer.app`, download `google-services.json`
   and save it in this folder. Then `npm run push:android` (or it runs as part of `add:android`).
3. Firebase → Project settings → Service accounts → **Generate new private key** → download the JSON.
4. Supabase → Edge Functions → Secrets: add `FCM_SERVICE_ACCOUNT` and paste the whole JSON file.

Check the setup: open `https://acooqawdftsqbdrxgepc.supabase.co/functions/v1/send-push?check`
(it shows `true` for each phone type that's ready, never the keys).
