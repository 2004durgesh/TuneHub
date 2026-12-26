// Listen Together's native needs (src/modules/listen-together):
//   - Android: Google's code scanner for the in-app Scan code. Kotlin inline modules compile in the
//     `:expo` project, which the app's dependencies don't reach, so the library goes in there.
//   - iOS: the camera prompt for VisionKit's scanner (the local network keys are in app.json).

const { withInfoPlist, withProjectBuildGradle } = require('expo/config-plugins');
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

module.exports = (config) => withCameraPrompt(withCodeScanner(config));
