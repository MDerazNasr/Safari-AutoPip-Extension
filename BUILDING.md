# Building

Requires **Xcode 16+** (not just Command Line Tools) on macOS 13.5+.

## Run from Xcode

1. `open SafariAutoPip.xcodeproj`
2. Select the **SafariAutoPip** scheme.
3. **Signing is mandatory and cannot be ad-hoc.** Safari refuses to list an
   ad-hoc-signed ("Sign to Run Locally") extension. You need an Apple-issued
   "Mac Development" / "Apple Development" certificate:
   - Xcode → Settings → Accounts → `+` → Apple ID → sign in (free personal team).
   - In **Signing & Capabilities**, select that team for both targets.
4. Build & Run (⌘R). The app opens a small window with instructions.
5. In Safari → Settings → Extensions, tick **SafariAutoPip** and, if prompted,
   allow access on all websites.

### Build from CLI (what actually works)

`xcodebuild` won't prompt to create the certificate, so pass
`-allowProvisioningUpdates` to let it mint the "Apple Development" cert from the
Apple ID already signed into Xcode:

```bash
TEAM=$(defaults read com.apple.dt.Xcode 2>/dev/null | grep -A1 teamID | grep -o '[A-Z0-9]\{10\}' | head -1)
xcodebuild \
  -project SafariAutoPip.xcodeproj \
  -scheme SafariAutoPip \
  -configuration Debug \
  -derivedDataPath build \
  -allowProvisioningUpdates \
  DEVELOPMENT_TEAM="$TEAM" \
  CODE_SIGN_STYLE=Automatic \
  build
```

Install, register, and restart Safari (it caches extensions at launch):

```bash
rm -rf /Applications/SafariAutoPip.app
cp -R build/Build/Products/Debug/SafariAutoPip.app /Applications/
open /Applications/SafariAutoPip.app
osascript -e 'quit app "Safari"'; open -a Safari
```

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
(like AutoPiP), build a notarized DMG. Local testing still requires a real Apple
Development certificate (see above) — ad-hoc signing is not listed by Safari.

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
