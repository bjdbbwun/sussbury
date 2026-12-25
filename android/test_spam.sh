#!/usr/bin/env bash
# The registry rules, without Android: javac the two files and run them.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
JAVA_HOME="${JAVA_HOME:-/tmp/jdk}"
OUT="$(mktemp -d)"
"$JAVA_HOME/bin/javac" -encoding UTF-8 --release 8 -nowarn -d "$OUT" \
  "$ROOT/app/java/app/tersok/guard/Spam.java" \
  "$ROOT/app/test/app/tersok/guard/SpamTest.java"
"$JAVA_HOME/bin/java" -cp "$OUT" app.tersok.guard.SpamTest
rm -rf "$OUT"
