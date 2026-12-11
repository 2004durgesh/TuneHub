// Re-applies TuneHub's Android release setup on every `expo prebuild`, which regenerates
// android/ from the template and drops hand edits:
//   - app/build.gradle: per-ABI APK splits (ARM only) and release APK names
//     `tunehub-<abi>-v<version>.apk`, which `yarn build-android` and `yarn release` attach.
//   - gradle.properties: R8 + resource shrinking, ARM-only native builds.
//   - app/proguard-rules.pro: Room and Nitro keep rules (release builds crash at launch without).
// Each block sits between `@generated` markers, so running prebuild again replaces it in place.

const fs = require('fs');
const path = require('path');
const {
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
} = require('expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

const ABIS = ['armeabi-v7a', 'arm64-v8a'];

const APK_SPLITS = `    splits {
        abi {
            enable true
            reset()
            include ${ABIS.map((abi) => `'${abi}'`).join(', ')}
            universalApk false
        }
    }
    applicationVariants.all { variant ->
        variant.outputs.all { output ->
            if (variant.buildType.name == "release") {
                def abiName = output.getFilter(com.android.build.OutputFile.ABI)
                outputFileName = "tunehub-\${abiName ?: 'universal'}-v\${variant.versionName}.apk"
            }
        }
    }`;

const KEEP_RULES = `# Room (via WorkManager, used by nitro-player and nitro-ota) creates its generated database by
# reflection; Room's own rule keeps the class but not its constructor under R8 full mode, so the
# app crashed at launch (NoSuchMethodException: WorkDatabase_Impl.<init>).
-keep class * extends androidx.room.RoomDatabase { <init>(); }
# Nitro creates its Kotlin hybrid objects from C++ over JNI, which R8 can't see; without this the
# optimizing preset nulls their fields (NPE in NitroOta.getStoredOtaVersion at launch).
-keep class com.margelo.nitro.** { *; }`;

const GRADLE_PROPERTIES = {
  'android.enableMinifyInReleaseBuilds': 'true',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
  // ARM only, matching the APK splits; x86 emulators build with -PreactNativeArchitectures=x86_64.
  reactNativeArchitectures: ABIS.join(','),
};

function merge(src, { tag, newSrc, anchor, comment }) {
  const result = mergeContents({ tag, src, newSrc, anchor, offset: 1, comment });
  if (!result.didMerge && !result.didClear && !src.includes(`@generated begin ${tag}`)) {
    throw new Error(`withAndroidReleaseConfig: couldn't find where to add "${tag}" (${anchor})`);
  }
  return result.contents;
}

function withApkSplits(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error('withAndroidReleaseConfig: app/build.gradle must be Groovy');
    }
    mod.modResults.contents = merge(mod.modResults.contents, {
      tag: 'tunehub-apk-splits',
      newSrc: APK_SPLITS,
      anchor: /^\s*namespace\s+['"]/m,
      comment: '//',
    });
    return mod;
  });
}

function withReleaseGradleProperties(config) {
  return withGradleProperties(config, (mod) => {
    for (const [key, value] of Object.entries(GRADLE_PROPERTIES)) {
      const existing = mod.modResults.find((item) => item.type === 'property' && item.key === key);
      if (existing) existing.value = value;
      else mod.modResults.push({ type: 'property', key, value });
    }
    return mod;
  });
}

function withKeepRules(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const file = path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const src = fs.readFileSync(file, 'utf8');
      fs.writeFileSync(
        file,
        merge(src, {
          tag: 'tunehub-keep-rules',
          newSrc: KEEP_RULES,
          anchor: /# Add any project specific keep options here:/,
          comment: '#',
        }),
      );
      return mod;
    },
  ]);
}

module.exports = function withAndroidReleaseConfig(config) {
  return withKeepRules(withReleaseGradleProperties(withApkSplits(config)));
};
