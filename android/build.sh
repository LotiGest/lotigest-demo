#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:?Android SDK required}}"
BT="$SDK/build-tools/35.0.0"
PLATFORM="$SDK/platforms/android-35/android.jar"
test -f "$PLATFORM"
test -x "$BT/aapt2"
mkdir -p android-out/{assets/site,res/drawable,classes,dex}
cp -a cloudflare-pages/. android-out/assets/site/
rm -f android-out/assets/site/_headers android-out/assets/site/_redirects
cp deploy/cloudflare/assets/app-icon-192.png android-out/res/drawable/lotigest.png
"$BT/aapt2" compile --dir android-out/res -o android-out/resources.zip
"$BT/aapt2" link -o android-out/base.apk -I "$PLATFORM" --manifest android/AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 34 --version-code 1 --version-name 1.0.134-preview -A android-out/assets android-out/resources.zip
javac --release 17 -classpath "$PLATFORM" -d android-out/classes android/MainActivity.java
jar cf android-out/classes.jar -C android-out/classes .
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output android-out/dex android-out/classes.jar
(cd android-out/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -p -f 4 android-out/base.apk android-out/aligned.apk
# One-time preview key; production requires a separately controlled stable signing key.
keytool -genkeypair -noprompt -keystore android-out/preview.jks -storepass android -keypass android -alias preview -dname "CN=LOTIGEST Preview" -keyalg RSA -keysize 2048 -validity 365
"$BT/apksigner" sign --ks android-out/preview.jks --ks-pass pass:android --key-pass pass:android --out android-out/LOTIGEST-PREVIEW.apk android-out/aligned.apk
"$BT/apksigner" verify --verbose android-out/LOTIGEST-PREVIEW.apk
"$BT/aapt2" dump badging android-out/LOTIGEST-PREVIEW.apk
(cd android-out && sha256sum LOTIGEST-PREVIEW.apk > SHA256.txt)
