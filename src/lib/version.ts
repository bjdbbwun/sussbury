// The one place the version of the app is written.
//
// A number typed into a screen drifts: the about screen said 1.1.6 while the APK
// shipped 2.0.0. Everything that shows a version reads this, and a test holds it
// equal to package.json.
export const APP_VERSION = '2.0.0';
