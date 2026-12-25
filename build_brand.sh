#!/usr/bin/env bash
set -u
cd /workspace/susrepo || exit 1
export ANDROID_SDK_ROOT=/tmp/sdk
export ANDROID_HOME=/tmp/sdk
export JAVA_HOME=/tmp/jdk
export PATH=/tmp/jdk/bin:/tmp/sdk/cmdline-tools/latest/bin:/tmp/sdk/platform-tools:$PATH
if [ ! -f /tmp/sdk/platforms/android-34/android.jar ]; then
  sdkmanager --sdk_root=/tmp/sdk --install platforms\;android-34 > /tmp/p34.log 2>&1
fi
ls -l /tmp/sdk/platforms/android-34/android.jar
mkdir -p android/keystore
if [ ! -f android/keystore/test.jks ]; then
  /tmp/jdk/bin/keytool -genkeypair -keystore android/keystore/test.jks -alias sussbury \
    -keyalg RSA -keysize 2048 -validity 1000 -storepass testpass -keypass testpass \
    -dname CN=Test > /dev/null 2>&1
fi
export KEYSTORE_PATH=android/keystore/test.jks
export KEYSTORE_PASSWORD=testpass
export VERSION_CODE=7
export VERSION_NAME=1.1.7-brand
bash android/build.sh 2>&1 | tail -15
