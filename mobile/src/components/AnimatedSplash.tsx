import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useThemeStore } from '../store/themeStore';
import { RADII } from '../theme/colors';
import { FONTS } from '../theme/typography';

const LOGO_IMAGE = require('../../assets/icon.png');

export function AnimatedSplash({
  ready = true,
  onFinish,
}: {
  ready?: boolean;
  onFinish: () => void;
}) {
  const { colors } = useThemeStore();

  const logoScale = useRef(new Animated.Value(0.68)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textTranslate = useRef(new Animated.Value(12)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const barWidth = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const introDone = useRef(false);
  const finished = useRef(false);

  const runExit = () => {
    if (finished.current) return;
    finished.current = true;
    Animated.timing(screenOpacity, {
      toValue: 0,
      duration: 240,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onFinish());
  };

  useEffect(() => {
    Animated.sequence([
      // 1. Software icon pop-in
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 70,
          useNativeDriver: true,
        }),
      ]),
      // 2. Wordmark slide-up + progress bar
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textTranslate, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(barWidth, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]).start(() => {
      introDone.current = true;
      if (ready) runExit();
    });
  }, []);

  useEffect(() => {
    if (ready && introDone.current) {
      runExit();
    }
  }, [ready]);

  const progressWidth = barWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        styles.overlay,
        {
          backgroundColor: colors.bg,
          opacity: screenOpacity,
        },
      ]}
    >
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }],
        }}
      >
        <Image source={LOGO_IMAGE} resizeMode="contain" style={styles.logo} />
      </Animated.View>

      <Animated.View
        style={[
          styles.wordmarkWrap,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslate }],
          },
        ]}
      >
        <Text style={[styles.brand, { color: colors.text }]}>
          Cargo<Text style={{ color: colors.primary }}>Hub</Text>
        </Text>
        <Text style={[styles.tagline, { color: colors.textMuted }]}>
          LOGISTICS OS
        </Text>

        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <Animated.View
            style={[
              styles.fill,
              {
                width: progressWidth,
                backgroundColor: colors.primary,
              },
            ]}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: RADII.lg,
  },
  wordmarkWrap: {
    alignItems: 'center',
  },
  brand: {
    fontFamily: FONTS.extrabold,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  tagline: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 1.8,
    marginTop: 2,
  },
  track: {
    width: 150,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 22,
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
