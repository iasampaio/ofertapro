import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';

interface SkeletonLoaderProps {
  variant?: 'card' | 'story';
  count?: number;
}

export function SkeletonLoader({
  variant = 'card',
  count = 4,
}: SkeletonLoaderProps) {
  const { colors, isDark } = useTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const shimmerBg = isDark ? '#27203B' : '#EDE9FE';

  if (variant === 'story') {
    return (
      <View style={styles.storyWrap}>
        <Animated.View
          style={[
            styles.storyBox,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: pulse,
            },
          ]}
        >
          <View style={[styles.storyImg, { backgroundColor: shimmerBg }]} />
          <View style={[styles.lineWide, { backgroundColor: shimmerBg }]} />
          <View style={[styles.lineShort, { backgroundColor: shimmerBg }]} />
          <View style={[styles.storyBtn, { backgroundColor: shimmerBg }]} />
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={{ gap: 12, paddingTop: 4 }}>
      {Array.from({ length: count }).map((_, i) => (
        <Animated.View
          key={i}
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: pulse,
            },
          ]}
        >
          <View style={styles.row}>
            <View style={[styles.thumb, { backgroundColor: shimmerBg }]} />
            <View style={{ flex: 1, gap: 8 }}>
              <View style={[styles.badge, { backgroundColor: shimmerBg }]} />
              <View style={[styles.lineWide, { backgroundColor: shimmerBg }]} />
              <View style={[styles.lineMed, { backgroundColor: shimmerBg }]} />
              <View style={[styles.price, { backgroundColor: shimmerBg }]} />
            </View>
          </View>
          <View style={[styles.btnRow, { backgroundColor: shimmerBg }]} />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  thumb: {
    width: 92,
    height: 92,
    borderRadius: 12,
  },
  badge: {
    width: 72,
    height: 16,
    borderRadius: 6,
  },
  lineWide: {
    width: '92%',
    height: 13,
    borderRadius: 6,
  },
  lineMed: {
    width: '70%',
    height: 13,
    borderRadius: 6,
  },
  lineShort: {
    width: '50%',
    height: 13,
    borderRadius: 6,
  },
  price: {
    width: 110,
    height: 22,
    borderRadius: 8,
    marginTop: 2,
  },
  btnRow: {
    height: 38,
    borderRadius: 11,
  },
  storyWrap: {
    alignItems: 'center',
    paddingTop: 6,
  },
  storyBox: {
    width: 265,
    height: 440,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  storyImg: {
    width: '100%',
    height: 210,
    borderRadius: 14,
  },
  storyBtn: {
    width: '100%',
    height: 42,
    borderRadius: 12,
  },
});
