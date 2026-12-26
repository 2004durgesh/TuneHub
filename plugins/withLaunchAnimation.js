// The launch animation plays natively from the first frame (src/modules/launch-animation) instead
// of once the JS bundle has loaded: MainActivity and the iOS scene show it as they start, with the
// colours app.config.ts passes from src/theme/colors.ts. The native splash image is blank, so the
// launch screen already matches the animation's empty first frame.

const fs = require('fs');
const path = require('path');
const { IOSConfig, withDangerousMod, withMainActivity } = require('expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

const TAG = 'tunehub-launch-animation';

const withAndroid = (config, colors) =>
  // Its own method, so it can't interleave with the blocks other plugins add to onCreate;
  // onPostCreate still runs before the first frame.
  withMainActivity(config, (config) => {
    config.modResults.contents = mergeContents({
      tag: TAG,
      src: config.modResults.contents,
      newSrc: [
        '  override fun onPostCreate(savedInstanceState: Bundle?) {',
        '    super.onPostCreate(savedInstanceState)',
        `    ${config.android.package}.modules.LaunchAnimation.show(this, ${colors})`,
        '    // The animation covers the window now, so the system splash, which holds the first frame',
        "    // back until it's hidden, can go at once (expo-splash-screen's plugin imports it)",
        '    SplashScreenManager.hide()',
        '  }',
      ].join('\n'),
      anchor: /^class MainActivity : ReactActivity\(\) \{$/m,
      offset: 1,
      comment: '//',
    }).contents;
    return config;
  });

// The scene creates the window (ExpoAppSceneDelegate); Expo has no mod for SceneDelegate.swift.
const withIos = (config, colors) =>
  withDangerousMod(config, [
    'ios',
    (config) => {
      const projectName = IOSConfig.XcodeUtils.getProjectName(config.modRequest.projectRoot);
      const file = path.join(
        config.modRequest.platformProjectRoot,
        projectName,
        'SceneDelegate.swift',
      );
      let contents = fs.readFileSync(file, 'utf8');
      contents = mergeContents({
        tag: `${TAG}-import`,
        src: contents,
        newSrc: 'import UIKit',
        anchor: /^internal import Expo$/m,
        offset: 1,
        comment: '//',
      }).contents;
      contents = mergeContents({
        tag: TAG,
        src: contents,
        newSrc: [
          '  override func scene(',
          '    _ scene: UIScene,',
          '    willConnectTo session: UISceneSession,',
          '    options connectionOptions: UIScene.ConnectionOptions',
          '  ) {',
          '    super.scene(scene, willConnectTo: session, options: connectionOptions)',
          '    if let window {',
          `      LaunchAnimation.show(in: window, ${colors})`,
          '    }',
          '  }',
        ].join('\n'),
        anchor: /^class SceneDelegate: ExpoAppSceneDelegate \{$/m,
        offset: 1,
        comment: '//',
      }).contents;
      fs.writeFileSync(file, contents);
      return config;
    },
  ]);

/** @param {{ background: string, rest: string, waveStart: string, waveEnd: string }} colors */
module.exports = (config, { background, rest, waveStart, waveEnd }) => {
  const hex = [background, rest, waveStart, waveEnd];
  if (!hex.every((value) => /^#[0-9A-F]{6}$/i.test(value))) {
    throw new Error(`withLaunchAnimation: colours must be #RRGGBB, got ${hex.join(', ')}`);
  }
  const [b, r, s, e] = hex.map((value) => `"${value}"`);
  config = withAndroid(config, `${b}, ${r}, ${s}, ${e}`);
  return withIos(config, `background: ${b}, rest: ${r}, waveStart: ${s}, waveEnd: ${e}`);
};
