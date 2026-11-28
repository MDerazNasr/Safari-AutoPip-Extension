# Building

Requires **Xcode 16+** (not just Command Line Tools) on macOS 13.5+.

## Run from Xcode

1. `open SafariAutoPip.xcodeproj`
2. Select the **SafariAutoPip** scheme.
3. In **Signing & Capabilities** for both targets, select your team
   (`Sign to Run Locally` is enough for local dev).
4. Build & Run (⌘R). The app opens a small window with instructions.
5. In Safari → Settings → Extensions, tick **SafariAutoPip** and, if prompted,
   allow access on all websites.

## Run the web-extension logic headlessly (no Xcode)

The content script and popup are plain JS and can be exercised in any browser
page for quick iteration before wrapping in the app:

```bash
# syntax-check
node --check "SafariAutoPip Extension/Resources/content.js"
node --check "SafariAutoPip Extension/Resources/popup.js"

# validate JSON/plist
python3 -m json.tool "SafariAutoPip Extension/Resources/manifest.json" > /dev/null
plutil -lint SafariAutoPip.xcodeproj/project.pbxproj
```

## Distribution

Safari no longer installs bare extensions. The extension must ship inside this
macOS app, either notarized or via the App Store. For a manual-install route
(like AutoPiP), build a notarized DMG; for local testing, "Sign to Run Locally"
plus manual Gatekeeper override is sufficient.

## CI

Two workflows (both need a macOS runner with Xcode 16, i.e. `macos-15`):

- `.github/workflows/ci.yml` — on push/PR: lint the JS/JSON/plists and do an
  unsigned `xcodebuild` build. No secrets needed; gates compile errors.
- `.github/workflows/release.yml` — on `v*` tag or manual dispatch: sign with a
  Developer ID cert, notarize + staple, build a DMG, attach to a GitHub Release.

### Release secrets

| Secret | Value |
|---|---|
| `CERTIFICATE_P12_BASE64` | Base64 of the `.p12` containing the "Developer ID Application" cert + key |
| `P12_PASSWORD` | Password for that `.p12` |
| `APPLE_TEAM_ID` | 10-char Apple Developer team ID |
| `APPLE_ID` | Apple ID (or App Store Connect API issuer) for notarization |
| `APPLE_APP_SPECIFIC_PASSWORD` | App-specific password for `notarytool` |

## Notes

- Icons are generated placeholders (solid rounded square + play glyph). Replace
  `SafariAutoPip/Assets.xcassets/AppIcon.appiconset/*` and
  `SafariAutoPip Extension/Resources/images/*` before shipping.
- Bundle IDs (`com.mderaznasr.SafariAutoPip[.Extension]`) are placeholders;
  change them to a domain you own before distributing.
