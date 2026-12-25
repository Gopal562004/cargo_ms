import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useThemeStore } from '../store/themeStore';
import { RADII } from '../theme/colors';

export function SkeletonBox({
  width = '100%',
  height = 14,
  borderRadius = RADII.sm,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, mode } = useThemeStore();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: mode === 'dark' ? '#1f2f3d' : '#e2e8f0',
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

export function DocumentListSkeleton({ count = 4 }: { count?: number }) {
  const { colors } = useThemeStore();
  return (
    <View style={{ gap: 8 }}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.row}>
            <SkeletonBox width={36} height={36} borderRadius={RADII.sm} />
            <View style={{ flex: 1, gap: 6 }}>
              <SkeletonBox width="58%" height={13} />
              <SkeletonBox width="42%" height={10} />
            </View>
            <SkeletonBox width={56} height={20} borderRadius={RADII.xs} />
          </View>
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <SkeletonBox width={82} height={10} />
            <SkeletonBox width={64} height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function DashboardSkeleton() {
  const { colors } = useThemeStore();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[0, 1].map((k) => (
          <View
            key={k}
            style={[
              styles.kpiCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <SkeletonBox width="58%" height={10} />
              <SkeletonBox width={24} height={24} borderRadius={RADII.xs} />
            </View>
            <SkeletonBox width="45%" height={22} style={{ marginTop: 10 }} />
            <SkeletonBox width="62%" height={10} style={{ marginTop: 6 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[0, 1].map((k) => (
          <View
            key={k}
            style={[
              styles.kpiCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <SkeletonBox width="58%" height={10} />
              <SkeletonBox width={24} height={24} borderRadius={RADII.xs} />
            </View>
            <SkeletonBox width="45%" height={22} style={{ marginTop: 10 }} />
            <SkeletonBox width="62%" height={10} style={{ marginTop: 6 }} />
          </View>
        ))}
      </View>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border, gap: 10 },
        ]}
      >
        <SkeletonBox width="44%" height={13} />
        <SkeletonBox width="100%" height={92} borderRadius={RADII.sm} />
      </View>
    </View>
  );
}

export function UserListSkeleton({ count = 4 }: { count?: number }) {
  const { colors } = useThemeStore();
  return (
    <View style={{ gap: 10 }}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.row}>
            <SkeletonBox width={36} height={36} borderRadius={RADII.md} />
            <View style={{ flex: 1, gap: 6 }}>
              <SkeletonBox width="52%" height={13} />
              <SkeletonBox width="68%" height={10} />
            </View>
            <SkeletonBox width={54} height={20} borderRadius={RADII.xs} />
          </View>
          <View style={styles.rowBetween}>
            <SkeletonBox width="54%" height={10} />
            <SkeletonBox width={52} height={18} borderRadius={RADII.xs} />
          </View>
          <SkeletonBox width="62%" height={10} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
            <SkeletonBox width="48%" height={34} borderRadius={RADII.sm} />
            <SkeletonBox width="48%" height={34} borderRadius={RADII.sm} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 13,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
});
