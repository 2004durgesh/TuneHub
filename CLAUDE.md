# TuneHub

React Native + Expo (SDK 58, RN 0.88) music player. JioSaavn SDK as the data/audio source.

**Native-first UI:** every control is an `@expo/ui` component (or a wrapper of one in
`src/components/native/<component>/`), colored with the `@/theme` `colors` tokens (the Night
Raga palette — see Colors). Never build a custom control because a design draws one
differently: use the native control's own options, and otherwise keep the native look. Reach for
raw React Native, Skia or Reanimated only for custom layout, drawing or motion that `@expo/ui`
can't express. `expo-symbols` for icons, Reanimated for animations, `react-native-nitro-player`
for audio, `react-native-mmkv` for local storage, TanStack Query for remote data, zustand for app
state.

No account, no login — local-first. Dark-first UI.

**Mobile only:** iOS + Android dev builds. No web, no Expo Go — native modules (nitro-player,
MMKV, Skia, …) are always present, so import them directly; don't add availability guards,
lazy `require`s or web fallbacks.

## Layout

- Routes: `src/app/` (Expo Router, `src/app/` is the routes dir; path alias `@/*` → `src/*`).
- Root `src/app/_layout.tsx` is a `Stack`; the tab group is `src/app/(tabs)/` with a
  `NativeTabs` layout (`expo-router/native-tabs`): Home, Search, Library.
- Everything else under `src/`: `theme/`, `types/`, `services/`, `store/`, `hooks/`, `components/`.

## Architecture rules

- UI code NEVER imports `jiosaavn-sdk`. Only `src/services/music/` may. Services return domain models from `@/types`.
- `src/services/music/adapter.ts` is the ONLY place raw SDK objects → domain models.
- `jiosaavn-sdk` (≥ 1.1.0, maintained by the project owner) returns clean text (HTML entities
  decoded) and has `songApi.getLyrics(id)` — `lyricsService` wraps it. Fix SDK bugs upstream
  rather than with local patches.
- UI code NEVER imports `react-native-nitro-player` (type-only imports like `Playlist` excepted). Only `src/services/player/` may; the live queue reaches the UI through `useQueue()` (`src/services/player/queue.ts`).
- Zustand stores in `src/store/`: `playerStore`, `musicStore` (search history only),
  `settingsStore`, `downloadStore`, `otaStore`. Don't mix concerns. Remote music data lives in
  TanStack Query, never in a store (see Remote data).
- UI code NEVER imports the Listen Together module (only `src/services/listen-together/`).
- UI code NEVER imports `expo-file-system` (only `src/services/downloads/`) or
  `react-native-nitro-ota` / `expo-application` (only `src/services/ota/`).
- Stores are pure state; screens/hooks call services then feed results into stores via setters. Stores don't call services.
- MMKV via `src/services/storage/mmkv.ts` (exports `storage`). Liked songs + history + settings + search history persist here.
  The query cache has its own instance (`query-cache`).

## Remote data (TanStack Query)

- `src/services/query/client.ts` owns the `QueryClient` (`retry: 1`, 5 min `staleTime`), its MMKV
  persistence and `focusManager` (AppState `active` = focused, so stale queries with a mounted
  screen refetch when the app returns). `src/hooks/queries.ts` has every query: `homeQueries`,
  `useAlbum`, `usePlaylist`, `useArtist`, `useArtistSongs`, `useSearch`, `useLyrics`. Screens use
  these hooks, never raw keys. Keys that build stream URLs include `audioQuality`.
- Only the `home` queries are saved to disk (instant, offline cold start). The cache is restored
  synchronously on import — the library's async restore renders persisted queries as pending
  first — and is busted per binary + OTA bundle. Persisted queries need `gcTime` ≥
  `PERSIST_MAX_AGE`. Don't persist large or per-item queries: the persister re-serializes the
  whole persisted set after every cache change (throttled to 1 s).
- A screen renders its data whenever it has some. Without data it shows `ErrorState` (Try again
  = `refetch`) when `isError && !isFetching`, else `LoadingState` — so a failed background
  refetch never replaces content and Try again shows loading. Read `isFetching`/`isError` only on
  that no-data path (keep the result as `albumQuery`, not destructured): results are tracked per
  property, so a background refetch with unchanged data then renders nothing.
- Fallbacks for missing data use a module-level `EMPTY` constant, and `select` functions live at
  module level — `?? []` or an inline `select` makes a new value every render and defeats React
  Compiler memoization.
- `useArtistSongs` is an infinite query with `staleTime: Infinity`: a refetch reloads every loaded
  page one after another. `useLyrics` is memory-only (`staleTime: Infinity`, 30 min `gcTime`);
  `getLyrics` returns null for "no lyrics" (cached) and throws on network errors (retried).

## UI: `@expo/ui` (native components)

Default to `@expo/ui` for controls and native chrome. Import universal components from
`@expo/ui`; they render real SwiftUI on iOS and Jetpack Compose on Android.

**Available universal components** (`import { … } from '@expo/ui'`, v58.0.21):
`Host`, `Column`, `Row`, `Text`, `Button`, `ScrollView`, `Switch`, `Slider`, `Checkbox`,
`Picker`, `List`, `ListItem`, `Collapsible`, `FieldGroup`, `Icon`, `Spacer`, `TextInput`.

Map controls to `@expo/ui`:

| Need                         | Use                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------ |
| Toggle                       | `Switch` (`value`, `onValueChange`, `label`)                                   |
| Value bar                    | `Slider` (`value`, `onValueChange`, `min`, `max`, `step`)                      |
| Playback seek bar            | `SeekSlider` (`native/slider/`) — seeks once, on release; wavy Compose track   |
| Option list / quality picker | `Picker` + `Picker.Item`                                                       |
| Grouped settings rows        | `List` + `ListItem`                                                            |
| Text field / search input    | `TextInput` (RN-TextInput-like: `value`, `onChangeText`, `placeholder`, `ref`) |
| Push button                  | `Button` (`label`/`children`, `onPress`, `variant`)                            |

**Rules & gotchas (verified against node_modules):**

- Some `@expo/ui` components must be mounted inside a `Host` (or another `@expo/ui`
  container like `Row`/`Column`). If a control renders blank, wrap it in `Host`.
- `UniversalStyle` (the `style` prop on `@expo/ui` components) is a LIMITED subset of
  `ViewStyle` — only `padding*`, `backgroundColor`, `border*`, `borderRadius`, `opacity`,
  `width`, `height`. No flexbox. For layout use `@expo/ui` `Row`/`Column`/`Spacer`, or a
  plain RN `View`.
- **Bottom sheets — always `SheetModal`** (`src/components/native/sheet/SheetModal.tsx` + `.ios.tsx`),
  which sizes to its content on both platforms:
  - RN views placed DIRECTLY in a native sheet render but DON'T receive touches. Wrap the RN
    subtree in `<RNHostView>` (a single child — wrap multiple in one `View`) so it bridges into
    the native Compose/SwiftUI tree and stays interactive.
  - Android uses Compose `ModalBottomSheet` directly with `skipPartiallyExpanded` and
    `RNHostView matchContents={{ vertical: true }}`. The universal `BottomSheet` keeps M3's
    half-open state unless given snap points (which also stretch it full screen), so tall
    sheets opened halfway with rows under the navigation bar, and a filling `RNHostView` made
    every sheet full height.
  - iOS uses the universal `BottomSheet` with NO `snapPoints` (SwiftUI sizes it to content) and
    an `RNHostView` WITHOUT `matchContents` — there, `matchContents` collapses it to zero and
    the sheet won't open.
  - `containerColor`/`contentColor` set the sheet's native background/foreground. iOS sets no
    `containerColor`, so iOS 26 draws the sheet in Liquid Glass (a colour covers it). After Fast
    Refresh an iOS sheet can open full height and opaque: cold-restart before judging it.
  - Two sheets still can't transition instantly (see the rule below).
- Two Modals can't present at once on Android (and a modal can't present while another
  dismisses), and a toast draws under an open sheet. Whatever follows a sheet (another sheet, a
  prompt, the share sheet, a toast, a push) closes it, then runs in `afterSheetCloses(action)`
  (`src/components/native/sheet/afterSheetCloses.ts`, which owns the ~350 ms).
- **`List` (native grouped list) — use this exact pattern.** `List` is a Compose
  `LazyColumn` / SwiftUI `List`, i.e. an infinitely-scrollable container. It MUST live in a
  **bounded, full-height** `Host`: `<Host style={{ flex: 1 }} colorScheme="dark">`.
  - NEVER wrap `List` in `<Host matchContents>` and NEVER put it inside a RN `ScrollView` —
    Compose then measures it with an infinite height constraint and throws in
    `HostView.onMeasure`, which tears down the whole React surface (blank/white screen, app
    exits). See `src/app/settings/index.tsx` for the working reference.
  - `List` IS the scroller — one full-screen `List` per screen, no outer ScrollView. Put a
    plain RN header above it, then the `Host`/`List` fills the rest.
  - `colorScheme="dark"` on the `Host` themes the native list dark.
  - `ListItem` slots: `leading` (an `AppIcon` composes fine), `trailing` (a `Switch`
    composes fine — but a plain `Text` is greedy and squeezes the headline to 1 char; put
    values in `supportingText` instead), `supportingText` (subtitle — on iOS `ThemedListItem`
    restyles a string one to 14 pt `textSecondary`; the universal one copies the headline's font),
    `onPress` (row tap).
  - Headline is the ListItem's string child.

### Three surfaces — universal is small; the rich components are per-platform

`@expo/ui` ships three entry points. Universal is the small shared subset; the
platform surfaces are where the good-looking native components live:

- `@expo/ui` — **universal** (the list above). Small, safe, cross-platform.
- `@expo/ui/swift-ui` — **iOS** (SwiftUI): `ContextMenu`, `Menu`, `Form`, `Section`,
  `Gauge`, `Chart`, `DatePicker`, `Stepper`, `Toggle`, `SwipeActions`, `ShareLink`,
  `ContentUnavailableView`, `Popover`, `ProgressView`, `GlassEffectContainer`, `TabView`, …
- `@expo/ui/jetpack-compose` — **Android** (Compose): `SearchBar`/`DockedSearchBar`,
  `SegmentedButton`, `DropdownMenu`, `Card`, `Chip`, `Carousel`, `ModalBottomSheet`,
  `PullToRefreshBox`, `FloatingActionButton`, `Snackbar`, `Tooltip`, `Badge`, …
- `@expo/ui/community/*` — gorhom/community wrappers: `bottom-sheet`, `segmented-control`,
  `picker`, `slider`, `menu`, `datetime-picker`, `pager-view`, `masked-view` (peer deps
  may be needed; check before importing).

**Convention — wrap platform components into a "kinda universal" component.**
When universal lacks a control that would clearly look better native (e.g. a segmented
control, a context menu, a search bar), don't scatter `Platform.OS` checks in screens.
Create a wrapper in its own folder, `src/components/native/<component>/`, that exposes ONE
cross-platform prop API and picks the surface internally, via file-split:

```
src/components/native/slider/SeekSlider.tsx      # prop types + Android (@expo/ui/jetpack-compose)
src/components/native/slider/SeekSlider.ios.tsx  # iOS (@expo/ui/swift-ui)
```

Wrappers today: `button/` (`ThemedButton`: filled / tonal / outlined / text / pill (the player's
translucent Lyrics / Up next toggles, `selected`), regular 52 h or compact 44 h, optional leading
`icon`, `shrinkToEnd` to take a row's leftover width and truncate; `ThemedIconButton`: plain / tonal / outlined / glass /
accent / paper, circular — on iOS the SF Symbol gets a fixed frame of `size` minus SwiftUI's
circle inset, so every symbol's circle is exactly `size`),
`chip/` (`FilterChips`), `progress/` (`ProgressRing` — Compose ring / SwiftUI
capacity `Gauge` scaled to `size`, `progress: null` spins (iOS turns a quarter arc with a CSS
animation); `LinearProgress`; `BusyIndicator` — Compose `LoadingIndicator` / SwiftUI spinner),
`slider/` (`SeekSlider`), `list/` (`ThemedList`),
`lazy-list/` (`LazyList`), `sheet/` (`SheetModal`), `text-input/` (`ThemedTextInput`), `icon/`
(`useMaterialIconSource`: AppIcon names → image sources for Compose `Icon`, via expo-symbols'
`unstable_getMaterialSymbolSourceAsync`; `useHeaderIcon`: AppIcon names for native header buttons). SwiftUI has no wavy slider through `@expo/ui`, so iOS
keeps its flat slider there.

Metro picks `.ios.tsx` on iOS and the base file on Android. TypeScript checks against the
base file (no `moduleSuffixes`), so the base file must exist and own the prop types; the
`.ios.tsx` file takes them with `import type` (erased at build, so no self-import). See
`ThemedList` and `SeekSlider`. Screens import the wrapper, never `@expo/ui/swift-ui` or
`/jetpack-compose` directly.

**Use with great sense:** reach for a per-platform native component only when it genuinely
improves the feel. Prefer universal; prefer a wrapper over inline platform branches.

Other UI building blocks:

- `expo-image` for all images (blurhash placeholder, disk cache). Exception: the player
  artwork is drawn by Skia (`ArtworkTransition`) because the track-change shader needs the
  decoded images.
- `expo-symbols` for icons, always via `AppIcon` (`src/components/app-icon.tsx`) — a
  platform name map over `SymbolView`. Never use raw `SymbolView` in screens.
- Custom Reanimated components for animation-heavy surfaces (NowPlaying, artwork
  atmosphere) where `@expo/ui` can't express the motion.

## Colors: Night Raga

`@/theme` `colors` is one fixed dark palette on both platforms (`src/theme/colors.ts`; it
replaced Material You): ink surfaces (`background` #0D0D10 → `chrome`, `surface`,
`surfaceElevated`, `surfaceHigh`, `surfaceHighest`), warm text (`text`, `textSecondary`,
`textTertiary` — only on background … surfaceHigh), a marigold `accent` (#FFB648) with
`onAccent` / `accentContainer` / `onAccentContainer`, and literal semantics: `like` only for
hearts, `success` (mint) only for "downloaded", `error*` only for failures, `paper` for the play
buttons in the player and mini bar, plus rgba overlays (`glass`, `panelGlass`, `hairline`,
`track`, `trackBuffered`, `shimmer`). Every value is a hex/rgba string, so `hexColors`
(= `palette`) feeds Skia and Reanimated directly.

- One filled accent action per screen; anything drawn ON `accent` uses `onAccent`.
- Artwork tints only the player, the mini bar and page glows: `playerTones(palette, atmosphere)`
  and `glowTones(palette)` in `src/theme/atmosphere.ts` (kept dark enough for ≥ 7:1 text).
  Without a palette or with Dynamic atmosphere off they fall back to neutral surfaces.

## Styling (`@/theme`)

- No hard-coded values that exist in theme. Import from `@/theme`: `colors`, `spacing`, `screenPadding`, `sectionGap`, `radii`, `typography`, `tabularNums`, `springs`, `timings`, `motion`.
- Natively dark: `app.config.ts` extends `app.json` (the static base `sync-versions.js` edits) with
  `userInterfaceStyle: 'dark'` and native colours from `palette` — Android `colorPrimary` (accent),
  window and splash background. It loads `src/theme/colors.ts` with a plain `require` (Node strips
  the types; Expo transpiles only the config file). The root layout's `NAV_THEME` maps React
  Navigation's colours to `colors`. Native config changes need `npx expo prebuild` + a rebuild.
- Type: Bricolage Grotesque (display: `screenTitle`, `heroTitle`, `playerTitle`, `stateTitle`,
  `lyric`, `sectionHeader`, `wordmark`) + Figtree (UI: `button`, `bodyStrong`, `body`,
  `bodySmall`, `label`, `metadata`, `caption`, `overline`). The TTFs live in `assets/fonts/`
  (named after their PostScript names) and load in the root layout with expo-font `useFonts`
  (`src/theme/fonts.ts`); the launch animation covers the app until they're ready. Each weight is its own
  family: set `fontFamily`, never `fontWeight`. Native `@expo/ui` controls keep the system font.
- Spacing scale: xxs4 / xs8 / sm12 / md16 / ml20 / lg24 / xl32 / xxl48.
- Radii: xs8 / sm10 / md12 / card16 / lg20 / xl24 / xxl28. Pill radius is for filter chips and
  circular controls only; don't pill everything.

## Components

- `SongRow` is the universal song list item — don't make variants. Its options cover every
  list: `leading="index"` (albums number their tracks), `rightElement` (`SongDuration`,
  `DownloadStatus`), `isPlaying` (accent title + `EqBars`), `dimmed` (offline and not
  downloaded), `dense` + `secondaryColor` (the player's queue), and a visible ⋮ button that calls `onLongPress` (the song menu). It stays an RN row
  because it recycles inside `LazyList`.
- Every empty, error and loading state comes from `src/components/states/`: `StatePanel`
  (`EmptyState` / `ErrorState` wrap it) with the wave glyph — `broken` for failures, `flat` for
  nothing here, `wave` to invite, `download` for the Downloads screen's breathing mint badge —
  plus `InlineError` (one section failed), `OfflineBanner` +
  `formatAge`, and `Skeleton` (Skia shimmer; `songRowShapes`, `cardRowShapes`) instead of
  spinners where the layout is known. Copy and trigger conditions live on the design canvas's
  State matrix board. No state may leave a blank screen.
- Offline: `useOnline()` (`src/hooks/useOnline.ts`) reads TanStack's `onlineManager`, which
  `src/services/query/client.ts` feeds from `expo-network` (UI never imports it). Offline pauses
  queries and reconnecting refetches.
- `playerStore.playbackError` is set when nitro stops with reason `error` (passed through
  `subscribePlayback`'s `onStateChange(state, reason)`); it drives "Couldn't play this song"
  (`FailedCard`, rendered by `NowPlaying` above the artwork canvas, which covers the whole player).
- Loops check `useMotionAllowed()` (system reduce-motion or the app setting).
- `SongActionSheet` is the universal song context menu — reuse everywhere (every song row
  long-presses into it). Wire its `onAddToPlaylist` to open `AddToPlaylistSheet` on any screen
  that shows it.
- `AddToPlaylistSheet` takes `songs`: one from the song menu, or a whole album/playlist from the
  header's add-all button (`OutlinedIconButton`, beside Play All), with `suggestedName` prefilling
  New Playlist. `addSongsToPlaylist` skips songs the playlist already has; the sheet marks
  playlists that have them all (✓) and confirms with `showToast` ("Added 20 songs to X · View").
- `showToast(message, action?)` (`src/components/Toast.tsx`) is the app's confirmation toast,
  mounted once in the root layout and placed above the mini player.
- `SheetModal` is the universal bottom-sheet base — build every sheet on it.
- `NowPlaying` (`src/components/now-playing/`) is the mini player AND the full player — one
  surface in the root layout above every screen, not a route. A single `progress` shared value
  (0 = mini, 1 = full) morphs it: the container grows from the floating bar to full screen, the
  artwork canvas moves/scales from `MiniBar`'s thumbnail slot to `FullPlayer`'s hero slot, and the
  full chrome is revealed by the growing clip. Tap/swipe up expands; swipe down, the chevron,
  Android back, or any navigation collapses. Lyrics and queue are panels inside the expanded
  player (they replace the artwork), not routes. Never add a `/player` route.
- In the expanded player a swipe up that starts on the artwork reveals the lyrics, tracking the
  finger (`reveal` shared value: the artwork lifts/shrinks/fades, the panel slides in); the
  "Your Queue" text opens the queue the same way; a × closes either. A Pan's `onStart` reports
  `translationY` 0, so a drag on the artwork picks lyrics vs collapse on its first `onUpdate`.
  Shuffle and repeat sit right of the song title, the heart left of it.
- The collapsed bar's position comes from `useMiniPlayerPlacement` (above the native tab bar on
  tab screens, above the safe area on pushed screens — there's no JS API for the tab-bar height,
  so it's iOS 49 / Android 80 dp). Scrolling screens add `useMiniPlayerInset()` to their bottom
  padding so the bar never covers the last rows — tab screens pass `useMiniPlayerInset(true)`
  (it doesn't read the current route, which would re-render every mounted screen per navigation).
- Write Reanimated shared values with `.set()`/`.get()` in callbacks and gestures — React
  Compiler rejects `.value =` assignments outside effects.

## Playback model (nitro-player)

- Playback is playlist-based. "Play these songs now" goes through `src/services/player` `playNow(songs, startIndex)` which manages a dedicated `__nowplaying__` queue playlist. That reserved playlist is filtered out of user-facing lists in `getAllPlaylists()`.
  Changing it takes several native calls, so `playNow`, `loadSessionQueue`, `playNext`,
  `addToUpNext` and `replaceUpcoming` run one after another (`inOrder` in `nitroPlayer.ts`): two at
  once (quick taps, a Listen Together load and queue mirror) deleted the playlist the other was
  loading ("Invalid playlist or index").
- User playlists are persisted natively via `PlayerQueue` (see `src/services/player/playerQueue.ts`).
- Temp queue: play-next = LIFO, up-next = FIFO. Live queue via `useQueue()` (`src/services/player/queue.ts`);
  its `fromYou` counts the temp songs, which sit right after the current one (the queue panel's
  "Next from you"). The song menu's Play Next / Add to Queue fill it.
- Shuffle is nitro-player's native `PlayerQueue.shufflePlaylist` (needs ≥ 1.7.0-alpha.5), via
  `shuffleUpcoming()`: the current track moves first and keeps playing, every other track is
  shuffled behind it. Shuffle is a mode — while it's on, `playNow` shuffles new lists the same way.
- A list's Shuffle button calls `shuffleSongs(list)` (`src/hooks/usePlayer.ts`), which turns shuffle
  on (the player's toggle and a list header's Shuffle show it): when the playing
  song is in the list it keeps playing and `replaceUpcoming` swaps everything else in the
  now-playing queue for the rest of the list, shuffled (no reload, so no restart); otherwise the
  list starts shuffled.
- Equalizer settings apply through `src/services/player/equalizer.ts` (`setEqualizerEnabled`, `applyEqualizerPreset`); persisted EQ re-applies on player setup.
- The last session survives restarts. nitro-player saves the `__nowplaying__` playlist natively;
  `usePlayerBridge` saves the rest to MMKV `playback_session` (`src/services/storage/session.ts`:
  track id, position every progress tick, shuffle, repeat) through a `playerStore` subscription. On
  launch `restoreNowPlaying` loads that playlist at the track, paused, and seeks (a track within 5 s
  of its end starts over). If the player already has a track — the JS restarted (reload, OTA)
  while it kept playing — it adopts that one instead. Loading prepares ExoPlayer, which buffers the
  stream from the saved position on every cold start.
- nitro's `TrackPlayer.play()` is a bare `exo.play()`, a no-op when ExoPlayer is idle (after three
  failed loads in a row with nothing playing, nitro stops retrying) or ended — Play looked dead
  until another song was picked. The service's `play()` reloads a `stopped` track where it stopped
  (`loadNowPlayingAt`, shared with the restore) before playing; that drops play-next/up-next.
- nitro-player (≤ 1.7.0-alpha.6) saves Android playlist artwork as its variant's `toString()`,
  `Second(value=<url>)`, nested once per save, so every track read back from disk (restored queue,
  user playlists) carries it. `trackToSong` unwraps it; the native side (media notification) still
  gets the bad URL until nitro-player's `PlaylistManager.saveToFile` writes `asSecondOrNull()`.
- Player state reaches the UI through `src/hooks/usePlayer.ts` (bridges nitro-player events → `playerStore`).
  Position ticks every second, so `usePlayer()` deliberately omits it — otherwise every screen
  using it re-renders each second while music plays. Read it with `usePlaybackProgress()` in the
  smallest component that shows it (`FullPlayer`'s `ProgressRow`), or drive a shared value from
  `usePlayerStore.subscribe` (`MiniBar`'s progress line). `usePlayer()` also re-renders on every
  track and play/pause change, so screens that only start playback import `playSongs`, and rows
  that highlight the current song use `useCurrentSongId()`.
- Requires a dev build (`npx expo run:ios` / `run:android`). Won't play in Expo Go or web.

## Listen Together (synced playback, serverless)

- Phones on the same Wi-Fi play in sync, no server. The host's player is the source of truth;
  guests follow it and request songs (the song menu shows Request instead of Play Now / Next /
  Queue). Guests can't steer playback: `followingHost()` (`src/hooks/usePlayer.ts`) blocks
  transport controls, `playSongs` and `shuffleSongs` (every list, the queue) with a toast. Opened from the full player's Together
  pill (`src/components/listen-together/ListenTogetherSheet.tsx`); joins also come from
  `tunehub://join?h=&p=&t=&n=` (`src/app/join.tsx`, built by `inviteLink`).
- Native transport (`src/modules/listen-together/`, inline module): TCP with newline-delimited
  JSON, Bonjour/NSD `_tunehub._tcp` (TXT: v, id, name, role, n, a, p), and clock sync done
  natively (`#ping` / `#pong` lines answered on the socket thread; the guest keeps the lowest
  round-trip of the last 8 and reports `onClock`). Guests' lines reach the host as `onMessage`
  (`peerId`), the host's reach the guest as `onHostMessage`; `onDisconnected` means an open
  connection to the host dropped (never a failed connect). Expected outcomes are values, not
  errors: `scanCode` returns a `kind` (text / typeCode / cameraDenied) or null, and
  `startLocalHotspot` null without permission. `startServer()` is idempotent and is the truth
  for the port; JS never caches it. `kick` / `stopServer` close after queued writes flush, so a
  parting `ended` still arrives. iOS needs `NSLocalNetworkUsageDescription` + `NSBonjourServices`
  (`app.json` `ios.infoPlist`).
- Layout, by feature in each of the three folders. The module: `ListenTogetherModule`, its
  events and errors and `listenTogether.ts` at the root, then `clock/`, `session/` (socket
  transport), `discovery/`, `files/`, `scanner/`, `hotspot/` — Kotlin and Swift side by side, every
  Kotlin file in package `com.anonymous.tunehub.modules` (autolinking scans the folder recursively
  and takes the package from the file; Xcode syncs `src/modules` recursively). The service: `index.ts`
  (the only entry for the rest of the app; it wires the native events once, at import),
  `session/` (host, guest, handoff, `hostLink`, `sync`, `hostFiles`), `joining/` (invite,
  presence, hotspot), `shared/` (protocol, config, identity, events). The UI:
  `ListenTogetherSheet.tsx`, then one folder per sheet view (`idle/`, `join/`, `host/`, `guest/`,
  `hotspot/`, `problems/`) and `shared/` for what several use (rows, avatar, QR code, styles).
- Only `src/services/listen-together/` imports the module, through `listenTogether()` (throws in
  builds without it; `listenTogetherAvailable` hides the feature there): `shared/protocol.ts`
  (messages, validation), `session/host.ts` (state on every change + 2 s heartbeat, admission,
  requests; owns its end, a takeover included, and emits a new invite when the token resets),
  `session/hostLink.ts` (the connection to a host: whoever connects — a guest, or a device moving
  its playback — gets its lines, its close and the clock, through a link only it can send on or
  close), `session/guest.ts` (one session object per join, so work left over from an ended one
  stops; `joinSession` resolves to how the join turned out; follows snapshots — see Sync below; mirrors the host's queue — on welcome, on every `queue`, and
  after skipping to a queued song — then checks it: songs it queued before joining (nitro can't
  clear its temporary queue) make it reload the host's queue at the same spot, so Up next is the
  host's on every phone; ends as `unreachable` without an answer in 6 s; a dropped connection or
  6 s without a host message (three heartbeats) starts a 10 s silent reconnect with the saved
  token — the music plays on and it says "Back with X" — before ending as `lost`, whose toast
  offers Rejoin), `joining/presence.ts`, `joining/invite.ts`. It reports through
  `subscribeSession` events; `useListenTogetherBridge` (root layout) feeds `sessionStore`, shows
  the toasts, syncs settings (`syncOffsetMs`, `deviceName`, `visibleNearby`,
  `autoAcceptRequests`). Native state a reload or OTA restart left behind is cleared once
  (`resetListenTogether`) before anything starts a session: a link that opened the app runs before
  the root layout's effects.
- Sync (`session/sync.ts`, driven by the guest's passes, measured with the lab, below): every pass compares the guest's position
  with the host's snapshot extrapolated on the synced clock. Past 250 ms it seeks. Under that,
  Android nudges the speed 1% per 10 ms (≤ 3%) from 6 ms until within 2 ms; iOS never changes the
  speed — every `rate` change sets AVPlayer back 15–35 ms (`speedChangeSlips` in the player
  service) — so it seeks once it's past 15 ms on two passes in a row, then up to 3 refinement seeks
  while past 8 ms (a streamed song's seeks scatter about that much). Passes skip the 500 ms after a
  seek (a half-done seek taught the lead wrong values), and the seek lead learns the first miss
  whole, later ones 60%. `getPositionSample` takes the tightest of up to 3 reads (Android's native
  call takes 8–20 ms, sometimes far longer) and never returns `NaN` (iOS's position once the queue
  has ended, which made every guest drop). Results on simulators sharing the Mac's clock: iOS
  guests 1–14 ms true error, Android drift ±3–5 ms, clock offset error 0.02–0.06 ms, guests follow
  a host's pause / seek / skip 20–50 ms after the host's own player does.
- Offline party: the host serves its downloads (and files it fetched as a guest) on a second
  port (`FileServer`: `GET <key> <songId>` → `OK <length>` + bytes, or `NO`; the key comes in
  `welcome.files`). A guest without the song downloaded fetches the host's copy (`FileFetcher`
  into `Caches/listen-together/<id>.m4a`, `.part` until whole) before loading it, showing
  "Getting song from X's phone…" (`sessionStore.fetching`; the player shows that song, a bar in
  place of the seek bar and a ring around play), and prefetches the next one, then re-mirrors the
  queue so it plays the file. Snapshots say whether the host has the song (`hostHasFile`) and
  `welcome` / `queue` list the upcoming ones it has (`withFiles`), so guests only ask for those:
  asking for a streamed song cost a round trip at every track change (`session/hostFiles.ts`). Only
  the now-playing queue plays these files (`sessionFiles.ts` → `songToTrack(song, localUri)`);
  `clearFetchedFiles` keeps those the queue still holds, on disk and in that map (on join, leave
  and app start). A guest that takes over keeps them, and serves them as the host.
- Errors in the sheet (`SessionProblem`): a version end shows `VersionMismatch` (Check for
  updates opens Settings › About); on iOS a browser waiting with `kDNSServiceErr_PolicyDenied`
  (`onLocalNetwork`) shows `LocalNetworkOff`, which clears itself once the browser turns ready
  (the sheet browses while open). The simulator doesn't enforce Local Network access: set
  `sessionStore.localNetworkDenied` with the sheet open to see it. `welcome` carries the token, so
  a guest let in from Nearby reconnects and rejoins without asking; the host drops a phone's old
  connection when it says hello again, and lets a phone it let in back without asking, even after
  Reset code.
- Play here instead (a guest): with others listening it starts hosting and sends `takeOver`
  with its port and token; the host sends the others `migrate` (they reconnect without stopping
  the music, re-learning the clock), then stops hosting and pauses. Alone, the guest just keeps
  playing. Copy names a host by `hostOwner` ("Riya" for "Riya's iPhone", "the host" before it
  has said), never by its raw device name; copy that might lack a name doesn't open with it.
- Android's NSD resolves a service's TXT record once, when found. From Android 14 `ServiceBrowser`
  watches each service (`registerServiceInfoCallback`), so a host that ends or a new listener
  count updates Nearby; before that it resolves every known service again each 15 s. The
  emulator behind NAT doesn't hear the Mac's announcements, so test updates with its own service.
- `subscribePlayback` (`src/services/player/events.ts`) fans nitro's events out to every
  subscriber (the player bridge, the host); each nitro registration adds a native listener that
  can't be removed, so register once there.
- Joining: Nearby (asks the host), the invite link / QR code (`inviteLink`, drawn by
  `QrCode` with Skia), a typed join code (`joinCode` / `parseJoinCode`: Crockford base32 of the
  host's last two address parts and its 19-bit token, `K7Q·2MX`; the guest supplies the first two
  parts from its own address; 11 characters with the port when the host couldn't get
  `SESSION_PORT` 47474) and Rejoin (the last session, an hour after leaving). The sheet's views
  follow the canvas's Listen Together boards; on iOS the sheet opens at half height and drags up.
- Testing on one Mac: two iOS simulators share the Mac's network (Bonjour works). The Android
  emulator is behind NAT: it reaches an iOS host at `10.0.2.2:<port>` (not the Mac's LAN IP —
  its NAT fakes the handshake and drops the data), and an Android host is reached with
  `adb forward tcp:<port> tcp:<port>` plus `h=127.0.0.1`. A freshly installed simulator app may not
  reach the Mac's LAN address (no Local Network access yet): simulator guests use `127.0.0.1`.
  Fast Refresh of these services resets their module state mid-session; reload both apps before
  judging a session.
- Sync lab: `tunehub://lab?do=…` deep links
  (`src/app/lab.tsx` → `src/services/lab`) drive the app, and it writes `[lab]` lines to the system
  log natively (`writeSystemLog`, logcat tag `TuneHubLab`), so dev and release builds test the same
  way. On in dev builds; release only with `EXPO_PUBLIC_SYNC_LAB=1`. Commands: `probe` (`ms`),
  `host` (`song=history:N|clicks`, `at`), `join` (`h`, `p`, `t`), `leave`, `end`, `play`, `pause`,
  `seek` (`s`), `next`, `prev`, `playhere`, `request`, `volume`, `speed`, `name`, `offset`. Send them
  with `xcrun simctl openurl` / `adb shell am start -d`, read `[lab]` lines from `log stream` /
  `adb logcat -s TuneHubLab`. iOS simulators share the Mac's clock, so their samples give true
  sync error; the first lab link per iOS install asks "Open in tunehub?".

## Downloads (offline songs)

- `expo-file-system` (not RNFS). Files live in `Documents/downloads/<songId>.m4a`; transfers write
  `<songId>.part` and are renamed on completion, so a song file only exists complete. Max 2 at once.
- Disk is the source of truth for "is it downloaded": `songToTrack` plays `localSongUri(id)` when the
  file exists, else `streamUrl`, and stashes the remote `streamUrl` in `extraPayload` so songs read
  back from the player (history, likes) never persist a `file://` URL.
- `downloadStore` (MMKV key `downloads`) is UI state: status/progress plus the `Song` snapshot for
  the Downloads screen. `src/hooks/useDownloads.ts` drives it (`downloadSong`, `removeDownload`,
  `removeAllDownloads`); `useDownloadsBridge()` in the root layout restarts unfinished downloads
  and drops records whose file is gone.
- Downloads start from `SongActionSheet` (one song, `single: true`) or `DownloadAllButton` (albums
  and playlists: download all → progress `n/total`, tap to stop → all done, tap to remove).
  `DownloadAllButton` saves a `DownloadCollection` (MMKV key `download_collections`, id
  `album:` / `playlist:` / `library:` + source id) listing its song ids.
- A song file is shared: removing or stopping a collection only deletes songs that aren't
  `single` and aren't in another collection; removing a song deletes it from every collection.
- `/downloads` (Library → Downloads) groups by collection — collapsible headers (long-press to
  remove) — then a "Songs" section for single downloads.

## OTA updates & releases

- JS-only updates via `react-native-nitro-ota`, hosted as assets on the binary's own GitHub release
  (`v<version>`): `ota-<platform>.json` manifest + zip (+ bsdiff patches). `useOtaUpdates()` (root
  layout, release builds only) confirms the running bundle and downloads newer ones;
  `UpdateToast` shows progress and offers a restart; Settings → About shows the running bundle.
- OTAs target the binary's version (`expo-application` `nativeApplicationVersion`), so a bundle
  never runs on native code it wasn't built for. Native changes (new modules, config) need a new
  binary release; only ship JS-only changes as OTA.
- New binaries: `UpdateAvailableSheet` (root layout) checks GitHub's latest release 3s after launch
  and offers it when newer than the installed app; Not Now / swipe-away skips that version (MMKV
  `update_skipped_version`), a later release prompts again.
- `yarn release` (release-it, needs `GITHUB_TOKEN`): conventional changelog, bump, then the
  `after:bump` hooks — `scripts/sync-versions.js` copies the version into `app.json`,
  `android/app/build.gradle` and `ios/tunehub/Info.plist` (and bumps the build number),
  `yarn build-android` builds per-ABI release APKs (`tunehub-<abi>-v<version>.apk`, signed with
  the debug keystore) and `yarn build-ios` an unsigned sideload `.ipa` — then commits, tags
  `v<version>` and creates the GitHub release with the APKs and IPA attached. JS-only updates for
  that binary: `yarn ota` (`scripts/publish-ota.sh`; `GITHUB_TOKEN` from the environment or
  `.env`). It refuses to publish when any installed package with native code (`android/`, `ios/` or
  a root `.podspec`) isn't a version the `v<version>` tag's lockfile lists (`yarn.lock`;
  `package-lock.json` for v1.2.1 and older) — that bundle would run on native code it wasn't built
  for. Yarn only: `yarn.lock` is the one lockfile (`package-lock.json` is gitignored; npm would also
  ignore `resolutions`). Never delete it: a reinstall without it moves every native module to the
  newest version its range allows (`^1.7.0-alpha.5` → 1.7.0).
- Android release builds run R8 + resource shrinking (`android/gradle.properties`); after adding a
  native module, smoke-test a release APK (launch, play, download) for stripped classes. Native
  code is built for ARM only (`reactNativeArchitectures`); x86 emulators need
  `-PreactNativeArchitectures=x86_64`.
- `react-native-nitro-player` ≥ 1.11.1 publishes its `android/consumer-rules.pro` (Google Cast
  options provider + a Room keep rule), so the old `patches/react-native-nitro-player+*.patch` that
  restored it is gone; `postinstall` (patch-package) stays for future patches.
- nitro-ota's native hooks come from its Expo plugin (in `app.json`), which prebuild applies: `MainApplication.kt` passes `jsBundleFilePath =
getStoredBundlePath(applicationContext)`, `AppDelegate.swift` returns
  `NitroOtaBundleManager.shared.getStoredBundlePath()` in release, and the Podfile adds
  `pod "NitroOtaBundleManager"`.
- nitro-ota (≤ 0.14.1) pins `react-native-nitro-modules` to exactly `0.35.1`, but RN 0.88 on iOS
  needs ≥ 0.36.2 (it only calls `installJSIBindingsWithRuntime:callInvoker:`; 0.35.x crashes at launch
  with "installJSIBindingsWithRuntime: was not called"). `package.json` `resolutions` forces 0.37.2
  onto nitro-ota (keep it equal to the `react-native-nitro-modules` dependency); drop it once
  nitro-ota supports it. Test OTA in a release build after changing Nitro. `resolutions` also pins
  `react-dom` to React's version (it's only an optional peer).
- `npx expo prebuild` regenerates `android/` (it may clear the whole folder) and `ios/`, so
  native setup must live in config plugins, not hand edits. `plugins/withAndroidReleaseConfig.js`
  (in `app.json`) re-applies the Android release setup on every prebuild: ABI `splits` + release
  APK naming in `app/build.gradle`, `android.enableMinifyInReleaseBuilds` /
  `enableShrinkResourcesInReleaseBuilds` and ARM-only `reactNativeArchitectures` in
  `gradle.properties`, and the Room + Nitro keep rules in `app/proguard-rules.pro` (without them a
  release build crashes at launch). Each block sits between `@generated` markers, so reruns replace
  it in place. nitro-ota's plugin regenerates its own native hooks. Clearing `android/` deletes the
  gitignored `android/local.properties` — recreate it (`sdk.dir=…`). Run `pod install` with
  `LANG=en_US.UTF-8`; codegen output lives in `ios/build/generated`, so don't delete `ios/build`
  without re-running `pod install`. Never run an iOS prebuild with `--no-install`: it strips the
  CocoaPods integration (Podfile.lock, the workspace, the Pods entries in `project.pbxproj`) and
  `PrivacyInfo.xcprivacy`.
- App icon ("the Night Raga wave"): SVG sources in `assets/icon-source/` (1024², colours from
  `colors.ts`), rendered to PNG with headless Chrome (`--default-background-color=00000000
--window-size=1024,1024 --screenshot`). They feed `assets/expo.icon` (glyph + background layers),
  the Android adaptive foreground (glyph at 0.78, inside the safe zone), background and monochrome,
  and `icon.png`. Icon changes need a prebuild + rebuild.
- Launch animation (`src/modules/launch-animation/`, an Expo inline module: `app.json`
  `experiments.inlineModules`): the icon's wave draws itself natively from the first frame, before
  the JS bundle loads — rests outward, then the wave, then it zooms toward the viewer as it fades.
  No Lottie or Skia (Skia can't draw before JS runs). iOS: `CAShapeLayer` `strokeEnd` animations,
  played by the render server. Android: `LaunchAnimationRenderer` draws `Path` trims on its own
  thread into a `SurfaceView` with a software canvas (a hardware one can crash tearing the surface
  down). Both stay smooth while React Native mounts on the main thread. `plugins/withLaunchAnimation.js`
  shows it from `MainActivity.onPostCreate` (then hides the system splash) and `SceneDelegate`,
  writing the colours `app.config.ts` passes from `palette` into those calls. The native splash
  image is blank (`splash-blank.png`) so the launch screen matches its empty first frame; don't put
  a logo back. The root layout's `useFinishLaunchAnimation(ready)` lets it leave (after a 0.95 s
  play; JS also finishes it 2.75 s after the first render, and it leaves by itself 8 s after
  playing if JS never does). Android leaves at the window's next draw after `finish()`
  (`LaunchAnimationOverlay.afterNextDraw`): Fabric mounts in that frame's callbacks, so the app is
  under it; leaving at once faded it over an empty window. It needs a binary release; `launchAnimation.ts` uses `requireOptionalNativeModule` so
  an OTA on an older binary just has no animation.
- The SDK 58 binary must ship as a new version: OTAs on `v1.1.0` are SDK 57 bundles, and a
  1.1.0 binary on SDK 58 would download them.

## Animations & atmosphere

- `react-native-reanimated` (v4) only. Never `Animated` from RN core.
- Fire-and-forget animation uses Reanimated CSS animations / transitions (`animationName`
  keyframes at module level, `transitionProperty` + `transitionDuration`): loops like `EqBars`, a
  colour change per track like `MiniBar`'s tint. They run on the UI thread with no per-frame JS.
  Shared values (`withTiming` / `withRepeat`) only for gesture-driven or interruptible motion
  (the NowPlaying morph, lyrics reveal), values Skia reads (shader uniforms, paths, gradients), or
  per-second updates that mustn't re-render React (the mini bar progress line). Omit
  `animationName` when `useMotionAllowed()` is false.
- Spring configs from `@/theme` `springs` (default `springs.smooth`). Timing from `timings`.
- Dynamic artwork atmosphere: `src/hooks/useArtworkColors.ts` extracts a four-color palette
  with Skia (decode → 24×24 CPU surface via `Skia.Surface.MakeRaster` → bucket the pixels), cached per URL. The mini bar tints
  toward it; the expanded player renders `PlayerBackdrop` (Skia): palette blobs drifting over the
  dark base, crossfading between tracks. Keep it cheap — it's on screen whenever the player is
  open: one runtime shader draws all four soft blobs (no circle nodes, no blur layer), on a
  quarter-resolution canvas scaled up 4×, advanced only 24×/s by a `useFrameCallback`. The old
  version (four animated circles + full-screen blur at 60 fps) cost ~90% of a core on the
  emulator; this one ~11%, static ~3%. A JS `setInterval` clock costs more (~25%), not less.
  `AtmosphereGlow` (page headers, Home) follows the same rule: quarter resolution, drift advanced
  `motion.drift.fps` times a second. At full resolution and 60 fps it cost Home ~64% of an
  emulator core playing or not; now ~9% paused. Anything drawn every frame should be measured
  (per-thread CPU over a window: `/proc/<pid>/task/*/stat` on the device).
- Covers for the player go through `src/hooks/useArtworkImage.ts` (`loadArtworkImage` /
  `useArtworkImage`): one download + decode per URL shared by `ArtworkTransition` and
  `useArtworkColors`, and `usePlayerBridge` prefetches the up-next cover on every track change.
- Vertical song lists (album, JioSaavn playlist, your playlist, liked songs, history, an artist's
  songs, downloads — its sections flattened into header and row entries) use
  `LazyList` (`src/components/native/lazy-list/`): Compose `LazyColumn.Items` / SwiftUI
  `LazyVStack.ForEach` recycle rows natively, each `SongRow` hosted in an
  `RNHostView matchContents={{ vertical: true }}`; `header` scrolls with the rows, `bottomInset`
  pads the end. `overscanCount` is 25: at the default 10, rows were bound mid-fling and frames
  dropped (p90 27 ms vs 18 ms). Measured on Android vs FlatList (50 songs): opens faster
  (35.6 vs 52.7 ms of React work) with the same scroll frames, but recycling re-renders rows as
  they enter, ~6× the React work while scrolling. No JS scroll events, so no `EdgeFade`. Keys go
  through `uniqueKeys` (native lazy lists throw on a repeated key, and a playlist can hold the same
  song twice). Fast Refresh doesn't update content inside `header`; reload the app to see it.
  `footer` renders after the rows. There's no scroll callback, so `onEndReached` fires when the
  recycler mounts the last row (`EndReached`), i.e. once the end is within the overscan window.
- `/artist/[id]/songs` ("See all songs") pages through `getArtistSongs` (`useArtistSongs`): pages
  start at 0, vary in size and the reported total overshoots, so `getNextPageParam` stops at a page
  that adds no new songs and `select` dedupes; a failed page shows a retry footer and blocks
  further loads until tapped. Pushed with the artist `name` param for its title.
- Pushed screens use the native stack header, back button included (no custom `headerLeft`). The
  root `Stack` sets the shared look (centred title, `displayBold` 20, text tint, no shadow);
  `_layout.tsx` gives bar screens `BAR_HEADER` and hero screens `TRANSPARENT_HEADER`
  (`src/components/navigation/headers.ts`). Header actions are native `Stack.Toolbar` buttons
  (`placement="right"`, the main one `variant="prominent"`), with icons from `useHeaderIcon`
  (an SF Symbol on iOS, the Material Symbol as an image on Android, which takes no names); a toggle
  shows its state with `selected` (iOS) and an accent `tintColor`, as the player's shuffle does.
  Only the tab roots draw their own large titles.
- `BAR_HEADER` is the native header as each platform draws it: solid on Android; on iOS clear over
  the content, which blurs softly as it scrolls under (iOS 26's scroll edge effect,
  `scrollEdgeEffects: { top: 'soft' }`; a titled bar defaults to a hard edge and a line). No
  `headerBlurEffect` with it: RNScreens warns the two overlap. Content starts below the bar with
  `useHeaderInset()` (the header's height on iOS, 0 on Android) where a list draws under the top
  (`LazyList`, RN lists); the native grouped `List` keeps clear by itself. SwiftUI scroll views
  (`LazyList`, `ThemedList`) set `scrollEdgeEffectStyle('soft', 'top')` themselves: the header's
  option doesn't reach them.
- Screens with a transparent header over a hero (album, playlist, artist) keep `title: ''` — the
  name is already in the hero, and a header title overlaps the artwork.
- The queue panel is a `FlatList` (it lives inside the player, under no header): `SongRow` has a
  fixed height (`SONG_ROW_HEIGHT`); spread `SONG_LIST_WINDOW` on them, and add
  `getItemLayout={songRowLayout}` when the list has no `ListHeaderComponent`.
- `expo-image` defaults to a disk-only cache; `Artwork`/`ArtworkCard` use `cachePolicy="memory-disk"`.
- A Skia canvas whose values never change after mount can stay blank on Android (static
  `StateGlyph`s did). Start shared values a hair off their resting value so the mount effect
  changes them (`StateGlyph` pulse, `Skeleton` sweep, `AtmosphereGlow` drift under reduced motion).
  After a JS reload (double R, Metro reload) Skia canvases can stay blank — newly mounted ones on
  Android, the player's artwork and backdrop on iOS. Dev only: cold-restart the app before judging
  any Skia visual.
- Skia is `react-native-skia` (v3, Graphite backend) — the renamed successor of
  `@shopify/react-native-skia`; never install the old package. Skia `color` props need hex
  strings (`hexColors`), not RN `ColorValue`. Drive Skia props with Reanimated shared/derived
  values directly (no React re-renders per frame).
- Track changes in the player dissolve the artwork with a runtime shader
  (`src/components/ArtworkTransition.tsx`); it starts only after the new image decodes.
- Gate non-essential animation/atmosphere on `useSettingsStore(s => s.reducedMotion)` and
  `useSettingsStore(s => s.dynamicAtmosphere)`.

## React Compiler & profiling

- React Compiler memoizes every component and hook, so don't add `useCallback`/`useMemo`; keep them
  only where the value is an effect dependency (or `useFocusEffect`'s callback), as a guard.
- The compiler silently skips a whole component it can't handle, leaving it unmemoized: a
  `try … finally` (use `.then`/`.catch`, or code after `try/catch`), or a zustand store referenced
  as a value in the component body (`usePlayerStore.getState()` — anything named `use…` counts as
  a hook; put the read in a helper like `getPlayedFraction`). `npx eslint` doesn't report these.
- Screens get remote data from the TanStack Query hooks (see Remote data), not from effects with
  local loading state; Retry is the query's `refetch`.
- `src/perf/perfHarness.tsx` (debug builds only): React `<Profiler>`s on every root route
  (`perfScreenLayout`), the tabs (`profiled()`) and the player parts, logged as `[perf]` lines
  (`adb logcat -d | grep "\[perf\]"`). `yarn perf` logs each 2 s window while you use the app;
  `yarn perf:player` plays a scripted player session (mini / full / paused / next track /
  lyrics / queue, 10 s each); `yarn perf:tour` opens almost every screen in turn with music
  playing (open 5 s, then idle 3 s, which should log nothing). The env var is inlined at bundle
  time, so these start their own Metro with `--clear`.

## Audio quality

- Default `320kbps`, fallback chain `320 → 160 → 96`.
- User setting in `settingsStore.audioQuality`. Pass it into music service calls; the adapter applies it when building `Song.streamUrl`.

## Commands

- `yarn start` — Metro. `yarn ios` / `yarn android` — dev client. `yarn lint`.
- Typecheck: `npx tsc --noEmit`.
- `yarn release` — new binary version. `yarn ota` — publish a JS-only update for it.
