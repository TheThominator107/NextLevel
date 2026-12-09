// Sets up notifications in the Android project (run after `cap add android`; npm run add:android does it).
// 1. copies google-services.json from this folder (download it from Firebase) into android/app/
// 2. adds the white NextPass notification icon and points Firebase at it
// 3. makes sure the app asks for notification permission on Android 13 and newer
import { existsSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const app = join(root, "android", "app");
if (!existsSync(app)) { console.error("No android/ folder yet. Run: npm run add:android"); process.exit(1); }

const gs = join(root, "google-services.json");
if (existsSync(gs)) { copyFileSync(gs, join(app, "google-services.json")); console.log("✓ google-services.json copied"); }
else console.warn("! google-services.json is missing. Download it from Firebase (Project settings → Your apps → Android app\n  com.nextpasssoccer.app) and save it in the mobile folder, then run: npm run push:android");

for (const dpi of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
  const dir = join(app, "src", "main", "res", "drawable-" + dpi);
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(root, "assets", "notification-icon", `ic_stat_nextpass-${dpi}.png`), join(dir, "ic_stat_nextpass.png"));
}
console.log("✓ notification icon added");

const mf = join(app, "src", "main", "AndroidManifest.xml");
let xml = readFileSync(mf, "utf8");
const meta = [
  ['com.google.firebase.messaging.default_notification_icon', 'android:resource="@drawable/ic_stat_nextpass"'],
  ['com.google.firebase.messaging.default_notification_channel_id', 'android:value="nextpass"'],
];
for (const [name, val] of meta)
  if (!xml.includes(name)) xml = xml.replace(/<\/application>/, `    <meta-data android:name="${name}" ${val} />\n    </application>`);
if (!xml.includes("android.permission.POST_NOTIFICATIONS"))
  xml = xml.replace(/<\/manifest>/, `    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>`);
writeFileSync(mf, xml);
console.log("✓ AndroidManifest.xml updated");
