import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { useSyncStore } from '../../store/syncStore';
import { PORTAL_PRESETS } from '../../constants/cargo';
import { testPortalConnection } from '../../services/syncService';
import { BrandLogo } from '../../components/BrandLogo';
import { FadeInView } from '../../components/FadeInView';
import { Button, Card, Input, ResponsiveContainer } from '../../components/ui';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

export function LoginScreen({ navigation }: any) {
  const { colors, mode, toggleTheme } = useThemeStore();
  const { login } = useAuthStore();
  const { portalUrl, updatePortalUrl } = useSyncStore();

  const [authMode, setAuthMode] = useState<'credentials' | 'license'>('credentials');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Portal modal
  const [portalModal, setPortalModal] = useState(false);
  const [customUrl, setCustomUrl] = useState(portalUrl);
  const [testingUrl, setTestingUrl] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const handleLogin = async () => {
    setError('');
    if (authMode === 'credentials' && (!identifier.trim() || !password)) {
      setError('Please enter your email/username and password.');
      return;
    }
    if (authMode === 'license' && !licenseKey.trim()) {
      setError('Please enter your CargoMS license key.');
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
      setError(err?.message || 'Sign in failed. Please verify credentials and portal URL.');
    } finally {
      setLoading(false);
    }
  };

  const handleTestAndSaveUrl = async (targetUrl: string) => {
    setTestingUrl(true);
    setTestResult(null);
    const res = await testPortalConnection(targetUrl);
    setTestResult({ ok: res.ok, message: res.message });
    setTestingUrl(false);
    if (res.ok) {
      const saved = await updatePortalUrl(targetUrl);
      setCustomUrl(saved);
    }
  };

  const handleForceSaveUrl = async () => {
    const saved = await updatePortalUrl(customUrl);
    setCustomUrl(saved);
    setPortalModal(false);
    Alert.alert('Portal Updated', `Active sync portal set to:\n${saved}`);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <ResponsiveContainer>
          <FadeInView>
          {/* Top Bar */}
          <View style={styles.topRow}>
            <BrandLogo size="sm" subtitle="Mobile Suite" />
            <TouchableOpacity
              onPress={toggleTheme}
              style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Ionicons
                name={mode === 'dark' ? 'sunny' : 'moon'}
                size={18}
                color={mode === 'dark' ? '#fbbf24' : colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.hero}>
            <Text style={[styles.title, { color: colors.text }]}>Sign in</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              CargoHub multi-portal workspace — Air Waybills, Sea B/L, EDI & Tax Invoices.
            </Text>
          </View>

          {/* Portal Selector Pill */}
          <TouchableOpacity
            onPress={() => {
              setCustomUrl(portalUrl);
              setTestResult(null);
              setPortalModal(true);
            }}
            style={[styles.portalPill, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={styles.portalPillLeft}>
              <Ionicons name="cloud-done-outline" size={16} color={colors.primaryText} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.portalPillLabel, { color: colors.textMuted }]}>
                  SYNC PORTAL
                </Text>
                <Text
                  style={[styles.portalPillUrl, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {portalUrl}
                </Text>
              </View>
            </View>
            <Text style={[styles.changeLink, { color: colors.primaryText }]}>Change</Text>
          </TouchableOpacity>

          <Card style={styles.formCard}>
            {/* Mode Switch */}
            <View style={[styles.segment, { backgroundColor: colors.bgSecondary }]}>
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
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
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
                    <TouchableOpacity onPress={() => setShowPass(!showPass)} style={{ padding: 4 }}>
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
              title={loading ? 'Signing In...' : 'Sign In & Sync Portals'}
              icon="log-in-outline"
              onPress={handleLogin}
              loading={loading}
              style={{ marginTop: 6 }}
            />

            <View style={styles.registerRow}>
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>New to CargoMS? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={{ color: colors.primaryText, fontSize: 13, fontWeight: '700' }}>
                  Create Account
                </Text>
              </TouchableOpacity>
            </View>
          </Card>

          <Text style={[styles.footerNote, { color: colors.textMuted }]}>
            All documents, invoices, contacts, templates & subscriptions sync seamlessly with CargoMS Web & Desktop.
          </Text>
          </FadeInView>
          </ResponsiveContainer>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Portal Switcher Modal */}
      <Modal visible={portalModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Configure Sync Portal</Text>
              <TouchableOpacity onPress={() => setPortalModal(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSub, { color: colors.textMuted }]}>
              Choose a CargoMS backend portal to synchronize Web, Desktop, and Mobile.
            </Text>

            {PORTAL_PRESETS.map((preset) => {
              const selected = customUrl.trim() === preset.url;
              return (
                <TouchableOpacity
                  key={preset.id}
                  onPress={() => {
                    setCustomUrl(preset.url);
                    setTestResult(null);
                  }}
                  style={[
                    styles.presetCard,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.bgSecondary,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.presetLabel, { color: colors.text }]}>{preset.label}</Text>
                  <Text style={[styles.presetUrl, { color: colors.primaryText }]}>{preset.url}</Text>
                  <Text style={[styles.presetDesc, { color: colors.textMuted }]}>{preset.description}</Text>
                </TouchableOpacity>
              );
            })}

            <Input
              label="Custom Portal API URL"
              placeholder="http://192.168.1.50:5000/api"
              autoCapitalize="none"
              autoCorrect={false}
              value={customUrl}
              onChangeText={(v) => {
                setCustomUrl(v);
                setTestResult(null);
              }}
              containerStyle={{ marginTop: 8 }}
            />

            {testResult ? (
              <View
                style={[
                  styles.testBox,
                  { backgroundColor: testResult.ok ? colors.successSoft : colors.dangerSoft },
                ]}
              >
                <Ionicons
                  name={testResult.ok ? 'checkmark-circle' : 'close-circle'}
                  size={16}
                  color={testResult.ok ? colors.success : colors.danger}
                />
                <Text
                  style={{
                    color: testResult.ok ? colors.success : colors.danger,
                    fontSize: 12,
                    fontWeight: '600',
                    flex: 1,
                  }}
                >
                  {testResult.message}
                </Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Button
                title="Test"
                variant="secondary"
                icon="pulse-outline"
                loading={testingUrl}
                onPress={() => handleTestAndSaveUrl(customUrl)}
                style={{ flex: 1 }}
              />
              <Button
                title="Save Portal"
                icon="checkmark-outline"
                onPress={handleForceSaveUrl}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
  iconBtn: { width: 34, height: 34, borderRadius: RADII.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { marginBottom: 16 },
  title: { fontFamily: FONTS.extrabold, fontSize: 24, letterSpacing: -0.5 },
  subtitle: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  portalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  portalPillLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, marginRight: 8 },
  portalPillLabel: { fontFamily: FONTS.bold, fontSize: 9, letterSpacing: 0.8 },
  portalPillUrl: { fontFamily: FONTS.semibold, fontSize: 12, marginTop: 1 },
  changeLink: { fontFamily: FONTS.bold, fontSize: 12 },
  formCard: { padding: 16 },
  segment: { flexDirection: 'row', borderRadius: RADII.sm, padding: 3, marginBottom: 14 },
  segmentBtn: { flex: 1, paddingVertical: 8, borderRadius: RADII.xs, alignItems: 'center' },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 12 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: RADII.sm,
    marginBottom: 10,
  },
  errorText: { fontSize: 12, fontWeight: '600', flex: 1 },
  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 14 },
  footerNote: { fontSize: 11, textAlign: 'center', marginTop: 18, lineHeight: 16 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 28,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  modalSub: { fontSize: 12, marginBottom: 12, lineHeight: 17 },
  presetCard: { borderRadius: RADII.sm, borderWidth: 1, padding: 10, marginBottom: 7 },
  presetLabel: { fontSize: 12.5, fontWeight: '700' },
  presetUrl: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  presetDesc: { fontSize: 11, marginTop: 1 },
  testBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: RADII.sm,
    marginBottom: 6,
  },
});
