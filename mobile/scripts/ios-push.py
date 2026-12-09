#!/usr/bin/env python3
"""Sets up notifications in the iOS project (run after `cap add ios`; codemagic.yaml does it).
1. adds the Push Notifications entitlement (aps-environment = production, used by TestFlight and the App Store)
2. points the App target at that entitlements file
3. hands Apple's device token to Capacitor in AppDelegate.swift (the push plugin needs this)
Safe to run more than once."""
import os, re, sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ios", "App")
if not os.path.isdir(root):
    sys.exit("No ios/ folder yet. Run: npx cap add ios")

ent = os.path.join(root, "App", "App.entitlements")
with open(ent, "w") as f:
    f.write("""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>aps-environment</key>
\t<string>production</string>
</dict>
</plist>
""")
print("✓ App.entitlements written")

pbx = os.path.join(root, "App.xcodeproj", "project.pbxproj")
s = open(pbx).read()
if "CODE_SIGN_ENTITLEMENTS" not in s:
    # the App target's Debug and Release settings are the ones that name its Info.plist
    s, n = re.subn(r"(\n(\s*)INFOPLIST_FILE = App/Info\.plist;)", r"\n\2CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\1", s)
    if n == 0: sys.exit("Couldn't find the App target settings in project.pbxproj")
    open(pbx, "w").write(s)
    print(f"✓ entitlements linked in {n} build settings")

ad = os.path.join(root, "App", "AppDelegate.swift")
code = open(ad).read()
if "capacitorDidRegisterForRemoteNotifications" not in code:
    hook = """
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }
"""
    i = code.rstrip().rfind("}")   # the end of the AppDelegate class
    code = code[:i] + hook + code[i:]
    open(ad, "w").write(code)
    print("✓ AppDelegate.swift passes the device token to Capacitor")
