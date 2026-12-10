#!/usr/bin/env python3
"""Tells the website which App Store country the iPhone app came from (run after `cap add ios`; codemagic.yaml does it).
Apple lets apps on the United States App Store show prices and link to website checkout (guideline 3.1.1(a)).
In every other country the app shows no prices, so the site asks this plugin before showing Pricing.
1. adds a small "Storefront" plugin to AppDelegate.swift: Storefront.get() -> {countryCode: "USA"}
2. adds AppViewController, which registers that plugin with Capacitor
3. points Main.storyboard at AppViewController
Safe to run more than once."""
import os, re, sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ios", "App", "App")
if not os.path.isdir(root):
    sys.exit("No ios/ folder yet. Run: npx cap add ios")

ad = os.path.join(root, "AppDelegate.swift")
code = open(ad).read()
if "StorefrontPlugin" not in code:
    if "import StoreKit" not in code:
        code, n = re.subn(r"^import UIKit$", "import UIKit\nimport StoreKit", code, count=1, flags=re.M)
        if n == 0: sys.exit("Couldn't find 'import UIKit' in AppDelegate.swift")
    code = code.rstrip() + """

// The App Store country this copy of the app came from (for example "USA").
// The website only shows prices and checkout links in the app when this is "USA".
@objc(StorefrontPlugin)
public class StorefrontPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StorefrontPlugin"
    public let jsName = "Storefront"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise)
    ]

    @objc func get(_ call: CAPPluginCall) {
        Task {
            let code = await Storefront.current?.countryCode ?? ""
            call.resolve(["countryCode": code])
        }
    }
}

// Capacitor's screen, plus the Storefront plugin above.
class AppViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(StorefrontPlugin())
    }
}
"""
    open(ad, "w").write(code)
    print("✓ AppDelegate.swift has the Storefront plugin")

sb = os.path.join(root, "Base.lproj", "Main.storyboard")
s = open(sb).read()
if 'customClass="AppViewController"' not in s:
    s, n = re.subn(r'customClass="CAPBridgeViewController" customModule="Capacitor"',
                   'customClass="AppViewController" customModule="App" customModuleProvider="target"', s)
    if n != 1: sys.exit("Couldn't find Capacitor's view controller in Main.storyboard")
    open(sb, "w").write(s)
    print("✓ Main.storyboard uses AppViewController")
