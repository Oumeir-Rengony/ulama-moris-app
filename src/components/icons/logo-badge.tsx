import { Image } from 'expo-image';

// The Ulama Moris logo: the island, dome and minaret on a transparent background.
// A bitmap, the same in both themes. The asset is 1024 px square (it is also the source of the app icons).
const logoSource = require('@/assets/images/logo.png');

export function LogoBadge({ size = 40 }: { size?: number }) {
  return (
    <Image
      source={logoSource}
      contentFit="contain"
      style={{ width: size, height: size }}
      accessibilityRole="image"
      accessibilityLabel="Ulama Moris"
    />
  );
}
