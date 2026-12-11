import { useWindowDimensions, View } from 'react-native';

import { type SkeletonShape, Skeleton, songRowShapes } from '@/components/states/Skeleton';
import { radii, screenPadding, spacing } from '@/theme';
import { HERO_ART_SIZE } from './CollectionHeader';

type Props = {
  topInset: number;
  label: string;
  leading?: 'art' | 'index';
};

/** The collection hero and five rows, in their real sizes. */
export function CollectionSkeleton({ topInset, label, leading = 'art' }: Props) {
  const { width: window } = useWindowDimensions();
  const width = window - screenPadding * 2;
  const art = HERO_ART_SIZE;
  const rowsTop = art + 190;
  const shapes: SkeletonShape[] = [
    { x: (width - art) / 2, y: 0, w: art, h: art, r: radii.lg },
    { x: 0, y: art + 24, w: 190, h: 28, r: 8 },
    { x: 0, y: art + 64, w: 240, h: 14, r: 4 },
    { x: 0, y: art + 86, w: 200, h: 12, r: 4 },
    { x: 0, y: art + 116, w: 44, h: 44, r: 22 },
    { x: 52, y: art + 116, w: 44, h: 44, r: 22 },
    { x: width - 116, y: art + 114, w: 48, h: 48, r: 24 },
    { x: width - 60, y: art + 108, w: 60, h: 60, r: 30 },
    ...songRowShapes(5, width, rowsTop, leading),
  ];

  return (
    <View
      style={{ paddingTop: topInset + spacing.xxl + spacing.sm, paddingHorizontal: screenPadding }}
    >
      <Skeleton shapes={shapes} width={width} height={rowsTop + 5 * 64} label={label} />
    </View>
  );
}
