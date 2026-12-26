import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useThemeStore } from '../store/themeStore';
import { RADII } from '../theme/colors';
import { FONTS } from '../theme/typography';

const LOGO_IMAGE = require('../../assets/icon.png');

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  showText?: boolean;
  /** Forces dark ink colors when placed on a light chip regardless of dark mode. */
  forceLightSurface?: boolean;
  /** Forces crisp white/light ink colors when placed on a dark header band. */
  forceDarkSurface?: boolean;
}

export function BrandLogo({
  size = 'md',
  subtitle,
  showText = true,
  forceLightSurface = false,
  forceDarkSurface = false,
}: BrandLogoProps) {
  const { colors } = useThemeStore();
  const titleColor = forceDarkSurface
    ? '#ffffff'
    : forceLightSurface
    ? '#0f1c2b'
    : colors.text;
  const accentColor = forceDarkSurface
    ? '#7dd3fc'
    : forceLightSurface
    ? '#0f4c75'
    : colors.primary;
  const subColor = forceDarkSurface
    ? '#bae6fd'
    : forceLightSurface
    ? '#475569'
    : colors.textMuted;
  const box = size === 'sm' ? 32 : size === 'lg' ? 50 : 40;
  const imgSize = box - 4;
  const titleSize = size === 'sm' ? 16 : size === 'lg' ? 23 : 18;
  const titleLine = size === 'sm' ? 20 : size === 'lg' ? 28 : 22;

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.iconFrame,
          {
            width: box,
            height: box,
            borderRadius: 4,
          },
        ]}
      >
        <Image
          source={LOGO_IMAGE}
          resizeMode="contain"
          style={{
            width: imgSize,
            height: imgSize,
          }}
        />
      </View>

      {showText && (
        <View style={styles.textWrap}>
          <Text
            style={[
              styles.title,
              { color: titleColor, fontSize: titleSize, lineHeight: titleLine },
            ]}
            numberOfLines={1}
          >
            Cargo<Text style={{ color: accentColor }}>Hub</Text>
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitle, { color: subColor }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flexShrink: 1,
  },
  iconFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
  },
  textWrap: {
    justifyContent: 'center',
    flexShrink: 1,
  },
  title: {
    fontFamily: FONTS.extrabold,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: FONTS.semibold,
    fontSize: 9.5,
    lineHeight: 13,
    textTransform: 'uppercase',
    letterSpacing: 0.9,
    marginTop: 2,
  },
});
