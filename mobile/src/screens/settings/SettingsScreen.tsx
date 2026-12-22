import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { PORTAL_PRESETS, formatShortDate } from '../../constants/cargo';
import { clearSyncQueue } from '../../services/syncService';
import { Badge, Button, Card, Input } from '../../components/ui';

export function SettingsScreen({ navigation }: any) {
  const { colors, mode, toggleTheme } = useThemeStore();
  const { user, logout, updateProfile, syncWithCloud } = useAuthStore();
  const {
    portalUrl,
    isOnline,
    isSyncing,
    pendingCount,
    lastSyncedAt,
    latencyMs,
    updatePortalUrl,
    checkConnection,
    syncAllPortals,
    refreshPendingCount,
  } = useSyncStore();

  const [urlInput, setUrlInput] = useState(portalUrl);
  const [testing, setTesting] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [company, setCompany] = useState(user?.company || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const handleTest = async () => {
    await updatePortalUrl(urlInput);
    setTesting(true);
    const res = await checkConnection();
    setTesting(false);
    Alert.alert(res.ok ? 'Portal Connected' : 'Connection Failed', res.message);
  };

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
      Alert.alert('Profile Updated', 'Your profile synced across CargoMS portals.');
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleClearQueue = () => {
    Alert.alert('Clear Offline Queue', 'Discard all unsynced offline changes?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          await clearSyncQueue();
          await refreshPendingCount();
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Sign out of CargoMS Mobile?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.pageTitle, { color: colors.text }]}>Settings & Portal Sync</Text>
        <Text style={[styles.pageSub, { color: colors.textMuted }]}>
          Connect Web, Desktop, and Mobile seamlessly.
        </Text>

        {/* User / Subscription Summary */}
        <Card style={styles.section}>
          <View style={styles.userRow}>
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              <Text style={styles.avatarText}>{(user?.name || 'O').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.userName, { color: colors.text }]}>{user?.name || 'Operator'}</Text>
              <Text style={[styles.userEmail, { color: colors.textMuted }]}>
                {user?.email || user?.username || '—'}
              </Text>
            </View>
            <Badge label={user?.role || 'OPERATOR'} tone={user?.role === 'ADMIN' ? 'purple' : 'primary'} />
          </View>
          <View style={[styles.subInfo, { borderTopColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              Plan: <Text style={{ fontWeight: '700' }}>{user?.subscriptionPlan || 'STARTER'}</Text>
              {user?.subscriptionExpiresAt ? `  •  Exp: ${formatShortDate(user.subscriptionExpiresAt)}` : ''}
            </Text>
            <TouchableOpacity onPress={handleSyncSubscription}>
              <Text style={{ color: colors.primaryText, fontSize: 12, fontWeight: '700' }}>
                Refresh Plan
              </Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Multi-Portal Sync Center */}
        <Card style={styles.section}>
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Portal Sync Center</Text>
            <Badge
              label={isOnline ? (latencyMs ? `Online • ${latencyMs}ms` : 'Online') : 'Offline'}
              tone={isOnline ? 'success' : 'warning'}
            />
          </View>

          <Text style={[styles.helper, { color: colors.textMuted }]}>
            Switch between Cloud Web Portal, local LAN server, or Desktop embedded sync server.
          </Text>

          {PORTAL_PRESETS.map((preset) => {
            const active = urlInput.trim() === preset.url;
            return (
              <TouchableOpacity
                key={preset.id}
                onPress={() => setUrlInput(preset.url)}
                style={[
                  styles.preset,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.presetLabel, { color: colors.text }]}>{preset.label}</Text>
                <Text style={[styles.presetUrl, { color: colors.primaryText }]}>{preset.url}</Text>
              </TouchableOpacity>
            );
          })}

          <Input
            label="Active Portal API URL"
            value={urlInput}
            onChangeText={setUrlInput}
            autoCapitalize="none"
            autoCorrect={false}
            containerStyle={{ marginTop: 6 }}
          />

          <View style={styles.btnRow}>
            <Button
              title="Test & Save"
              icon="pulse-outline"
              variant="secondary"
              compact
              loading={testing}
              onPress={handleTest}
              style={{ flex: 1 }}
            />
            <Button
              title="Sync All Now"
              icon="sync-outline"
              compact
              loading={isSyncing}
              onPress={handleFullSync}
              style={{ flex: 1 }}
            />
          </View>

          <View style={[styles.queueRow, { borderTopColor: colors.border }]}>
            <View>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                Offline Queue: {pendingCount} pending
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                Last synced: {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Never'}
              </Text>
            </View>
            {pendingCount > 0 ? (
              <TouchableOpacity onPress={handleClearQueue}>
                <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Clear</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </Card>

        {/* Appearance */}
        <Card style={styles.section}>
          <View style={styles.switchRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons
                name={mode === 'dark' ? 'moon' : 'sunny'}
                size={20}
                color={mode === 'dark' ? colors.primaryText : '#d97706'}
              />
              <View>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                  Dark Mode
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                  Matches CargoMS Desktop & Web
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
        </Card>

        {/* Profile Editor */}
        <Card style={styles.section}>
          <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 10 }]}>
            Edit Profile
          </Text>
          <Input label="Full Name" value={name} onChangeText={setName} />
          <Input label="Company" value={company} onChangeText={setCompany} />
          <Input label="Department" value={department} onChangeText={setDepartment} />
          <Button
            title="Save Profile"
            icon="save-outline"
            variant="secondary"
            loading={savingProfile}
            onPress={handleSaveProfile}
          />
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  pageTitle: { fontSize: 22, fontWeight: '800' },
  pageSub: { fontSize: 12, marginTop: 2, marginBottom: 14 },
  section: { marginBottom: 12 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  userName: { fontSize: 15, fontWeight: '800' },
  userEmail: { fontSize: 12, marginTop: 1 },
  subInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  helper: { fontSize: 12, lineHeight: 17, marginBottom: 10 },
  preset: { borderRadius: 10, borderWidth: 1, padding: 10, marginBottom: 6 },
  presetLabel: { fontSize: 12, fontWeight: '700' },
  presetUrl: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  btnRow: { flexDirection: 'row', gap: 10 },
  queueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
