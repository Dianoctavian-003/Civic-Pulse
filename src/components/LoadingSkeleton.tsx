import React, { ReactNode, useEffect } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface LoadingSkeletonProps {
  children?: ReactNode;
  color: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const LoadingSkeleton = React.memo(function LoadingSkeleton({
  children,
  color,
  style,
  testID,
}: LoadingSkeletonProps) {
  const opacity = useSharedValue(0.45);
  const animatedStyle = useAnimatedStyle(
    () => ({ opacity: opacity.value }),
    []
  );

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.8, { duration: 900 }),
      -1,
      true
    );
    return () => {
      cancelAnimation(opacity);
    };
  }, [opacity]);

  return (
    <Animated.View
      testID={testID}
      style={[styles.container, { backgroundColor: color }, style, animatedStyle]}
    >
      {children}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
});
