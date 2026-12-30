#!/usr/bin/env bash
# Builds MyPlanner.apk with the Android SDK tools that come with Android Studio. Run from Git Bash.
set -euo pipefail
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-C:/Program Files/Android/Android Studio/jbr}"
SDK="${ANDROID_HOME:-$(cygpath -m "$LOCALAPPDATA")/Android/Sdk}"; BT="$SDK/build-tools/36.0.0"; JAR="$SDK/platforms/android-36/android.jar"
CODE=3; NAME=1.2
rm -rf build; mkdir -p build/classes build/gen
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest AndroidManifest.xml -A ../web --java build/gen --min-sdk-version 26 --target-sdk-version 35 --version-code $CODE --version-name $NAME build/res.zip
"$JAVA_HOME/bin/javac" -Xlint:-options -nowarn --release 11 -encoding UTF-8 -cp "$JAR" -d build/classes $(find src build/gen -name '*.java')
"$JAVA_HOME/bin/java" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$JAR" --output build $(find build/classes -name '*.class')
python - <<'PY'
import zipfile
with zipfile.ZipFile('build/base.apk', 'a', zipfile.ZIP_DEFLATED) as z: z.write('build/classes.dex', 'classes.dex')
PY
"$BT/zipalign" -f 4 build/base.apk build/aligned.apk
# The same key must sign every version, or Android refuses to update the installed app.
# Its password is in keystore.pass. Neither file is in git: keep private copies of both.
if [ ! -f planner.keystore ]; then
  python -c "import secrets; open('keystore.pass', 'x', newline='').write(secrets.token_urlsafe(32))"
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore planner.keystore -storepass:file keystore.pass -alias planner -keyalg RSA -keysize 3072 -validity 20000 -dname "CN=My Planner"
fi
"$JAVA_HOME/bin/java" -jar "$BT/lib/apksigner.jar" sign --ks planner.keystore --ks-pass file:keystore.pass --out ../../MyPlanner.apk build/aligned.apk
rm -f ../../MyPlanner.apk.idsig
"$JAVA_HOME/bin/java" -jar "$BT/lib/apksigner.jar" verify --verbose ../../MyPlanner.apk | head -4
ls -l ../../MyPlanner.apk
