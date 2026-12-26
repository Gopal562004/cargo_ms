import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { BrandLogo } from '../../components/BrandLogo';
import { FadeInView } from '../../components/FadeInView';
import { Button, Input, ResponsiveContainer } from '../../components/ui';
import { FONTS } from '../../theme/typography';

const FEATURES = [
  { icon: 'airplane-outline' as const, label: 'Air & Sea' },
  { icon: 'receipt-outline' as const, label: 'GST Billing' },
  { icon: 'cloud-done-outline' as const, label: 'Live Sync' },
];

export function LoginScreen({ navigation }: any) {
  const { colors, mode, toggleTheme } = useThemeStore();
  const { login } = useAuthStore();
  const isDark = mode === 'dark';

  const [authMode, setAuthMode] = useState<'credentials' | 'license'>('credentials');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    if (authMode === 'credentials' && (!identifier.trim() || !password)) {
      setError('Please enter your email/username and password.');
      return;
    }
    if (authMode === 'license' && !licenseKey.trim()) {
      setError('Please enter your CargoHub license key.');
      return;
    }

    setLoading(true);
    try {
      if (authMode === 'license') {
        await login(licenseKey, undefined, licenseKey);
      } else {
        await login(identifier, password);
      }
    } catch (err: any) {
      setError(err?.message || 'Sign in failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.bg },
        Platform.OS === 'web' ? ({ overscrollBehaviorY: 'none' } as any) : null,
      ]}
    >
      {/* Clean Maritime Architectural Background (Zero Gradients / Crisp Geometry) */}
      <View
        pointerEvents="none"
        style={[
          styles.heroBand,
          { backgroundColor: isDark ? '#0e2436' : '#0f4c75' },
        ]}
      >
        {/* Subtle structural grid lines evoking cargo manifests & flight routes */}
        <View style={[styles.gridV, { left: '22%' }]} />
        <View style={[styles.gridV, { left: '54%' }]} />
        <View style={[styles.gridV, { left: '84%' }]} />
        <View style={[styles.gridH, { top: 68 }]} />
        <View style={[styles.gridH, { top: 152 }]} />
        {/* Crisp angled accent block */}
        <View
          style={[
            styles.accentSlab,
            { backgroundColor: isDark ? '#143852' : '#0e7490' },
          ]}
        />
        {/* Decorative route marker icon */}
        <View style={styles.watermarkWrap}>
          <Ionicons name="compass-outline" size={140} color="rgba(255,255,255,0.06)" />
        </View>
      </View>

      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces
            alwaysBounceVertical
            overScrollMode="never"
            style={Platform.OS === 'web' ? ({ overscrollBehaviorY: 'contain' } as any) : undefined}
          >
            <ResponsiveContainer>
              <FadeInView>
                {/* Top Header Bar on Maritime Band */}
                <View style={styles.topRow}>
                  <BrandLogo size="sm" subtitle="Logistics OS" forceDarkSurface />
                  <TouchableOpacity
                    onPress={toggleTheme}
                    activeOpacity={0.75}
                    style={styles.themeBtn}
                  >
                    <Ionicons
                      name={isDark ? 'sunny' : 'moon'}
                      size={17}
                      color={isDark ? '#fbbf24' : '#ffffff'}
                    />
                  </TouchableOpacity>
                </View>

                {/* Hero Copy */}
                <View style={styles.heroTextBlock}>
                  <Text style={styles.heroTitle}>Welcome back</Text>
                  <Text style={styles.heroSub}>
                    Sign in to manage Air Waybills, Sea B/L, EDI messages, and GST Tax Invoices in real time.
                  </Text>
                </View>

                {/* Crisp Elevated Auth Card */}
                <View
                  style={[
                    styles.formCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.borderStrong,
                      shadowColor: isDark ? '#000000' : '#0f1c2b',
                    },
                  ]}
                >
                  {/* Mode Switch */}
                  <View
                    style={[
                      styles.segment,
                      {
                        backgroundColor: colors.bgSecondary,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        setAuthMode('credentials');
                        setError('');
                      }}
                      style={[
                        styles.segmentBtn,
                        authMode === 'credentials' && { backgroundColor: colors.primary },
                      ]}
                    >
                      <Ionicons
                        name="person-outline"
                        size={14}
                        color={authMode === 'credentials' ? colors.primaryFg : colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          { color: authMode === 'credentials' ? colors.primaryFg : colors.textMuted },
                        ]}
                      >
                        Email / Username
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        setAuthMode('license');
                        setError('');
                      }}
                      style={[
                        styles.segmentBtn,
                        authMode === 'license' && { backgroundColor: colors.primary },
                      ]}
                    >
                      <Ionicons
                        name="key-outline"
                        size={14}
                        color={authMode === 'license' ? colors.primaryFg : colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          { color: authMode === 'license' ? colors.primaryFg : colors.textMuted },
                        ]}
                      >
                        License Key
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {error ? (
                    <View
                      style={[
                        styles.errorBox,
                        { backgroundColor: colors.dangerSoft, borderColor: colors.danger + '40' },
                      ]}
                    >
                      <Ionicons name="alert-circle" size={16} color={colors.danger} />
                      <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
                    </View>
                  ) : null}

                  {authMode === 'credentials' ? (
                    <>
                      <Input
                        label="Email or Username"
                        placeholder="operator@company.com"
                        autoCapitalize="none"
                        keyboardType="email-address"
                        value={identifier}
                        onChangeText={setIdentifier}
                      />
                      <Input
                        label="Password"
                        placeholder="Enter your password"
                        secureTextEntry={!showPass}
                        value={password}
                        onChangeText={setPassword}
                        rightElement={
                          <TouchableOpacity
                            onPress={() => setShowPass(!showPass)}
                            style={{ padding: 4 }}
                          >
                            <Ionicons
                              name={showPass ? 'eye-off-outline' : 'eye-outline'}
                              size={18}
                              color={colors.textMuted}
                            />
                          </TouchableOpacity>
                        }
                      />
                    </>
                  ) : (
                    <Input
                      label="Enterprise License Key"
                      placeholder="CRGO-XXXX-XXXX-XXXX"
                      autoCapitalize="characters"
                      value={licenseKey}
                      onChangeText={setLicenseKey}
                    />
                  )}

                  <Button
                    title={loading ? 'Signing In...' : 'Sign In'}
                    icon="log-in-outline"
                    onPress={handleLogin}
                    loading={loading}
                    style={{ marginTop: 6, borderRadius: 3 }}
                  />

                  <View style={[styles.cardDivider, { backgroundColor: colors.border }]} />

                  <View style={styles.registerRow}>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: 12.5,
                        fontFamily: FONTS.regular,
                      }}
                    >
                      New to CargoHub?{' '}
                    </Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                      <Text
                        style={{
                          color: colors.primaryText,
                          fontSize: 12.5,
                          fontFamily: FONTS.bold,
                        }}
                      >
                        Create Account
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Feature Strip */}
                <View style={styles.featureStrip}>
                  {FEATURES.map((item) => (
                    <View
                      key={item.label}
                      style={[
                        styles.featurePill,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <Ionicons name={item.icon} size={14} color={colors.primaryText} />
                      <Text style={[styles.featureText, { color: colors.textSecondary }]}>
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>

                <Text style={[styles.footerNote, { color: colors.textMuted }]}>
                  Secured connection · Web, Desktop & Mobile stay synchronized
                </Text>
              </FadeInView>
            </ResponsiveContainer>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  heroBand: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 310,
    overflow: 'hidden',
  },
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  accentSlab: {
    position: 'absolute',
    right: -40,
    top: -30,
    width: 190,
    height: 190,
    opacity: 0.45,
    transform: [{ rotate: '28deg' }],
  },
  watermarkWrap: {
    position: 'absolute',
    right: -24,
    bottom: -24,
  },
  safe: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 36,
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 26,
  },
  themeBtn: {
    width: 34,
    height: 34,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextBlock: {
    marginBottom: 22,
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    color: '#ffffff',
    fontSize: 28,
    letterSpacing: -0.6,
  },
  heroSub: {
    fontFamily: FONTS.regular,
    color: '#cfe2f0',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
    maxWidth: 420,
  },
  formCard: {
    borderRadius: 4,
    borderWidth: 1,
    padding: 18,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 3,
    borderWidth: 1,
    padding: 3,
    marginBottom: 16,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 2,
  },
  segmentText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 3,
    borderWidth: 1,
    marginBottom: 12,
  },
  errorText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    flex: 1,
  },
  cardDivider: {
    height: 1,
    marginTop: 16,
    marginBottom: 14,
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureStrip: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  featurePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 3,
    borderWidth: 1,
  },
  featureText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
  },
  footerNote: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 16,
  },
});
