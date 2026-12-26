import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useUpdateStore } from '../../store/updateStore';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { usePrivacyStore } from '../../store/privacyStore';
import { useSecurityStore } from '../../store/securityStore';
import { useConsentStore } from '../../store/consentStore';
import { APP_FEATURES_GUIDE, SUPPORT_EMAIL } from '../../constants/policy';
import { maskEmail, maskLicenseKey } from '../../utils/masking';
import { STORAGE_KEYS } from '../../services/api';
import { formatShortDate } from '../../constants/cargo';
import { clearSyncQueue } from '../../services/syncService';
import { Badge, Button, Card, Input, ResponsiveContainer } from '../../components/ui';
import { ConfirmModal } from '../../components/ConfirmModal';
import { AdminLockModal } from '../../components/AdminLockModal';
import { AppUpdateModal } from '../../components/AppUpdateModal';
import { FadeInView } from '../../components/FadeInView';
import { AppBackdrop } from '../../components/AppBackdrop';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

type SettingsTab = 'ACCOUNT' | 'SYNC' | 'SECURITY' | 'ABOUT';

const SETTINGS_TABS: Array<{
  id: SettingsTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'ACCOUNT', label: 'Account', icon: 'person-outline' },
  { id: 'SYNC', label: 'Sync', icon: 'sync-outline' },
  { id: 'SECURITY', label: 'Security', icon: 'shield-outline' },
  { id: 'ABOUT', label: 'About', icon: 'information-circle-outline' },
];

export function SettingsScreen({ navigation }: any) {
  const { colors, mode, toggleTheme } = useThemeStore();
  const insets = useSafeAreaInsets();
  const [headerBandHeight, setHeaderBandHeight] = useState(132);
  const { user, logout, updateProfile, syncWithCloud } = useAuthStore();
  const { maskEnabled, toggleMask } = usePrivacyStore();
  const {
    pinEnabled,
    biometricEnabled,
    setPin,
    removePin,
    setBiometricEnabled,
    loadSecurity,
  } = useSecurityStore();
  const {
    isOnline,
    isSyncing,
    pendingCount,
    lastSyncedAt,
    latencyMs,
    syncAllPortals,
    refreshPendingCount,
  } = useSyncStore();

  const {
    currentVersion,
    currentVersionCode,
    remoteBuild,
    updateAvailable,
    checking: updateCheckBusy,
    installing: installingUpdate,
    modalVisible: updateModalOpen,
    checkForUpdates,
    installUpdate,
    setModalVisible: setUpdateModalOpen,
  } = useUpdateStore();
  const { receipt: consentReceipt, policy: consentPolicy, setReviewOpen: setConsentReviewOpen } =
    useConsentStore();

  const [activeTab, setActiveTab] = useState<SettingsTab>('ACCOUNT');
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [revealLicense, setRevealLicense] = useState(false);
  const [revealEmail, setRevealEmail] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'primary' | 'danger' | 'warning' | 'success';
    icon?: keyof typeof Ionicons.glyphMap;
    action: () => Promise<void> | void;
  } | null>(null);

  const [name, setName] = useState(user?.name || '');
  const [company, setCompany] = useState(user?.company || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [savingProfile, setSavingProfile] = useState(false);

  React.useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  // Reset per-field reveal when global masking is turned back ON
  React.useEffect(() => {
    if (maskEnabled) {
      setRevealLicense(false);
      setRevealEmail(false);
    }
  }, [maskEnabled]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([syncAllPortals(), syncWithCloud().catch(() => {})]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyLicense = async () => {
    if (!user?.licenseKey) return;
    const value = user.licenseKey;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(value);
      } else if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } else {
        // Fallback: reveal so user can copy via selection
        setRevealLicense(true);
      }
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      setRevealLicense(true);
    }
  };

  const handleCheckUpdates = async () => {
    await checkForUpdates(true);
  };

  const handleInstallUpdate = async () => {
    await installUpdate();
  };

  const handleFullSync = async () => {
    const res = await syncAllPortals();
    if (Platform.OS !== 'web') {
      Alert.alert(res.ok ? 'Sync Complete' : 'Sync Issue', res.summary);
    }
  };

  const handleSyncSubscription = async () => {
    try {
      await syncWithCloud();
      if (Platform.OS !== 'web') {
        Alert.alert('Subscription Synced', 'Your latest plan & permissions are now active.');
      }
    } catch (err: any) {
      if (Platform.OS !== 'web') {
        Alert.alert('Sync Failed', err?.message || 'Could not reach cloud subscription service.');
      }
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateProfile({ name, company, department });
      setShowProfileEdit(false);
      if (Platform.OS !== 'web') {
        Alert.alert('Profile Updated', 'Your profile synced across CargoMS portals.');
      }
    } catch (err: any) {
      if (Platform.OS !== 'web') {
        Alert.alert('Update Failed', err?.message || 'Unable to update profile.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleClearQueue = () => {
    setConfirmState({
      title: 'Clear Offline Queue?',
      message: 'Discard all unsynced offline changes? This cannot be undone.',
      confirmLabel: 'Discard',
      tone: 'danger',
      icon: 'trash-outline',
      action: async () => {
        setConfirmState(null);
        await clearSyncQueue();
        await refreshPendingCount();
      },
    });
  };

  const handleClearCache = () => {
    setConfirmState({
      title: 'Refresh Local Cache?',
      message:
        'Clear locally cached docs, contacts & templates and re-sync fresh data from your active portal?',
      confirmLabel: 'Clear & Sync',
      tone: 'warning',
      icon: 'refresh-outline',
      action: async () => {
        setConfirmState(null);
        await AsyncStorage.multiRemove([
          STORAGE_KEYS.DOCS_CACHE,
          STORAGE_KEYS.CONTACTS_CACHE,
          STORAGE_KEYS.TEMPLATES_CACHE,
        ]);
        await syncAllPortals();
      },
    });
  };

  const handleLogout = () => {
    setConfirmState({
      title: 'Sign Out?',
      message: 'Are you sure you want to sign out of CargoHub Mobile?',
      confirmLabel: 'Sign Out',
      tone: 'danger',
      icon: 'log-out-outline',
      action: () => {
        setConfirmState(null);
        logout();
      },
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <AppBackdrop variant="settings" bandHeight={headerBandHeight} />
      {/* Fixed Header + Paged Tabs */}
      <View
        style={[styles.fixedHeader, { borderBottomColor: colors.border }]}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height + insets.top);
          if (h > 60 && Math.abs(h - headerBandHeight) > 1) setHeaderBandHeight(h);
        }}
      >
        <ResponsiveContainer>
          <View style={styles.topHeader}>
            <Text style={[styles.pageTitle, { color: colors.text }]}>Settings</Text>
            <Text style={[styles.pageSub, { color: colors.textMuted }]}>
              Account, sync, security & app info
            </Text>
          </View>

          <View
            style={[
              styles.tabBar,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {SETTINGS_TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  activeOpacity={0.78}
                  onPress={() => setActiveTab(t.id)}
                  style={[
                    styles.tabBtn,
                    active && { backgroundColor: colors.primary },
                  ]}
                >
                  <Ionicons
                    name={t.icon}
                    size={14}
                    color={active ? colors.primaryFg : colors.textSecondary}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.tabLabel,
                      { color: active ? colors.primaryFg : colors.textSecondary },
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ResponsiveContainer>
      </View>

      {/* Scrollable Active Tab Content */}
      <ScrollView
        contentContainerStyle={styles.scroll}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary, colors.accent]}
            progressBackgroundColor={colors.card}
          />
        }
      >
        <ResponsiveContainer>
          <FadeInView key={activeTab}>
            {activeTab === 'ACCOUNT' ? (
              <>
                <Card style={styles.section}>
                  <View style={styles.userRow}>
                    <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.avatarText, { color: colors.primaryFg }]}>
                        {(user?.name || 'O').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
                        {user?.name || 'Operator'}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setRevealEmail((v) => !v)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                        hitSlop={{ top: 6, bottom: 6, left: 4, right: 8 }}
                      >
                        <Text style={[styles.userEmail, { color: colors.textMuted }]} numberOfLines={1}>
                          {revealEmail
                            ? user?.email || user?.username || '—'
                            : maskEmail(user?.email || user?.username)}
                        </Text>
                        <Ionicons
                          name={revealEmail ? 'eye-off-outline' : 'eye-outline'}
                          size={14}
                          color={colors.textMuted}
                        />
                      </TouchableOpacity>
                    </View>
                    <Badge
                      label={user?.role || 'OPERATOR'}
                      tone={user?.role === 'ADMIN' ? 'info' : 'primary'}
                    />
                  </View>

                  <View style={[styles.infoGrid, { borderTopColor: colors.border }]}>
                    <View style={styles.infoCell}>
                      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>PLAN</Text>
                      <Text style={[styles.infoValue, { color: colors.text }]}>
                        {user?.subscriptionPlan || 'STARTER'}
                      </Text>
                    </View>
                    <View style={styles.infoCell}>
                      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>EXPIRES</Text>
                      <Text style={[styles.infoValue, { color: colors.text }]}>
                        {user?.subscriptionExpiresAt
                          ? formatShortDate(user.subscriptionExpiresAt)
                          : '—'}
                      </Text>
                    </View>
                  </View>

                  {user?.licenseKey ? (
                    <View
                      style={[
                        styles.licenseBox,
                        { backgroundColor: colors.bgSecondary, borderColor: colors.border },
                      ]}
                    >
                      <Ionicons name="key-outline" size={14} color={colors.primaryText} />
                      <Text
                        style={[styles.licenseText, { color: colors.textSecondary, flex: 1 }]}
                        numberOfLines={1}
                        selectable
                      >
                        {revealLicense ? user.licenseKey : maskLicenseKey(user.licenseKey)}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setRevealLicense((v) => !v)}
                        style={styles.licenseIconBtn}
                        accessibilityLabel={revealLicense ? 'Hide license key' : 'Show license key'}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      >
                        <Ionicons
                          name={revealLicense ? 'eye-off-outline' : 'eye-outline'}
                          size={16}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleCopyLicense}
                        style={styles.licenseIconBtn}
                        accessibilityLabel="Copy license key"
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      >
                        <Ionicons
                          name={copiedKey ? 'checkmark-circle' : 'copy-outline'}
                          size={16}
                          color={copiedKey ? colors.success : colors.primaryText}
                        />
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {copiedKey ? (
                    <Text style={[styles.copiedHint, { color: colors.success }]}>
                      License key copied to clipboard
                    </Text>
                  ) : null}

                  <View style={styles.btnRow}>
                    <Button
                      title="Refresh Plan"
                      icon="refresh-outline"
                      variant="secondary"
                      compact
                      onPress={handleSyncSubscription}
                      style={{ flex: 1 }}
                    />
                    <Button
                      title={showProfileEdit ? 'Hide Editor' : 'Edit Profile'}
                      icon="create-outline"
                      variant="secondary"
                      compact
                      onPress={() => setShowProfileEdit(!showProfileEdit)}
                      style={{ flex: 1 }}
                    />
                  </View>

                  {showProfileEdit ? (
                    <View style={[styles.profileDrawer, { borderTopColor: colors.border }]}>
                      <Input label="Full Name" value={name} onChangeText={setName} />
                      <Input label="Company" value={company} onChangeText={setCompany} />
                      <Input label="Department" value={department} onChangeText={setDepartment} />
                      <Button
                        title="Save Profile"
                        icon="save-outline"
                        compact
                        loading={savingProfile}
                        onPress={handleSaveProfile}
                      />
                    </View>
                  ) : null}
                </Card>

                {user?.role === 'ADMIN' ? (
                  <Button
                    title="Open Master Administration"
                    icon="shield-checkmark-outline"
                    variant="secondary"
                    onPress={() => navigation.navigate('MasterUsers')}
                    style={{ marginBottom: 10 }}
                  />
                ) : null}

                <Button
                  title="Sign Out"
                  icon="log-out-outline"
                  variant="danger"
                  onPress={handleLogout}
                />
              </>
            ) : null}

            {activeTab === 'SYNC' ? (
              <>
                <Card style={styles.section}>
                  <View style={styles.sectionHead}>
                    <View style={[styles.headLeft, { marginBottom: 0 }]}>
                      <Ionicons name="cloud-done-outline" size={16} color={colors.primaryText} />
                      <Text style={[styles.cardTitle, { color: colors.text }]}>Live Cloud Sync</Text>
                    </View>
                    <Badge
                      label={isOnline ? (latencyMs ? `Online · ${latencyMs}ms` : 'Online') : 'Offline'}
                      tone={isOnline ? 'success' : 'warning'}
                    />
                  </View>

                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: 12,
                      fontFamily: FONTS.regular,
                      marginBottom: 12,
                      lineHeight: 17,
                    }}
                  >
                    Connected directly to CargoHub Cloud Portal. All documents, invoices, contacts & templates stay synced automatically.
                  </Text>

                  <Button
                    title={isSyncing ? 'Syncing…' : 'Sync Now'}
                    icon="sync-outline"
                    compact
                    loading={isSyncing}
                    onPress={handleFullSync}
                  />

                  <View style={[styles.queueRow, { borderTopColor: colors.border }]}>
                    <View>
                      <Text style={{ color: colors.text, fontSize: 12, fontFamily: FONTS.bold }}>
                        Offline Queue: {pendingCount} pending
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: 11,
                          fontFamily: FONTS.regular,
                        }}
                      >
                        Last synced: {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Just now'}
                      </Text>
                    </View>
                    {pendingCount > 0 ? (
                      <TouchableOpacity onPress={handleClearQueue}>
                        <Text style={{ color: colors.danger, fontSize: 12, fontFamily: FONTS.bold }}>
                          Clear
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </Card>

                <Card style={styles.section}>
                  <View style={styles.headLeft}>
                    <Ionicons name="options-outline" size={16} color={colors.primaryText} />
                    <Text style={[styles.cardTitle, { color: colors.text }]}>Preferences & Data</Text>
                  </View>

                  <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Ionicons
                        name={mode === 'dark' ? 'moon-outline' : 'sunny-outline'}
                        size={18}
                        color={colors.textSecondary}
                      />
                      <View>
                        <Text style={{ color: colors.text, fontFamily: FONTS.semibold, fontSize: 13.5 }}>
                          Dark Mode
                        </Text>
                        <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11 }}>
                          Cargo slate dark theme
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={mode === 'dark'}
                      onValueChange={toggleTheme}
                      trackColor={{ false: '#cbd5e1', true: colors.primary }}
                      thumbColor="#ffffff"
                    />
                  </View>

                  <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Ionicons
                        name={maskEnabled ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={colors.textSecondary}
                      />
                      <View>
                        <Text style={{ color: colors.text, fontFamily: FONTS.semibold, fontSize: 13.5 }}>
                          Mask Sensitive Data
                        </Text>
                        <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11 }}>
                          Hide revenue, GSTIN, bank & license key
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={maskEnabled}
                      onValueChange={toggleMask}
                      trackColor={{ false: '#cbd5e1', true: colors.primary }}
                      thumbColor="#ffffff"
                    />
                  </View>

                  <TouchableOpacity style={styles.prefRowBtn} onPress={handleClearCache}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Ionicons name="server-outline" size={18} color={colors.textSecondary} />
                      <View>
                        <Text style={{ color: colors.text, fontFamily: FONTS.semibold, fontSize: 13.5 }}>
                          Clear & Rebuild Local Cache
                        </Text>
                        <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11 }}>
                          Re-fetch fresh data from active portal
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                </Card>
              </>
            ) : null}

            {activeTab === 'SECURITY' ? (
              <>
              <Card style={styles.section}>
                <View style={styles.headLeft}>
                  <Ionicons name="shield-checkmark-outline" size={16} color={colors.primaryText} />
                  <Text style={[styles.cardTitle, { color: colors.text }]}>Security & Admin Lock</Text>
                </View>

                <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <Ionicons name="keypad-outline" size={18} color={colors.textSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontFamily: FONTS.semibold, fontSize: 13.5 }}>
                        Admin 4-Digit PIN
                      </Text>
                      <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11 }}>
                        {pinEnabled
                          ? 'Active — required to open Administration'
                          : 'Off — tap below to set a 4-digit PIN'}
                      </Text>
                    </View>
                  </View>
                  <Badge label={pinEnabled ? 'ON' : 'OFF'} tone={pinEnabled ? 'success' : 'muted'} />
                </View>

                <View style={[styles.btnRow, { marginTop: 10, marginBottom: 10 }]}>
                  <Button
                    title={pinEnabled ? 'Change PIN' : 'Set Admin PIN'}
                    icon="key-outline"
                    variant="secondary"
                    compact
                    onPress={() => setPinModalOpen(true)}
                    style={{ flex: 1 }}
                  />
                  {pinEnabled ? (
                    <Button
                      title="Remove PIN"
                      icon="trash-outline"
                      variant="danger"
                      compact
                      onPress={() =>
                        setConfirmState({
                          title: 'Remove Admin PIN?',
                          message:
                            'Anyone with access to this app will be able to open Master Administration without a PIN.',
                          confirmLabel: 'Remove',
                          tone: 'danger',
                          icon: 'lock-open-outline',
                          action: async () => {
                            setConfirmState(null);
                            await removePin();
                          },
                        })
                      }
                      style={{ flex: 1 }}
                    />
                  ) : null}
                </View>

                <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <Ionicons name="finger-print-outline" size={18} color={colors.textSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontFamily: FONTS.semibold, fontSize: 13.5 }}>
                        Fingerprint Unlock
                      </Text>
                      <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11 }}>
                        Quick biometric unlock for Administration
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={biometricEnabled}
                    onValueChange={(val) => {
                      if (val && !pinEnabled) {
                        setPinModalOpen(true);
                        return;
                      }
                      setBiometricEnabled(val);
                    }}
                    trackColor={{ false: '#cbd5e1', true: colors.primary }}
                    thumbColor="#ffffff"
                  />
                </View>

                <View
                  style={[
                    styles.infoBanner,
                    { backgroundColor: colors.primarySoft, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="information-circle-outline" size={16} color={colors.primaryText} />
                  <Text style={[styles.infoBannerText, { color: colors.primaryText }]}>
                    Your Admin PIN is stored locally on this device only. Clearing app data or uninstalling resets it — OTA updates keep it 100% intact.
                  </Text>
                </View>
              </Card>

              <Card style={styles.section}>
                <View style={styles.sectionHead}>
                  <View style={[styles.headLeft, { marginBottom: 0 }]}>
                    <Ionicons name="document-lock-outline" size={16} color={colors.primaryText} />
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      DPDP Act 2023 Consent
                    </Text>
                  </View>
                  <Badge
                    label={consentReceipt ? `v${consentReceipt.consentVersion}` : 'Pending'}
                    tone={consentReceipt ? 'success' : 'warning'}
                  />
                </View>

                <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 16, marginBottom: 10 }}>
                  {consentReceipt
                    ? `Ticket: ${consentReceipt.ticketId}\nAccepted: ${new Date(consentReceipt.acceptedAt).toLocaleString()}${consentReceipt.ipAddress ? ` · IP: ${consentReceipt.ipAddress}` : ''}`
                    : `Active policy version ${consentPolicy.version} requires confirmation.`}
                </Text>

                <Button
                  title="Review Consent Notice"
                  icon="shield-checkmark-outline"
                  variant="secondary"
                  compact
                  onPress={() => setConsentReviewOpen(true)}
                />
              </Card>
              </>
            ) : null}

            {activeTab === 'ABOUT' ? (
              <>
                <Card style={styles.section}>
                  <View style={styles.sectionHead}>
                    <View style={[styles.headLeft, { marginBottom: 0 }]}>
                      <Ionicons name="cloud-download-outline" size={16} color={colors.primaryText} />
                      <Text style={[styles.cardTitle, { color: colors.text }]}>
                        Updates & Announcements
                      </Text>
                    </View>
                    <Badge
                      label={updateAvailable ? 'Update Ready' : 'v1.0.0'}
                      tone={updateAvailable ? 'warning' : 'success'}
                    />
                  </View>

                  <Text
                    style={{
                      color: colors.textMuted,
                      fontFamily: FONTS.regular,
                      fontSize: 11.5,
                      marginBottom: 12,
                      lineHeight: 16,
                    }}
                  >
                    Install over-the-air updates right inside CargoHub. All your data, offline queue, PIN & settings stay 100% intact.
                  </Text>

                  <View style={styles.btnRow}>
                    <Button
                      title={
                        updateCheckBusy
                          ? 'Checking...'
                          : updateAvailable
                          ? 'Install Update'
                          : 'Check for Updates'
                      }
                      icon={updateAvailable ? 'download-outline' : 'refresh-outline'}
                      variant={updateAvailable ? 'primary' : 'secondary'}
                      loading={updateCheckBusy}
                      compact
                      onPress={
                        updateAvailable ? () => setUpdateModalOpen(true) : handleCheckUpdates
                      }
                      style={{ flex: 1 }}
                    />
                    <Button
                      title="What's New"
                      icon="megaphone-outline"
                      variant="secondary"
                      compact
                      onPress={() => setUpdateModalOpen(true)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </Card>

                <Card style={styles.section}>
                  <View style={styles.headLeft}>
                    <Ionicons name="information-circle-outline" size={16} color={colors.primaryText} />
                    <Text style={[styles.cardTitle, { color: colors.text }]}>About CargoHub</Text>
                  </View>

                  <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
                    <Text style={{ color: colors.textSecondary, fontFamily: FONTS.medium, fontSize: 12.5 }}>
                      App Version
                    </Text>
                    <Text style={{ color: colors.text, fontFamily: FONTS.bold, fontSize: 12.5 }}>
                      1.0.0 (Runtime 1.0.0)
                    </Text>
                  </View>
                  <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
                    <Text style={{ color: colors.textSecondary, fontFamily: FONTS.medium, fontSize: 12.5 }}>
                      Platform
                    </Text>
                    <Text style={{ color: colors.text, fontFamily: FONTS.bold, fontSize: 12.5 }}>
                      {Platform.OS.toUpperCase()} · CargoHub Logistics OS
                    </Text>
                  </View>
                  <View style={[styles.prefRow, { borderBottomColor: colors.border }]}>
                    <Text style={{ color: colors.textSecondary, fontFamily: FONTS.medium, fontSize: 12.5 }}>
                      Data Protection
                    </Text>
                    <Badge label="100% Update Safe" tone="success" />
                  </View>

                  <TouchableOpacity
                    style={styles.prefRowBtn}
                    onPress={() =>
                      Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=CargoHub%20Support`)
                    }
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Ionicons name="mail-outline" size={18} color={colors.primaryText} />
                      <View>
                        <Text style={{ color: colors.text, fontFamily: FONTS.semibold, fontSize: 13 }}>
                          Contact for Plans & Support
                        </Text>
                        <Text style={{ color: colors.primaryText, fontFamily: FONTS.medium, fontSize: 11.5 }}>
                          {SUPPORT_EMAIL}
                        </Text>
                      </View>
                    </View>
                    <Ionicons name="open-outline" size={15} color={colors.textMuted} />
                  </TouchableOpacity>
                </Card>

                <Card style={styles.section}>
                  <View style={styles.headLeft}>
                    <Ionicons name="layers-outline" size={16} color={colors.primaryText} />
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      Features & Module Guide
                    </Text>
                  </View>

                  {APP_FEATURES_GUIDE.map((feat, idx) => (
                    <View
                      key={feat.title}
                      style={[
                        styles.prefRow,
                        {
                          borderBottomColor: colors.border,
                          borderBottomWidth: idx === APP_FEATURES_GUIDE.length - 1 ? 0 : 1,
                          alignItems: 'flex-start',
                        },
                      ]}
                    >
                      <Ionicons
                        name={feat.icon}
                        size={17}
                        color={colors.primaryText}
                        style={{ marginTop: 2, marginRight: 10 }}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontFamily: FONTS.bold, fontSize: 12.5 }}>
                          {feat.title}
                        </Text>
                        <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11, lineHeight: 15.5, marginTop: 1 }}>
                          {feat.description}
                        </Text>
                      </View>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}
          </FadeInView>
        </ResponsiveContainer>
      </ScrollView>

      <ConfirmModal
        visible={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        tone={confirmState?.tone}
        icon={confirmState?.icon}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.action()}
      />

      <AdminLockModal
        visible={pinModalOpen}
        mode="set"
        onCancel={() => setPinModalOpen(false)}
        onSuccess={async (newPin) => {
          await setPin(newPin);
          setPinModalOpen(false);
        }}
      />

      <AppUpdateModal
        visible={updateModalOpen}
        updateAvailable={updateAvailable}
        installing={installingUpdate}
        version={remoteBuild?.version || currentVersion}
        noticeTitle={
          updateAvailable
            ? remoteBuild?.title || 'New Build Available'
            : `CargoHub v${currentVersion} (Build ${currentVersionCode}) — Latest`
        }
        noticeBody={
          updateAvailable
            ? remoteBuild?.message ||
              'A new native APK build is ready to download and install. All data & settings stay 100% intact.'
            : 'You are on the latest native APK build! Small UI/bug fixes are delivered silently via OTA automatically.'
        }
        highlights={
          remoteBuild?.highlights || [
            'Hardware Fingerprint & 4-digit PIN lock for Administration',
            'Dark mode document sheets & interactive splash logo',
            'Tabbed Settings, skeleton loaders & long-pull refresh',
          ]
        }
        onUpdate={handleInstallUpdate}
        onDismiss={() => setUpdateModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fixedHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  topHeader: { marginBottom: 10 },
  pageTitle: { fontFamily: FONTS.extrabold, fontSize: 21, letterSpacing: -0.4 },
  pageSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  tabBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: RADII.sm,
  },
  tabLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  scroll: { padding: 16, paddingBottom: 116 },
  section: { marginBottom: 12 },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headLeft: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  cardTitle: { fontFamily: FONTS.bold, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 42, height: 42, borderRadius: RADII.md, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONTS.extrabold, fontSize: 17 },
  userName: { fontFamily: FONTS.bold, fontSize: 15 },
  userEmail: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  infoGrid: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 12,
  },
  infoCell: { flex: 1 },
  infoLabel: { fontFamily: FONTS.bold, fontSize: 9.5, letterSpacing: 0.6 },
  infoValue: { fontFamily: FONTS.bold, fontSize: 13.5, marginTop: 2 },
  licenseBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 8,
  },
  licenseIconBtn: {
    padding: 3,
  },
  licenseText: { fontFamily: FONTS.semibold, fontSize: 11.5, letterSpacing: 0.3 },
  copiedHint: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    marginBottom: 8,
  },
  profileDrawer: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  queueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  prefRowBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  infoBannerText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
});
