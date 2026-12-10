import { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { spinner } from '@/components/Skeleton/tokens';
import { useThemeColors, type SemanticColor } from '@/theme/tokens';

type SpinnerProps = {
  size?: number;
  // For a spinner on a coloured button ("Try again" on bg-primary): the arc and its ring both take
  // this colour, with a stronger ring. Left out, the arc is primary on a faint fg ring, for the ground.
  color?: SemanticColor;
};

// One full turn of the arc.
const turnDurationMs = 900;

// Loading spinner: a faint ring with a quarter arc that turns at a steady speed.
//
// It keeps turning when the user asks for less motion (ReduceMotion.Never), as the system's own
// spinner does: a still arc would look frozen, and the turning is what says "still working".
// It is small and turns in place, without moving across the screen.
export function Spinner({ size = 18, color }: SpinnerProps) {
  const colors = useThemeColors();
  const rotationDeg = useSharedValue(0);

  useEffect(() => {
    const oneTurn = withTiming(360, {
      duration: turnDurationMs,
      easing: Easing.linear,
      reduceMotion: ReduceMotion.Never,
    });
    const foreverNotReversed = -1;
    rotationDeg.set(withRepeat(oneTurn, foreverNotReversed, false, undefined, ReduceMotion.Never));

    return () => {
      cancelAnimation(rotationDeg);
    };
  }, [rotationDeg]);

  const rotationStyle = useAnimatedStyle(() => {
    return { transform: [{ rotate: `${rotationDeg.get()}deg` }] };
  });

  let arcColor = colors.primary;
  let ringColor = colors.fg;
  let ringOpacity: number = spinner.trackOpacity;
  if (color !== undefined) {
    arcColor = colors[color];
    ringColor = colors[color];
    ringOpacity = spinner.onColorTrackOpacity;
  }

  return (
    <Animated.View pointerEvents="none" style={[{ width: size, height: size }, rotationStyle]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={9} stroke={ringColor} strokeOpacity={ringOpacity} strokeWidth={2.5} />
        <Path d="M12 3a9 9 0 0 1 9 9" stroke={arcColor} strokeWidth={2.5} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}
