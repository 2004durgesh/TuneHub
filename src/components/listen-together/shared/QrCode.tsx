import makeQr from 'qrcode-generator';
import { useEffect } from 'react';
import { useSharedValue } from 'react-native-reanimated';
import { Canvas, Group, Path, Skia } from 'react-native-skia';

type Props = { value: string; size: number; color: string };

/** A QR code of `value`, drawn by Skia as one path of square modules */
export function QrCode({ value, size, color }: Props) {
  const qr = makeQr(0, 'M');
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  // Whole pixels per module, so neighbouring squares meet without seams
  const cell = Math.floor(size / count);
  const builder = Skia.PathBuilder.Make();
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) builder.addRect(Skia.XYWHRect(col * cell, row * cell, cell, cell));
    }
  }
  const path = builder.build();
  // A canvas that never changes after mount can stay blank on Android; this changes once
  const opacity = useSharedValue(0.99);
  useEffect(() => {
    opacity.set(1);
  }, [opacity]);

  return (
    <Canvas style={{ width: cell * count, height: cell * count }}>
      <Group opacity={opacity}>
        <Path path={path} color={color} antiAlias={false} />
      </Group>
    </Canvas>
  );
}
