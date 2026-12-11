import { Host, LinearWavyProgressIndicator, Slider } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRef, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors, motion } from '@/theme';

export type SeekSliderProps = {
  /** Playback position, in seconds. */
  value: number;
  /** Track length, in seconds. */
  max: number;
  /** Fires once, when the user lets go of the thumb. */
  onSeek: (seconds: number) => void;
  /** The thumb position while dragging, then `null` on release — for showing the scrub time. */
  onScrub?: (seconds: number | null) => void;
  /** Waves the played part of the track while true (Android); flat when paused or buffering. */
  playing?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * The player's seek bar: seeks once on release instead of on every drag tick — universal Slider
 * hides the release event. This file is Android: Material 3 Slider whose track is Compose's
 * LinearWavyProgressIndicator (M3 Expressive). iOS is `SeekSlider.ios.tsx`.
 *
 * Compose keeps the thumb under the finger while dragging and ignores `value` until it changes
 * again; the track follows the drag through `drag`.
 */
export function SeekSlider({
  value,
  max,
  onSeek,
  onScrub,
  playing = false,
  style,
}: SeekSliderProps) {
  const target = useRef<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const length = Math.max(max, 1);
  const waving = playing && drag === null;

  return (
    <Host matchContents={{ vertical: true }} style={style} colorScheme="dark">
      <Slider
        value={value}
        min={0}
        max={length}
        onValueChange={(seconds) => {
          target.current = seconds;
          setDrag(seconds);
          onScrub?.(seconds);
        }}
        onValueChangeFinished={() => {
          const seconds = target.current;
          target.current = null;
          setDrag(null);
          onScrub?.(null);
          if (seconds !== null) onSeek(seconds);
        }}
        colors={{
          thumbColor: colors.paper,
          activeTrackColor: colors.paper,
          inactiveTrackColor: colors.track,
        }}
        modifiers={[fillMaxWidth()]}
      >
        <Slider.Track>
          <LinearWavyProgressIndicator
            progress={Math.min((drag ?? value) / length, 1)}
            color={colors.paper}
            trackColor={colors.track}
            amplitude={waving ? 1 : 0}
            wavelength={motion.wave.wavelength}
            waveSpeed={waving ? motion.wave.wavelength : 0}
            modifiers={[fillMaxWidth()]}
          />
        </Slider.Track>
      </Slider>
    </Host>
  );
}
