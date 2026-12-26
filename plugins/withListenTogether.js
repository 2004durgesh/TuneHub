// Listen Together's native needs (src/modules/listen-together):
//   - Android: Google's code scanner for the in-app Scan code. Kotlin inline modules compile in the
//     `:expo` project, which the app's dependencies don't reach, so the library goes in there.
//   - Android: what a local-only hotspot needs: Nearby devices (13+, never used for location) and,
//     before 13, precise location.
//   - iOS: the camera prompt for VisionKit's scanner (the local network keys are in app.json).

const {
  withAndroidManifest,
  withInfoPlist,
  withProjectBuildGradle,
} = require('expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

const TAG = 'tunehub-listen-together';
const CODE_SCANNER = 'com.google.android.gms:play-services-code-scanner:16.1.0';

const withCodeScanner = (config) =>
  withProjectBuildGradle(config, (config) => {
    config.modResults.contents = mergeContents({
      tag: TAG,
      src: config.modResults.contents,
      newSrc: [
        "project(':expo') {",
        "  pluginManager.withPlugin('com.android.library') {",
        `    dependencies { implementation("${CODE_SCANNER}") }`,
        '  }',
        '}',
      ].join('\n'),
      anchor: /^apply plugin: "com\.facebook\.react\.rootproject"$/m,
      offset: 1,
      comment: '//',
    }).contents;
    return config;
  });

const withCameraPrompt = (config) =>
  withInfoPlist(config, (config) => {
    config.modResults.NSCameraUsageDescription =
      'TuneHub uses the camera to scan the code of a Listen Together session.';
    return config;
  });

const withHotspotPermissions = (config) =>
  withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] ?? [];
    const permissions = manifest['uses-permission'];
    const add = (name, attributes = {}) => {
      if (permissions.some((entry) => entry.$['android:name'] === name)) return;
      permissions.push({ $: { 'android:name': name, ...attributes } });
    };
    add('android.permission.ACCESS_WIFI_STATE');
    add('android.permission.CHANGE_WIFI_STATE');
    add('android.permission.NEARBY_WIFI_DEVICES', {
      'android:usesPermissionFlags': 'neverForLocation',
    });
    add('android.permission.ACCESS_FINE_LOCATION', { 'android:maxSdkVersion': '32' });
    return config;
  });

module.exports = (config) => withCameraPrompt(withHotspotPermissions(withCodeScanner(config)));
