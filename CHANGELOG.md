# Changelog

## [1.3.0](https://github.com/2004durgesh/TuneHub/compare/v1.2.1...v1.3.0) (2026-12-11)

### Features

- load remote music data with TanStack Query ([162dbf7](https://github.com/2004durgesh/TuneHub/commit/162dbf795fe38b8c50f7ab58131dcabb13e85752))
- **player:** reopen the last queue where it stopped after a restart ([ea19a06](https://github.com/2004durgesh/TuneHub/commit/ea19a06e82f6b6c52962c8049b44aa8affe4f5ef))
- revamp ui with night raga design, @expo/ui controls, every screen state and expo 58.1 ([3bdce35](https://github.com/2004durgesh/TuneHub/commit/3bdce358add86e671121ad7b9bba61fc315bb8d6))

### Bug Fixes

- **player:** reload a stopped track when play is pressed ([a8e412a](https://github.com/2004durgesh/TuneHub/commit/a8e412a0344fc1cb11dc1cfb7003175acc4cb8e8))
- **ui:** match album, library, downloads, artist and player boards on ios and android ([e5bfda6](https://github.com/2004durgesh/TuneHub/commit/e5bfda68aef6de2ebc990525238013d9b4835e28))

## [1.2.1](https://github.com/2004durgesh/TuneHub/compare/v1.2.0...v1.2.1) (2026-10-22)

### Bug Fixes

- **android:** keep Room and Nitro classes from R8 so release builds launch ([625fc32](https://github.com/2004durgesh/TuneHub/commit/625fc32b7793b6078f42505346e29fb26cd5b94f))

## [1.2.0](https://github.com/2004durgesh/TuneHub/compare/v1.1.0...v1.2.0) (2026-10-21)

### Features

- add whole albums to playlists, artist songs page, and content-sized sheets ([5ddfa52](https://github.com/2004durgesh/TuneHub/commit/5ddfa520c6452261454db55eea736c6de5afa0fa))
- prompt to install a newer release from GitHub when one is available ([cc5ff33](https://github.com/2004durgesh/TuneHub/commit/cc5ff331acc56d8a792459e04f5f18b5407607e6))
- swipe up on artwork for lyrics, Your Queue button, shuffle and loop beside the title ([275818d](https://github.com/2004durgesh/TuneHub/commit/275818dc1050c64b99d088d3a6d22cf0ac7ce6cc))

### Bug Fixes

- **android:** restore nitro-player's missing consumer proguard rules ([456701f](https://github.com/2004durgesh/TuneHub/commit/456701f9e091c82d408879375a192852c7d5e967))

### Performance Improvements

- add a profiling harness, compile every component and stop background re-renders ([467092f](https://github.com/2004durgesh/TuneHub/commit/467092fc81922d58fb3bd828a1c81c9b42a7a2c5))
- shader player backdrop, list windowing, shared artwork cache, R8 release builds ([cbaf965](https://github.com/2004durgesh/TuneHub/commit/cbaf965abae721407615fe64a1394c9a283c3cee))
- stop per-second re-renders from playback progress and drop needless effects ([8a166e3](https://github.com/2004durgesh/TuneHub/commit/8a166e30fbcaa3f765391915157e40d8580f38dc))

## 1.1.0 (2026-10-13)

### Features

- app icon, adaptive icon layers, and dark splash ([b73adf0](https://github.com/2004durgesh/TuneHub/commit/b73adf0415040ec332ea69543567817e55ac1cca))
- app icon, adaptive icon layers, and dark splash ([97fcb49](https://github.com/2004durgesh/TuneHub/commit/97fcb49944df088e7542fee1b0d7d1b185a5bacb))
- initial commit ([8e754b9](https://github.com/2004durgesh/TuneHub/commit/8e754b923bd419d1a287e1e04ee4fd72953ac839))
- lyrics redesign, edge-fade panels, SDK 1.1.0, and navigation fixes ([1a67a0a](https://github.com/2004durgesh/TuneHub/commit/1a67a0a471f58744340c3b6ad5d7fc085fc6eb8c))
- material 3 palette on ios and consistent back chevron ([34e2c9f](https://github.com/2004durgesh/TuneHub/commit/34e2c9f47c6a081ecf3aa206c1997beb1219e7d3))
- morphing now-playing player with skia visuals ([d19521c](https://github.com/2004durgesh/TuneHub/commit/d19521cb1c73e9a9c0c83868ce282790f7960c44))
- native @expo/ui UI and Xcode 26 build fix ([7efc446](https://github.com/2004durgesh/TuneHub/commit/7efc446db89c3b12087ef4f96a769357cf4bf674))
- native text inputs, search bar border, tap-out dismiss ([d0c7c42](https://github.com/2004durgesh/TuneHub/commit/d0c7c42117708ab9da2652def005f17229dc4f16))
- offline downloads, OTA updates, and release version sync ([869049d](https://github.com/2004durgesh/TuneHub/commit/869049d5b2bebdb34eb74695750f75cd2c15fc07))
- update nitro-player to 1.7.0-alpha.5 and refactor player services ([f8a0d63](https://github.com/2004durgesh/TuneHub/commit/f8a0d6337fc6d05dacdc96ae0453037fbb2d9418))
