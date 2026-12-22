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
}

export function BrandLogo({ size = 'md', subtitle, showText = true }: BrandLogoProps) {
  const { colors } = useThemeStore();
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
            borderRadius: RADII.sm,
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
              { color: colors.text, fontSize: titleSize, lineHeight: titleLine },
            ]}
            numberOfLines={1}
          >
            Cargo<Text style={{ color: colors.primary }}>Hub</Text>
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitle, { color: colors.textMuted }]}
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
