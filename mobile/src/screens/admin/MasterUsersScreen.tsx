import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../../store/themeStore';
import {
  createUser,
  extendUserSubscription,
  fetchUsers,
  regenerateUserLicenseKey,
} from '../../services/userService';
import { User } from '../../types';
import { DURATION_PRESETS, SYSTEM_SERVICES, formatShortDate } from '../../constants/cargo';
import { Badge, Button, Card, EmptyState, Input } from '../../components/ui';

export function MasterUsersScreen() {
  const { colors } = useThemeStore();
  const [users, setUsers] = useState<User[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'OPERATOR' | 'ADMIN' | 'VIEWER'>('OPERATOR');
  const [selectedServices, setSelectedServices] = useState<string[]>(['AIR_FREIGHT', 'SALES_BILLING']);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const list = await fetchUsers();
      setUsers(list);
    } catch (err: any) {
      Alert.alert('Admin Error', err?.message || 'Unable to load users.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadUsers();
    }, [loadUsers])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadUsers();
    setRefreshing(false);
  };

  const toggleService = (id: string) => {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleCreateUser = async () => {
    if (!name.trim() || !email.trim() || password.length < 6) {
      Alert.alert('Validation', 'Name, email, and 6+ character password are required.');
      return;
    }
    setSaving(true);
    try {
      await createUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        allowedServices: selectedServices,
      });
      setCreateOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      await loadUsers();
      Alert.alert('User Created', 'User added and synced across all CargoMS portals.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to create user.');
    } finally {
      setSaving(false);
    }
  };

  const handleExtend = (u: User) => {
    Alert.alert(
      `Extend Plan: ${u.name}`,
      'Choose extension duration',
      [
        ...DURATION_PRESETS.slice(0, 3).map((d) => ({
          text: d.label,
          onPress: async () => {
            try {
              await extendUserSubscription(u.id, { duration: d.id });
              await loadUsers();
              Alert.alert('Updated', `Extended ${u.name} by ${d.label}.`);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to extend plan.');
            }
          },
        })),
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleRegenKey = (u: User) => {
    Alert.alert('Regenerate License Key', `Generate a new license key for ${u.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Regenerate',
        onPress: async () => {
          try {
            const res = await regenerateUserLicenseKey(u.id);
            await loadUsers();
            Alert.alert('New License Key', res?.data?.licenseKey || 'Updated successfully.');
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to regenerate key.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={[styles.count, { color: colors.textMuted }]}>
          {users.length} portal user(s)
        </Text>
        <Button title="Add User" icon="person-add-outline" compact onPress={() => setCreateOpen(true)} />
      </View>

      <FlatList
        data={users}
        keyExtractor={(u) => u.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState icon="people-outline" title="No users found" description="Pull down to refresh." />
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <View style={styles.top}>
              <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                <Text style={{ color: colors.primaryText, fontWeight: '800' }}>
                  {(item.name || 'U').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.email, { color: colors.textMuted }]}>
                  {item.email || item.username || '—'}
                </Text>
              </View>
              <Badge label={item.role} tone={item.role === 'ADMIN' ? 'purple' : 'primary'} />
            </View>

            <View style={styles.metaRow}>
              <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                Plan: {item.subscriptionPlan || 'STARTER'} • Exp:{' '}
                {formatShortDate(item.subscriptionExpiresAt)}
              </Text>
              <Badge label={item.isActive ? 'Active' : 'Disabled'} tone={item.isActive ? 'success' : 'danger'} />
            </View>

            {item.licenseKey ? (
              <Text style={[styles.keyText, { color: colors.primaryText }]}>
                Key: {item.licenseKey}
              </Text>
            ) : null}

            <View style={styles.actions}>
              <Button
                title="Extend Plan"
                icon="calendar-outline"
                variant="secondary"
                compact
                onPress={() => handleExtend(item)}
                style={{ flex: 1 }}
              />
              <Button
                title="New Key"
                icon="key-outline"
                variant="secondary"
                compact
                onPress={() => handleRegenKey(item)}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        )}
      />

      {/* Create User Modal */}
      <Modal visible={createOpen} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Create Portal User</Text>
              <TouchableOpacity onPress={() => setCreateOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }}>
              <Input label="Full Name" value={name} onChangeText={setName} />
              <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
              <Input label="Password" secureTextEntry value={password} onChangeText={setPassword} />

              <Text style={[styles.label, { color: colors.textSecondary }]}>Role</Text>
              <View style={styles.roleRow}>
                {(['OPERATOR', 'VIEWER', 'ADMIN'] as const).map((r) => {
                  const active = role === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      onPress={() => setRole(r)}
                      style={[
                        styles.roleChip,
                        { backgroundColor: active ? colors.primary : colors.bgSecondary },
                      ]}
                    >
                      <Text style={{ color: active ? colors.primaryFg : colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                        {r}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Allowed Services</Text>
              <View style={styles.servicesWrap}>
                {SYSTEM_SERVICES.filter((s) => s.id !== 'MASTER_ADMIN').map((svc) => {
                  const active = selectedServices.includes(svc.id);
                  return (
                    <TouchableOpacity
                      key={svc.id}
                      onPress={() => toggleService(svc.id)}
                      style={[
                        styles.svcChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? colors.primaryText : colors.textMuted, fontSize: 11, fontWeight: '600' }}>
                        {svc.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button
                title="Create & Sync User"
                loading={saving}
                onPress={handleCreateUser}
                style={{ marginTop: 14 }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingBottom: 8 },
  count: { fontSize: 13, fontWeight: '600' },
  list: { padding: 16, paddingTop: 4, paddingBottom: 32 },
  card: { marginBottom: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 34, height: 34, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 13.5, fontWeight: '700' },
  email: { fontSize: 11, marginTop: 1 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  keyText: { fontSize: 11, fontWeight: '700', marginTop: 5 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 12, borderTopRightRadius: 12, borderWidth: 1, padding: 18, paddingBottom: 28 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '800' },
  label: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 5 },
  roleRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  roleChip: { flex: 1, paddingVertical: 7, borderRadius: 4, alignItems: 'center' },
  servicesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  svcChip: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 4, borderWidth: 1 },
});
