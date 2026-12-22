import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  showText?: boolean;
}

export function BrandLogo({ size = 'md', subtitle = 'Logistics OS', showText = true }: BrandLogoProps) {
  const { colors } = useThemeStore();
  const iconBox = size === 'sm' ? 34 : size === 'lg' ? 54 : 42;
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 28 : 22;
  const titleSize = size === 'sm' ? 15 : size === 'lg' ? 24 : 18;

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.logoBox,
          {
            width: iconBox,
            height: iconBox,
            borderRadius: iconBox * 0.28,
            backgroundColor: colors.primary,
          },
        ]}
      >
        <Ionicons name="airplane" size={iconSize} color="#ffffff" />
      </View>
      {showText && (
        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: colors.text, fontSize: titleSize }]}>
            Cargo<Text style={{ color: colors.primaryText }}>MS</Text>
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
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
    gap: 10,
  },
  logoBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    justifyContent: 'center',
  },
  title: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    marginTop: -1,
  },
});
