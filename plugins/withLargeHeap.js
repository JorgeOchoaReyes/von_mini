/**
 * Asks Android for the larger Java heap (android:largeHeap). The app holds big strings at times
 * (an app's code, pictures as base64, long AI answers), and the standard limit (256 MB on many
 * phones) was reached in normal use.
 */
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withLargeHeap(config) {
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application?.[0];
    if (app) app.$['android:largeHeap'] = 'true';
    return c;
  });
};
