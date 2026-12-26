import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';

export type BackdropVariant = 'dashboard' | 'documents' | 'billing' | 'settings';

interface AppBackdropProps {
  variant?: BackdropVariant;
  watermark?: keyof typeof Ionicons.glyphMap;
  bandHeight?: number;
}

/**
 * Complete from-scratch CargoHub architectural backdrop system.
 * Flat, zero-gradient maritime steel-blue design with:
 * - Soft tinted canvas overlay so white/dark cards lift clearly off the page
 * - Crisp layered solid color blocks & precision registration ticks
 * - Concentric radar/compass geometry (no faint invisible lines)
 * - Distinct spatial composition tailored to each screen
 */
export function AppBackdrop({
  variant = 'dashboard',
  watermark,
  bandHeight,
}: AppBackdropProps) {
  const { mode } = useThemeStore();
  const isDark = mode === 'dark';

  const palette = isDark
    ? {
        canvasTint: 'rgba(6, 13, 20, 0.35)',
        bandBg: '#0f2538',
        bandAccent: '#163854',
        bandAccentAlt: '#114252',
        bandBorder: '#244b6b',
        primary: '#2b7bb9',
        teal: '#1fa3b1',
        slate: '#36536b',
        line: 'rgba(125, 211, 252, 0.11)',
        lineSoft: 'rgba(125, 211, 252, 0.065)',
        ring: 'rgba(125, 211, 252, 0.13)',
        tick: 'rgba(125, 211, 252, 0.22)',
        dot: 'rgba(125, 211, 252, 0.10)',
        watermark: 'rgba(125, 211, 252, 0.11)',
      }
    : {
        canvasTint: 'rgba(220, 232, 243, 0.38)',
        bandBg: '#d8e6f2',
        bandAccent: '#c4daec',
        bandAccentAlt: '#cde6eb',
        bandBorder: '#a9c5dc',
        primary: '#0f4c75',
        teal: '#0e7490',
        slate: '#4f7694',
        line: 'rgba(15, 76, 117, 0.11)',
        lineSoft: 'rgba(15, 76, 117, 0.065)',
        ring: 'rgba(15, 76, 117, 0.14)',
        tick: 'rgba(15, 76, 117, 0.24)',
        dot: 'rgba(15, 76, 117, 0.11)',
        watermark: 'rgba(15, 76, 117, 0.10)',
      };

  const height =
    bandHeight ??
    (variant === 'dashboard'
      ? 210
      : variant === 'billing'
      ? 248
      : variant === 'documents'
      ? 196
      : 132);

  const iconName: keyof typeof Ionicons.glyphMap =
    watermark ??
    (variant === 'dashboard'
      ? 'compass-outline'
      : variant === 'documents'
      ? 'layers-outline'
      : variant === 'billing'
      ? 'receipt-outline'
      : 'shield-checkmark-outline');

  // Crisp subtle dot matrix rows across the lower canvas
  const dotRows = [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <View pointerEvents="none" style={[styles.root, { backgroundColor: palette.canvasTint }]}>
      {/* Precision Dot-Matrix Canvas below header (gives tactile depth behind cards) */}
      <View style={[styles.dotField, { top: height }]}>
        {dotRows.map((row) => (
          <View key={row} style={styles.dotRow}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((col) => (
              <View
                key={col}
                style={[styles.dot, { backgroundColor: palette.dot }]}
              />
            ))}
          </View>
        ))}
      </View>

      {/* Subtle architectural edge spines per screen */}
      {variant === 'dashboard' && (
        <>
          <View style={[styles.sideSpineLeft, { backgroundColor: palette.lineSoft }]} />
          <View style={[styles.cornerCircleLg, { borderColor: palette.ring }]} />
          <View style={[styles.cornerCircleSm, { borderColor: palette.line }]} />
        </>
      )}

      {variant === 'documents' && (
        <>
          {/* Editorial left manifest bar + faint horizontal rules */}
          <View style={[styles.manifestRail, { backgroundColor: palette.teal }]} />
          <View style={[styles.sideSpineRight, { backgroundColor: palette.line }]} />
          <View style={[styles.hRule, { top: height + 86, backgroundColor: palette.lineSoft }]} />
          <View style={[styles.hRule, { top: height + 196, backgroundColor: palette.lineSoft }]} />
          <View style={[styles.hRule, { top: height + 306, backgroundColor: palette.lineSoft }]} />
          <View style={[styles.hRule, { top: height + 416, backgroundColor: palette.lineSoft }]} />
          {/* Bottom-right registration bracket */}
          <View style={[styles.bracketBR, { borderColor: palette.tick }]} />
        </>
      )}

      {variant === 'billing' && (
        <>
          {/* Financial double margin column lines */}
          <View style={[styles.vMarginLeft, { backgroundColor: palette.line }]} />
          <View style={[styles.vMarginLeft2, { backgroundColor: palette.lineSoft }]} />
          <View style={[styles.vMarginRight, { backgroundColor: palette.line }]} />
          {/* Lower-right geometric stepped block */}
          <View style={[styles.lowerStepBlock, { backgroundColor: palette.bandAccent }]} />
          <View style={[styles.lowerStepLine, { backgroundColor: palette.primary }]} />
        </>
      )}

      {variant === 'settings' && (
        <>
          {/* Symmetrical control vault framing lines */}
          <View style={[styles.vCenter, { backgroundColor: palette.lineSoft }]} />
          <View style={[styles.bracketBL, { borderColor: palette.tick }]} />
          <View style={[styles.bracketBR, { borderColor: palette.tick }]} />
          <View style={[styles.diamondLower, { borderColor: palette.ring }]} />
        </>
      )}

      {/* Top Layered Architectural Header Band */}
      <View
        style={[
          styles.topBand,
          {
            height,
            backgroundColor: palette.bandBg,
            borderBottomColor: palette.bandBorder,
          },
        ]}
      >
        {/* Screen-specific solid geometric composition inside top band */}
        {variant === 'dashboard' && (
          <>
            {/* Concentric maritime radar rings */}
            <View style={[styles.radarOuter, { borderColor: palette.ring }]} />
            <View style={[styles.radarMid, { borderColor: palette.ring }]} />
            <View style={[styles.radarInner, { borderColor: palette.line }]} />
            <View style={[styles.stepBlockRight, { backgroundColor: palette.bandAccent }]} />
            <View style={[styles.diagBar, { backgroundColor: palette.teal }]} />
            <View style={styles.watermarkBR}>
              <Ionicons name={iconName} size={118} color={palette.watermark} />
            </View>
          </>
        )}

        {variant === 'documents' && (
          <>
            {/* Left folder-tab angled geometry */}
            <View style={[styles.docBlockLeft, { backgroundColor: palette.bandAccentAlt }]} />
            <View style={[styles.docStripe, { backgroundColor: palette.teal }]} />
            <View style={[styles.docBlockTopRight, { backgroundColor: palette.bandAccent }]} />
            {/* Precision top ruler ticks */}
            <View style={styles.rulerRow}>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => (
                <View
                  key={t}
                  style={[
                    styles.tick,
                    {
                      height: t % 2 === 0 ? 10 : 5,
                      backgroundColor: palette.tick,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.watermarkBL}>
              <Ionicons name={iconName} size={106} color={palette.watermark} />
            </View>
          </>
        )}

        {variant === 'billing' && (
          <>
            {/* Skewed steel-blue ledger header wedges */}
            <View style={[styles.billWedgeA, { backgroundColor: palette.bandAccent }]} />
            <View style={[styles.billWedgeB, { backgroundColor: palette.bandAccentAlt }]} />
            <View style={[styles.billAccentEdge, { backgroundColor: palette.primary }]} />
            <View style={styles.watermarkTR}>
              <Ionicons name={iconName} size={102} color={palette.watermark} />
            </View>
          </>
        )}

        {variant === 'settings' && (
          <>
            {/* Centered geometric control-panel diamond frame */}
            <View
              style={[
                styles.settingsDiamondOuter,
                { borderColor: palette.ring, backgroundColor: palette.bandAccent },
              ]}
            />
            <View style={[styles.settingsDiamondInner, { borderColor: palette.tick }]} />
            <View style={[styles.settingsLineLeft, { backgroundColor: palette.line }]} />
            <View style={[styles.settingsLineRight, { backgroundColor: palette.line }]} />
            <View style={styles.watermarkRightMid}>
              <Ionicons name={iconName} size={96} color={palette.watermark} />
            </View>
          </>
        )}

        {/* Crisp 4px Top Structural Accent Bar */}
        <View style={styles.accentRail}>
          {variant === 'dashboard' && (
            <>
              <View style={{ flex: 3, backgroundColor: palette.primary }} />
              <View style={{ flex: 1, backgroundColor: palette.teal }} />
            </>
          )}
          {variant === 'documents' && (
            <>
              <View style={{ flex: 1, backgroundColor: palette.teal }} />
              <View style={{ flex: 3, backgroundColor: palette.primary }} />
            </>
          )}
          {variant === 'billing' && (
            <>
              <View style={{ flex: 2, backgroundColor: palette.primary }} />
              <View style={{ flex: 1, backgroundColor: palette.teal }} />
              <View style={{ flex: 1, backgroundColor: palette.slate }} />
            </>
          )}
          {variant === 'settings' && (
            <>
              <View style={{ flex: 1, backgroundColor: palette.slate }} />
              <View style={{ flex: 1, backgroundColor: palette.primary }} />
              <View style={{ flex: 1, backgroundColor: palette.teal }} />
            </>
          )}
        </View>

        {/* Crisp bottom 2px highlight tick on left corner */}
        <View style={[styles.bottomTickLeft, { backgroundColor: palette.primary }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  dotField: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    paddingTop: 32,
    justifyContent: 'space-between',
    paddingBottom: 96,
  },
  dotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1,
  },
  topBand: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: 1.5,
    overflow: 'hidden',
  },
  accentRail: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    flexDirection: 'row',
  },
  bottomTickLeft: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 68,
    height: 2.5,
  },
  // Dashboard geometry
  radarOuter: {
    position: 'absolute',
    right: -76,
    bottom: -94,
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1.5,
  },
  radarMid: {
    position: 'absolute',
    right: -36,
    bottom: -54,
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1,
  },
  radarInner: {
    position: 'absolute',
    right: 4,
    bottom: -14,
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
  },
  stepBlockRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 112,
    height: 92,
    opacity: 0.72,
  },
  diagBar: {
    position: 'absolute',
    right: 108,
    top: 0,
    width: 3,
    height: 76,
    opacity: 0.45,
  },
  sideSpineLeft: {
    position: 'absolute',
    left: 10,
    top: 0,
    bottom: 0,
    width: 2,
  },
  cornerCircleLg: {
    position: 'absolute',
    left: -74,
    bottom: 42,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 1.5,
    opacity: 0.5,
  },
  cornerCircleSm: {
    position: 'absolute',
    left: -42,
    bottom: 74,
    width: 106,
    height: 106,
    borderRadius: 53,
    borderWidth: 1,
    opacity: 0.5,
  },
  // Documents geometry
  manifestRail: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    opacity: 0.5,
  },
  sideSpineRight: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    width: 1,
  },
  hRule: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: 1,
  },
  docBlockLeft: {
    position: 'absolute',
    left: -34,
    top: -12,
    width: 158,
    height: 170,
    opacity: 0.8,
    transform: [{ skewX: '-14deg' }],
  },
  docStripe: {
    position: 'absolute',
    left: 120,
    top: 0,
    width: 3,
    height: 60,
    opacity: 0.4,
  },
  docBlockTopRight: {
    position: 'absolute',
    right: -12,
    top: 0,
    width: 96,
    height: 70,
    opacity: 0.55,
  },
  rulerRow: {
    position: 'absolute',
    bottom: 0,
    left: 84,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  tick: {
    width: 1.5,
  },
  // Billing geometry
  vMarginLeft: {
    position: 'absolute',
    left: 14,
    top: 0,
    bottom: 0,
    width: 1.5,
  },
  vMarginLeft2: {
    position: 'absolute',
    left: 20,
    top: 0,
    bottom: 0,
    width: 1,
  },
  vMarginRight: {
    position: 'absolute',
    right: 14,
    top: 0,
    bottom: 0,
    width: 1.5,
  },
  lowerStepBlock: {
    position: 'absolute',
    right: 0,
    bottom: 72,
    width: 92,
    height: 56,
    opacity: 0.45,
  },
  lowerStepLine: {
    position: 'absolute',
    right: 0,
    bottom: 128,
    width: 92,
    height: 2,
    opacity: 0.35,
  },
  billWedgeA: {
    position: 'absolute',
    right: -28,
    top: 0,
    width: 170,
    height: 280,
    opacity: 0.72,
    transform: [{ skewX: '-20deg' }],
  },
  billWedgeB: {
    position: 'absolute',
    left: -40,
    bottom: -48,
    width: 144,
    height: 144,
    opacity: 0.55,
    transform: [{ rotate: '16deg' }],
  },
  billAccentEdge: {
    position: 'absolute',
    right: 138,
    top: 0,
    width: 3,
    height: 120,
    opacity: 0.3,
  },
  // Settings geometry
  vCenter: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    width: 1,
  },
  settingsDiamondOuter: {
    position: 'absolute',
    left: '34%',
    top: -42,
    width: 138,
    height: 138,
    borderWidth: 1.5,
    opacity: 0.78,
    transform: [{ rotate: '45deg' }],
  },
  settingsDiamondInner: {
    position: 'absolute',
    left: '39%',
    top: -22,
    width: 98,
    height: 98,
    borderWidth: 1,
    opacity: 0.65,
    transform: [{ rotate: '45deg' }],
  },
  settingsLineLeft: {
    position: 'absolute',
    left: 16,
    bottom: 18,
    width: 68,
    height: 1.5,
  },
  settingsLineRight: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    width: 68,
    height: 1.5,
  },
  diamondLower: {
    position: 'absolute',
    right: -46,
    bottom: 112,
    width: 108,
    height: 108,
    borderWidth: 1.5,
    opacity: 0.45,
    transform: [{ rotate: '45deg' }],
  },
  // Corner registration brackets
  bracketBR: {
    position: 'absolute',
    right: 14,
    bottom: 96,
    width: 22,
    height: 22,
    borderRightWidth: 2,
    borderBottomWidth: 2,
  },
  bracketBL: {
    position: 'absolute',
    left: 14,
    bottom: 96,
    width: 22,
    height: 22,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
  },
  // Watermarks
  watermarkBR: {
    position: 'absolute',
    right: -12,
    bottom: -22,
  },
  watermarkBL: {
    position: 'absolute',
    left: -14,
    bottom: -18,
  },
  watermarkTR: {
    position: 'absolute',
    right: -8,
    top: -6,
  },
  watermarkRightMid: {
    position: 'absolute',
    right: 12,
    bottom: -16,
  },
});
