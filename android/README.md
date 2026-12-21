# Sussbury for Android

A thin app: it screens calls and warns about messages, and nothing else.

- **Calls.** A `CallScreeningService` stops a call before the phone rings when the
  number is on the Sussbury list at severity 3 or 5.
- **Messages.** Every arriving SMS is sent to the Sussbury engine, and the answer
  comes back as a notification with the verdict and the reason, in the reader's
  language. Android does not let an app stop an SMS unless it becomes the default
  SMS app, and this app does not do that.
- **Sign-in.** One sign-in with the Sussbury account. The token stays on the phone.
- **The list.** Downloaded from
  `https://raw.githubusercontent.com/bjdbbwun/sussbury/main/blocklist/list.csv`
  every six hours, and checked on the phone. When GitHub or the network is
  unreachable, the copy already on the phone stays and keeps working, so calls
  are still screened with no server and no connection.

## What it never does

- It never blocks a number that is not on the list.
- It never blocks a number in the user's contacts (when the contacts permission is
  granted), a short code, or a number in the official registry the app ships.
- It never shows a verdict the engine did not produce. A message it could not
  check produces no verdict at all.

## Build

No Gradle. `build.sh` runs `aapt2`, `javac`, `d8`, `zipalign` and `apksigner`
directly, so the same script builds the same APK on a laptop and on a runner.

```
ANDROID_SDK_ROOT=/path/to/sdk \
JAVA_HOME=/path/to/jdk17 \
KEYSTORE_PATH=/path/to/release.jks \
KEYSTORE_PASSWORD=... KEY_ALIAS=sussbury KEY_PASSWORD=... \
./build.sh
```

The keystore is the app's identity: the first APK's key must sign every later
one, or Android refuses the update. It is never committed; on GitHub it lives in
the `KEYSTORE_BASE64` secret.

The APK is built and attached to a GitHub Release by
`.github/workflows/android.yml` on a `v*` tag, and the file can be installed
straight from the phone.

## Design

The colours and the words are the product's, not new ones: `app/res/values/colors.xml`
carries the app's own tokens, and `app/assets/reasons.json` is generated from the
web app's reason tables, so the same warning says the same thing in both places.
