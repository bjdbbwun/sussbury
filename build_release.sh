#!/usr/bin/env bash
set -u
cd /workspace/susrepo || exit 1
export ANDROID_SDK_ROOT=/tmp/sdk ANDROID_HOME=/tmp/sdk JAVA_HOME=/tmp/jdk
export PATH=/tmp/jdk/bin:/tmp/sdk/cmdline-tools/latest/bin:/tmp/sdk/platform-tools:$PATH
export KEYSTORE_PATH=android/keystore/sussbury-release.jks
export KEYSTORE_PASSWORD=$(grep '^storePassword=' android/keystore/keystore.properties | cut -d= -f2-)
bash android/build.sh 2>&1 | tail -6
