#!/bin/sh
# Aile Oyunları Android uygulamasını (APK) derler. GitHub Actions'ta "Android APK" görevi çalıştırır.
# Oyun internetteki sunucudan açılır; oyun güncellemeleri uygulamaya kendiliğinden gelir.
set -e
cd "$(dirname "$0")"
npm i --no-package-lock
rm -rf android
npx cap add android
npx cap sync android

# görüntülü konuşma için kamera ve mikrofon izni
M=android/app/src/main/AndroidManifest.xml
sed -i 's#<application#<uses-permission android:name="android.permission.CAMERA" />\n    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n    <application#' $M
grep -q RECORD_AUDIO $M

# uygulama simgesi (oyunun kendi simgesi)
which convert >/dev/null 2>&1 || (sudo apt-get update -qq && sudo apt-get install -y -qq imagemagick)
if curl -sfL https://aile-oyunlari-vwp1.onrender.com/icon-512.png -o /tmp/icon.png; then
  R=android/app/src/main/res
  for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
    n=${d%%:*}; s=${d##*:}; mkdir -p $R/mipmap-$n
    convert /tmp/icon.png -resize ${s}x${s} $R/mipmap-$n/ic_launcher.png
    convert /tmp/icon.png -resize ${s}x${s} \( +clone -alpha transparent -fill white -draw "circle $((s/2)),$((s/2)) $((s/2)),1" \) -compose copy_opacity -composite $R/mipmap-$n/ic_launcher_round.png || cp $R/mipmap-$n/ic_launcher.png $R/mipmap-$n/ic_launcher_round.png
    cp $R/mipmap-$n/ic_launcher.png $R/mipmap-$n/ic_launcher_foreground.png
  done
  rm -rf $R/mipmap-anydpi-v26
fi

cd android
chmod +x gradlew
./gradlew assembleDebug --no-daemon -q
cp app/build/outputs/apk/debug/app-debug.apk ../../AileOyunlari.apk
ls -la ../../AileOyunlari.apk
