#!/usr/bin/env bash
# Is this APK the right one to publish? Run it before publishing; release-guard.yml runs it again after.
#   scripts/check-release.sh <tag, e.g. v1.16.1> <app-release.apk> [release-notes.md]
# Needs ANDROID_HOME and java. Compares the APK with the source at that tag.
set -euo pipefail
TAG=$1; APK=$2; NOTES=${3:-}
CERT=cb95900d0c7cd9528d69e067a6bb366cf4e20e21845f9c199abcdc4a20d3351a   # the release key: another key can't update installed apps
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
fail=0; ok() { if [ "$2" = "$3" ]; then echo "ok    $1: $2"; else echo "WRONG $1: ${2:-nothing}, expected $3"; fail=1; fi; }

badging=$("$BT"/aapt2 dump badging "$APK")
field() { sed -n "s/^package:.* $1='\([^']*\)'.*/\1/p" <<<"$badging"; }
src() { git show "$TAG:frontend/android/app/build.gradle" | sed -n "s/^ *$1 \"\{0,1\}\([^\"]*\)\"\{0,1\} *\r\{0,1\}$/\1/p" | head -1; }
ok "package" "$(sed -n "s/^package: name='\([^']*\)'.*/\1/p" <<<"$badging")" com.rupal2k.openfit
ok "versionName" "$(field versionName)" "${TAG#v}"
ok "versionName in source" "$(src versionName)" "${TAG#v}"
ok "versionCode" "$(field versionCode)" "$(src versionCode)"
ok "debuggable" "$(grep -c '^application-debuggable' <<<"$badging" || true)" 0
certs=$(java -jar "$BT/lib/apksigner.jar" verify --print-certs "$APK")
ok "signing key" "$(sed -n 's/.*certificate SHA-256 digest: //p' <<<"$certs" | sort -u | tr -d '\r')" "$CERT"
sha=$(sha256sum < "$APK" | cut -c1-64)
if [ -n "$NOTES" ]; then ok "SHA-256 in the release notes" "$(grep -o "$sha" "$NOTES" | head -1)" "$sha"; else echo "      SHA-256: $sha"; fi
prev=$(git describe --tags --abbrev=0 --match 'v[0-9]*' "$TAG^")
old=$(git show "$prev:frontend/android/app/build.gradle" | sed -n 's/^ *versionCode \([0-9]*\).*/\1/p')
ok "versionCode above $prev ($old)" "$([ "$(field versionCode)" -gt "$old" ] && echo yes || echo no)" yes
exit $fail
