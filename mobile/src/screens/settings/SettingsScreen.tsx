import React, { useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { usePrivacyStore } from '../../store/privacyStore';
import { maskEmail, maskLicenseKey } from '../../utils/masking';
import { STORAGE_KEYS } from '../../services/api';
import { formatShortDate } from '../../constants/cargo';
import { clearSyncQueue } from '../../services/syncService';
import { Badge, Button, Card, Input, ResponsiveContainer } from '../../components/ui';
import { ConfirmModal } from '../../components/ConfirmModal';
import { FadeInView } from '../../components/FadeInView';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

export function SettingsScreen({ navigation }: any) {
  const { colors, mode, toggleTheme } = useThemeStore();
  const { user, logout, updateProfile, syncWithCloud } = useAuthStore();
  const { maskEnabled, toggleMask } = usePrivacyStore();
  const {
    isOnline,
    isSyncing,
    pendingCount,
    lastSyncedAt,
    latencyMs,
    syncAllPortals,
    refreshPendingCount,
  } = useSyncStore();

  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([syncAllPortals(), syncWithCloud().catch(() => {})]);
    } finally {
      setRefreshing(false);
    }
  };
  const [revealLicense, setRevealLicense] = useState(false);
  const [revealEmail, setRevealEmail] = useState(false);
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

  const handleFullSync = async () => {
    const res = await syncAllPortals();
    Alert.alert(res.ok ? 'Sync Complete' : 'Sync Issue', res.summary);
  };

  const handleSyncSubscription = async () => {
    try {
      await syncWithCloud();
      Alert.alert('Subscription Synced', 'Your latest plan & permissions are now active.');
    } catch (err: any) {
      Alert.alert('Sync Failed', err?.message || 'Could not reach cloud subscription service.');
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateProfile({ name, company, department });
      setShowProfileEdit(false);
      Alert.alert('Profile Updated', 'Your profile synced across CargoMS portals.');
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Unable to update profile.');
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
      message: 'Clear locally cached docs, contacts & templates and re-sync fresh data from your active portal?',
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
          <FadeInView>
          <View style={styles.topHeader}>
            <Text style={[styles.pageTitle, { color: colors.text }]}>Settings</Text>
            <Text style={[styles.pageSub, { color: colors.textMuted }]}>
              Account, portal sync, appearance & data
            </Text>
          </View>

          {/* Account & Subscription Card */}
          <Card style={styles.section}>
            <View style={styles.userRow}>
              <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                <Text style={[styles.avatarText, { color: colors.primaryFg }]}>
                  {(user?.name || 'O').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.userName, { color: colors.text }]}>{user?.name || 'Operator'}</Text>
                <TouchableOpacity
                  onPress={() => setRevealEmail((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                >
                  <Text style={[styles.userEmail, { color: colors.textMuted }]}>
                    {revealEmail && !maskEnabled
                      ? user?.email || user?.username || '—'
                      : maskEmail(user?.email || user?.username)}
                  </Text>
                  <Ionicons
                    name={revealEmail && !maskEnabled ? 'eye-off-outline' : 'eye-outline'}
                    size={13}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
              <Badge label={user?.role || 'OPERATOR'} tone={user?.role === 'ADMIN' ? 'info' : 'primary'} />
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
                  {user?.subscriptionExpiresAt ? formatShortDate(user.subscriptionExpiresAt) : '—'}
                </Text>
              </View>
            </View>

            {user?.licenseKey ? (
              <TouchableOpacity
                onPress={() => setRevealLicense((v) => !v)}
                style={[styles.licenseBox, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
              >
                <Ionicons name="key-outline" size={14} color={colors.primaryText} />
                <Text style={[styles.licenseText, { color: colors.textSecondary, flex: 1 }]} selectable>
                  {revealLicense && !maskEnabled ? user.licenseKey : maskLicenseKey(user.licenseKey)}
                </Text>
                <Ionicons
                  name={revealLicense && !maskEnabled ? 'eye-off-outline' : 'eye-outline'}
                  size={15}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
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

          {/* Cloud Sync Status */}
          <Card style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={styles.headLeft}>
                <Ionicons name="cloud-done-outline" size={16} color={colors.primaryText} />
                <Text style={[styles.cardTitle, { color: colors.text }]}>Live Cloud Sync</Text>
              </View>
              <Badge
                label={isOnline ? (latencyMs ? `Online · ${latencyMs}ms` : 'Online') : 'Offline'}
                tone={isOnline ? 'success' : 'warning'}
              />
            </View>

            <Text style={{ color: colors.textMuted, fontSize: 12, fontFamily: FONTS.regular, marginBottom: 10 }}>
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
                <Text style={{ color: colors.textMuted, fontSize: 11, fontFamily: FONTS.regular }}>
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

          {/* Preferences & Storage */}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 116 },
  topHeader: { marginBottom: 12 },
  pageTitle: { fontFamily: FONTS.extrabold, fontSize: 21, letterSpacing: -0.4 },
  pageSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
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
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.xs,
    borderWidth: 1,
    marginTop: 10,
    marginBottom: 10,
  },
  licenseText: { fontFamily: FONTS.semibold, fontSize: 11.5, letterSpacing: 0.3 },
  profileDrawer: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  preset: { borderRadius: RADII.sm, borderWidth: 1, padding: 10, marginBottom: 6 },
  presetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  presetLabel: { fontFamily: FONTS.bold, fontSize: 12 },
  presetUrl: { fontFamily: FONTS.medium, fontSize: 11, marginTop: 2 },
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
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  prefRowBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
  },
});
