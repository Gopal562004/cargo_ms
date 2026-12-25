import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { RADII } from '../theme/colors';
import { FONTS } from '../theme/typography';

const LOGO_IMAGE = require('../../assets/icon.png');
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const CARGO_ORBIT_ICONS: Array<{
  icon: keyof typeof Ionicons.glyphMap;
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  delay: number;
  toneKey: 'info' | 'accent' | 'success' | 'warning';
}> = [
  { icon: 'airplane', top: 6, right: 6, delay: 120, toneKey: 'info' },
  { icon: 'cube', top: 10, left: 6, delay: 200, toneKey: 'warning' },
  { icon: 'boat', bottom: 8, left: 6, delay: 280, toneKey: 'accent' },
  { icon: 'receipt', bottom: 8, right: 8, delay: 360, toneKey: 'success' },
];

export function AnimatedSplash({
  ready = true,
  onFinish,
}: {
  ready?: boolean;
  onFinish: () => void;
}) {
  const { colors } = useThemeStore();

  const logoScale = useRef(new Animated.Value(0.72)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoTilt = useRef(new Animated.Value(0)).current;
  const tapScale = useRef(new Animated.Value(1)).current;
  const ringScale = useRef(new Animated.Value(0.85)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const textTranslate = useRef(new Animated.Value(10)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const barProgress = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const floatLoopVal = useRef(new Animated.Value(0)).current;
  const orbitAnims = useRef(
    CARGO_ORBIT_ICONS.map(() => new Animated.Value(0))
  ).current;

  const readyRef = useRef(ready);
  const introDoneRef = useRef(false);
  const exitingRef = useRef(false);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    readyRef.current = ready;
    if (ready && introDoneRef.current) {
      runExit();
    }
  }, [ready]);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const runExit = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    Animated.timing(screenOpacity, {
      toValue: 0,
      duration: 210,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => onFinishRef.current());
  };

  // Interactive bounce + ripple when user taps the CargoHub logo
  const handleLogoTap = () => {
    tapScale.setValue(0.88);
    ringScale.setValue(0.9);
    ringOpacity.setValue(0.45);
    Animated.parallel([
      Animated.spring(tapScale, {
        toValue: 1,
        friction: 4,
        tension: 120,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(ringScale, {
        toValue: 1.48,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(ringOpacity, {
        toValue: 0,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  };

  useEffect(() => {
    const safetyTimer = setTimeout(() => {
      runExit();
    }, 2400);

    // Gentle floating bobbing loop (GPU-only)
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatLoopVal, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatLoopVal, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    // Pulse ring loop
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(ringScale, {
            toValue: 1.38,
            duration: 980,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0,
            duration: 980,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]),
        Animated.parallel([
          Animated.timing(ringScale, {
            toValue: 0.9,
            duration: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.28,
            duration: 0,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]),
      ])
    );

    ringOpacity.setValue(0.28);
    bobLoop.start();
    pulseLoop.start();

    // Staggered freight icon pop-in
    const orbitPop = Animated.stagger(
      85,
      orbitAnims.map((anim) =>
        Animated.spring(anim, {
          toValue: 1,
          damping: 12,
          stiffness: 180,
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      )
    );

    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 85,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(logoTilt, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.back(1.6)),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.parallel([
        orbitPop,
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(textTranslate, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(barProgress, {
          toValue: 1,
          duration: 720,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    ]).start(() => {
      introDoneRef.current = true;
      if (readyRef.current) {
        clearTimeout(safetyTimer);
        pulseLoop.stop();
        bobLoop.stop();
        runExit();
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      pulseLoop.stop();
      bobLoop.stop();
    };
  }, []);

  const getTone = (key: 'info' | 'accent' | 'success' | 'warning') => {
    switch (key) {
      case 'info':
        return { fg: colors.info, bg: colors.infoSoft };
      case 'accent':
        return { fg: colors.accent, bg: colors.accentSoft };
      case 'success':
        return { fg: colors.success, bg: colors.successSoft };
      case 'warning':
      default:
        return { fg: colors.warning, bg: colors.warningSoft };
    }
  };

  const trackWidth = 148;
  const barTranslateX = barProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-trackWidth / 2, 0],
  });

  const logoFloatY = floatLoopVal.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -4],
  });

  const logoRotate = logoTilt.interpolate({
    inputRange: [0, 1],
    outputRange: ['-8deg', '0deg'],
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
      {/* Interactive Animated CargoHub Logo Cluster */}
      <View style={styles.cluster}>
        {/* Expanding Pulse Ring */}
        <Animated.View
          style={[
            styles.pulseRing,
            {
              borderColor: colors.primary,
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            },
          ]}
        />

        {/* Orbiting Logistics Icons */}
        {CARGO_ORBIT_ICONS.map((item, idx) => {
          const anim = orbitAnims[idx];
          const pal = getTone(item.toneKey);
          const bobDir = idx % 2 === 0 ? -4 : 4;
          const bobY = floatLoopVal.interpolate({
            inputRange: [0, 1],
            outputRange: [0, bobDir],
          });
          return (
            <Animated.View
              key={item.icon}
              style={[
                styles.orbitBadge,
                {
                  top: item.top,
                  bottom: item.bottom,
                  left: item.left,
                  right: item.right,
                  backgroundColor: colors.card,
                  borderColor: pal.fg + '45',
                  shadowColor: colors.shadow,
                  opacity: anim,
                  transform: [
                    { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
                    { translateY: bobY },
                  ],
                },
              ]}
            >
              <View style={[styles.orbitInner, { backgroundColor: pal.bg }]}>
                <Ionicons name={item.icon} size={15} color={pal.fg} />
              </View>
            </Animated.View>
          );
        })}

        {/* Tappable Center Logo */}
        <Pressable onPress={handleLogoTap} hitSlop={10}>
          <Animated.View
            style={{
              opacity: logoOpacity,
              transform: [
                { translateY: logoFloatY },
                { rotate: logoRotate },
                { scale: Animated.multiply(logoScale, tapScale) },
              ],
            }}
          >
            <Image source={LOGO_IMAGE} resizeMode="contain" style={styles.logo} />
          </Animated.View>
        </Pressable>
      </View>

      {/* Wordmark (Clip-safe on all Android & iOS fonts) */}
      <Animated.View
        style={[
          styles.wordmarkWrap,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslate }],
          },
        ]}
      >
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.brand, { color: colors.text }]}
        >
          Cargo<Text style={{ color: colors.primary }}>Hub</Text>
        </Text>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.tagline, { color: colors.textMuted }]}
        >
          LOGISTICS OS
        </Text>

        <View style={[styles.track, { width: trackWidth, backgroundColor: colors.border }]}>
          <Animated.View
            style={[
              styles.fill,
              {
                width: trackWidth,
                backgroundColor: colors.primary,
                transform: [{ translateX: barTranslateX }, { scaleX: barProgress }],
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
    paddingHorizontal: 24,
    gap: 14,
  },
  cluster: {
    width: 172,
    height: 152,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 24,
    borderWidth: 2,
  },
  logo: {
    width: 82,
    height: 82,
    borderRadius: RADII.lg,
  },
  orbitBadge: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  orbitInner: {
    width: '100%',
    height: '100%',
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkWrap: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: 6,
  },
  brand: {
    fontFamily: FONTS.extrabold,
    fontSize: 28,
    lineHeight: 40,
    letterSpacing: -0.5,
    paddingVertical: 2,
    paddingHorizontal: 4,
    includeFontPadding: true,
    textAlign: 'center',
  },
  tagline: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    lineHeight: 16,
    letterSpacing: 1.8,
    paddingVertical: 1,
    includeFontPadding: true,
    textAlign: 'center',
  },
  track: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 18,
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
