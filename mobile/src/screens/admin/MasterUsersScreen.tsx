import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useThemeStore } from '../../store/themeStore';
import { usePrivacyStore } from '../../store/privacyStore';
import { useSecurityStore } from '../../store/securityStore';
import { maskEmail, maskLicenseKey } from '../../utils/masking';
import { AdminLockModal } from '../../components/AdminLockModal';
import {
  createUser,
  deleteUser,
  extendUserSubscription,
  fetchUserActivityLogs,
  fetchUsers,
  regenerateUserLicenseKey,
  updateUser,
  updateUserPassword,
} from '../../services/userService';
import { User } from '../../types';
import {
  DURATION_PRESETS,
  SUBSCRIPTION_PLANS,
  SYSTEM_SERVICES,
  formatShortDate,
} from '../../constants/cargo';
import { Badge, Button, Card, EmptyState, Input } from '../../components/ui';
import { ConfirmModal } from '../../components/ConfirmModal';
import { UserListSkeleton } from '../../components/Skeleton';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

type RoleFilter = 'ALL' | 'ADMIN' | 'OPERATOR' | 'VIEWER';
type StatusFilter = 'ALL' | 'ACTIVE' | 'DISABLED' | 'EXPIRED';

type NoticeState = {
  title: string;
  message: string;
  tone: 'primary' | 'success' | 'warning' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  highlight?: string;
} | null;

type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone: 'primary' | 'danger' | 'warning' | 'success';
  icon?: keyof typeof Ionicons.glyphMap;
  action: () => Promise<void> | void;
} | null;

function isExpired(u: User) {
  if (!u.subscriptionExpiresAt) return false;
  return new Date(u.subscriptionExpiresAt).getTime() < Date.now();
}

export function MasterUsersScreen({ navigation }: any) {
  const { colors } = useThemeStore();
  const { maskEnabled, toggleMask } = usePrivacyStore();
  const { pinEnabled, biometricEnabled, verifyPin, loaded: securityLoaded, loadSecurity } =
    useSecurityStore();

  const [unlocked, setUnlocked] = useState(false);

  React.useEffect(() => {
    if (!securityLoaded) loadSecurity();
  }, [securityLoaded, loadSecurity]);

  React.useEffect(() => {
    if (securityLoaded && !pinEnabled) {
      setUnlocked(true);
    }
  }, [securityLoaded, pinEnabled]);

  const handleBiometricUnlock = React.useCallback(async () => {
    if (Platform.OS === 'web') {
      showNotice('Not Supported on Web', 'Use your 4-digit Admin PIN on web browsers.', 'primary');
      return;
    }
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        showNotice('No Biometric Sensor', 'This device does not have fingerprint or face hardware. Please use your 4-digit PIN.', 'warning');
        return;
      }
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) {
        showNotice('No Biometrics Enrolled', 'Add a fingerprint or face unlock in your phone settings first, or use your 4-digit PIN.', 'warning');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Master Administration',
        fallbackLabel: 'Use Admin PIN',
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
      });
      if (result.success) {
        setUnlocked(true);
      }
    } catch (err: any) {
      showNotice('Biometric Error', err?.message || 'Unable to verify fingerprint. Please use your PIN.', 'warning');
    }
  }, []);

  // Auto-prompt fingerprint once when Administration opens with biometrics enabled
  const bioPromptedRef = React.useRef(false);
  React.useEffect(() => {
    if (
      securityLoaded &&
      pinEnabled &&
      biometricEnabled &&
      !unlocked &&
      Platform.OS !== 'web' &&
      !bioPromptedRef.current
    ) {
      bioPromptedRef.current = true;
      handleBiometricUnlock();
    }
  }, [securityLoaded, pinEnabled, biometricEnabled, unlocked, handleBiometricUnlock]);

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & filters
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [planFilter, setPlanFilter] = useState<string>('ALL');

  // Custom feedback modals (replaces native Alert.alert everywhere)
  const [notice, setNotice] = useState<NoticeState>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Create User Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [company, setCompany] = useState('');
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'OPERATOR' | 'ADMIN' | 'VIEWER'>('OPERATOR');
  const [plan, setPlan] = useState('STARTER');
  const [duration, setDuration] = useState('1_MONTH');
  const [selectedServices, setSelectedServices] = useState<string[]>([
    'AIR_FREIGHT',
    'SALES_BILLING',
  ]);
  const [saving, setSaving] = useState(false);

  // User Details & Actions Modal (opened when clicking a user card)
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Edit User Modal
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editRole, setEditRole] = useState<'OPERATOR' | 'ADMIN' | 'VIEWER'>('OPERATOR');
  const [editPlan, setEditPlan] = useState('STARTER');
  const [editActive, setEditActive] = useState(true);
  const [editServices, setEditServices] = useState<string[]>([]);
  const [editSaving, setEditSaving] = useState(false);

  // Extend Plan Modal (works identically on Web, iOS, Android)
  const [extendTarget, setExtendTarget] = useState<User | null>(null);
  const [extendDuration, setExtendDuration] = useState('1_MONTH');
  const [extendPlan, setExtendPlan] = useState('STARTER');
  const [extendSaving, setExtendSaving] = useState(false);

  // Reset Password Modal
  const [pwTarget, setPwTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Activity Logs Modal
  const [logsTarget, setLogsTarget] = useState<User | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);

  const showNotice = (
    title: string,
    message: string,
    tone: 'primary' | 'success' | 'warning' | 'danger' = 'primary',
    highlight?: string
  ) => {
    setNotice({ title, message, tone, highlight });
  };

  const loadUsers = useCallback(async () => {
    try {
      const list = await fetchUsers();
      setUsers(list);
    } catch (err: any) {
      showNotice('Admin Error', err?.message || 'Unable to load portal users.', 'danger');
    } finally {
      setLoading(false);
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

  const toggleService = (
    id: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter === 'ACTIVE' && !u.isActive) return false;
      if (statusFilter === 'DISABLED' && u.isActive) return false;
      if (statusFilter === 'EXPIRED' && !isExpired(u)) return false;
      if (planFilter !== 'ALL' && (u.subscriptionPlan || 'STARTER') !== planFilter) return false;
      if (!q) return true;
      const hay = [
        u.name,
        u.email,
        u.username,
        u.company,
        u.department,
        u.licenseKey,
        u.subscriptionPlan,
        u.role,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [users, search, roleFilter, statusFilter, planFilter]);

  const activeFilterCount =
    (roleFilter !== 'ALL' ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0) +
    (planFilter !== 'ALL' ? 1 : 0);

  const hasAnyFilter = Boolean(search.trim()) || activeFilterCount > 0;

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
    setPlanFilter('ALL');
  };

  const stats = useMemo(() => {
    const active = users.filter((u) => u.isActive).length;
    const disabled = users.filter((u) => !u.isActive).length;
    const expired = users.filter((u) => isExpired(u)).length;
    return { total: users.length, active, disabled, expired };
  }, [users]);

  const openCreateModal = () => {
    setName('');
    setEmail('');
    setUsername('');
    setCompany('');
    setDepartment('');
    setPassword('');
    setRole('OPERATOR');
    setPlan('STARTER');
    setDuration('1_MONTH');
    setSelectedServices(['AIR_FREIGHT', 'SALES_BILLING']);
    setCreateOpen(true);
  };

  const handleCreateUser = () => {
    if (!name.trim() || (!email.trim() && !username.trim()) || password.length < 6) {
      showNotice(
        'Validation Error',
        'Full name, email (or username), and a 6+ character password are required.',
        'warning'
      );
      return;
    }
    const targetName = name.trim();
    setConfirm({
      title: 'Create Portal User?',
      message: `Create ${role} account for "${targetName}" with plan ${plan.replace(/_/g, ' ')}?`,
      confirmLabel: 'Yes, Create',
      cancelLabel: 'Cancel',
      tone: 'success',
      icon: 'person-add-outline',
      action: async () => {
        setSaving(true);
        try {
          await createUser({
            name: targetName,
            email: email.trim() || undefined,
            username: username.trim() || undefined,
            company: company.trim() || undefined,
            department: department.trim() || undefined,
            password,
            role,
            subscriptionPlan: plan,
            subscriptionDuration: duration,
            allowedServices: selectedServices,
          });
          setCreateOpen(false);
          await loadUsers();
          showNotice('User Created', 'Portal user created and synced across CargoMS.', 'success');
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const openEditModal = (u: User) => {
    setEditTarget(u);
    setEditName(u.name || '');
    setEditEmail(u.email || '');
    setEditUsername(u.username || '');
    setEditCompany(u.company || '');
    setEditDepartment(u.department || '');
    setEditRole(u.role || 'OPERATOR');
    setEditPlan(u.subscriptionPlan || 'STARTER');
    setEditActive(Boolean(u.isActive));
    setEditServices(Array.isArray(u.allowedServices) ? u.allowedServices : []);
  };

  const handleSaveEdit = () => {
    if (!editTarget) return;
    if (!editName.trim()) {
      showNotice('Validation Error', 'Name is required.', 'warning');
      return;
    }
    const target = editTarget;
    const nextName = editName.trim();
    setConfirm({
      title: 'Save User Changes?',
      message: `Update "${nextName}" (Role: ${editRole}, Plan: ${editPlan.replace(/_/g, ' ')}, Status: ${editActive ? 'Active' : 'Disabled'})?`,
      confirmLabel: 'Yes, Save',
      cancelLabel: 'Cancel',
      tone: 'primary',
      icon: 'save-outline',
      action: async () => {
        setEditSaving(true);
        try {
          await updateUser(target.id, {
            name: nextName,
            email: editEmail.trim() || undefined,
            username: editUsername.trim() || undefined,
            company: editCompany.trim() || undefined,
            department: editDepartment.trim() || undefined,
            role: editRole,
            subscriptionPlan: editPlan,
            isActive: editActive,
            allowedServices: editServices,
          });
          setEditTarget(null);
          await loadUsers();
          showNotice('User Updated', `${nextName} has been updated.`, 'success');
        } finally {
          setEditSaving(false);
        }
      },
    });
  };

  const openExtendModal = (u: User) => {
    setExtendTarget(u);
    setExtendPlan(u.subscriptionPlan || 'STARTER');
    setExtendDuration('1_MONTH');
  };

  const handleConfirmExtend = () => {
    if (!extendTarget) return;
    const target = extendTarget;
    const label =
      DURATION_PRESETS.find((d) => d.id === extendDuration)?.label || extendDuration;
    const chosenPlan = extendPlan;
    const chosenDuration = extendDuration;
    setConfirm({
      title: 'Extend Subscription Plan?',
      message: `Extend "${target.name}" by ${label} on the ${chosenPlan.replace(/_/g, ' ')} plan?`,
      confirmLabel: 'Yes, Extend',
      cancelLabel: 'Cancel',
      tone: 'warning',
      icon: 'calendar-outline',
      action: async () => {
        setExtendSaving(true);
        try {
          await extendUserSubscription(target.id, {
            duration: chosenDuration,
            plan: chosenPlan,
          });
          setExtendTarget(null);
          await loadUsers();
          showNotice(
            'Subscription Extended',
            `Extended ${target.name} by ${label} (${chosenPlan.replace(/_/g, ' ')}).`,
            'success'
          );
        } finally {
          setExtendSaving(false);
        }
      },
    });
  };

  const handleRegenKey = (u: User) => {
    setConfirm({
      title: 'Regenerate License Key?',
      message: `Generate a brand-new license key for ${u.name}? The old key will stop working immediately.`,
      confirmLabel: 'Generate Key',
      tone: 'warning',
      icon: 'key-outline',
      action: async () => {
        const res = await regenerateUserLicenseKey(u.id);
        await loadUsers();
        const newKey =
          res?.data?.licenseKey || res?.licenseKey || res?.user?.licenseKey || '';
        showNotice(
          'New License Key Generated',
          `License key updated for ${u.name}.`,
          'success',
          newKey || undefined
        );
      },
    });
  };

  const handleToggleActive = (u: User) => {
    const next = !u.isActive;
    setConfirm({
      title: next ? 'Enable User?' : 'Disable User?',
      message: next
        ? `Restore portal access for ${u.name}?`
        : `Block portal login for ${u.name}? They will not be able to sign in until re-enabled.`,
      confirmLabel: next ? 'Enable' : 'Disable',
      tone: next ? 'success' : 'warning',
      icon: next ? 'checkmark-circle-outline' : 'ban-outline',
      action: async () => {
        await updateUser(u.id, { isActive: next });
        await loadUsers();
        showNotice(
          next ? 'User Enabled' : 'User Disabled',
          `${u.name} is now ${next ? 'active' : 'disabled'}.`,
          next ? 'success' : 'warning'
        );
      },
    });
  };

  const handleSavePassword = () => {
    if (!pwTarget) return;
    if (newPassword.length < 6) {
      showNotice('Validation Error', 'New password must be at least 6 characters.', 'warning');
      return;
    }
    const target = pwTarget;
    const passwordToSave = newPassword;
    setConfirm({
      title: 'Reset User Password?',
      message: `Set a new password for "${target.name}"? They will need to use it on their next login.`,
      confirmLabel: 'Yes, Reset',
      cancelLabel: 'Cancel',
      tone: 'warning',
      icon: 'lock-closed-outline',
      action: async () => {
        setPwSaving(true);
        try {
          await updateUserPassword(target.id, passwordToSave);
          setPwTarget(null);
          setNewPassword('');
          showNotice('Password Updated', `Password reset successfully for ${target.name}.`, 'success');
        } finally {
          setPwSaving(false);
        }
      },
    });
  };

  const openLogsModal = async (u: User) => {
    setLogsTarget(u);
    setLogs([]);
    setLogsLoading(true);
    try {
      const list = await fetchUserActivityLogs(u.id);
      setLogs(list);
    } catch (err: any) {
      showNotice('Logs Error', err?.message || 'Unable to load activity logs.', 'danger');
    } finally {
      setLogsLoading(false);
    }
  };

  const handleDeleteUser = (u: User) => {
    setConfirm({
      title: 'Delete Portal User?',
      message: `Permanently delete ${u.name}? This action cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      icon: 'trash-outline',
      action: async () => {
        await deleteUser(u.id);
        await loadUsers();
        showNotice('User Deleted', `${u.name} has been removed from CargoMS.`, 'success');
      },
    });
  };

  const executeConfirm = async () => {
    if (!confirm) return;
    setConfirmBusy(true);
    try {
      await confirm.action();
      setConfirm(null);
    } catch (err: any) {
      setConfirm(null);
      showNotice('Action Failed', err?.message || 'Something went wrong.', 'danger');
    } finally {
      setConfirmBusy(false);
    }
  };

  const noticePalette = notice
    ? {
        primary: { bg: colors.primarySoft, fg: colors.primaryText, btn: colors.primary, icon: 'information-circle-outline' as const },
        success: { bg: colors.successSoft, fg: colors.success, btn: colors.success, icon: 'checkmark-circle-outline' as const },
        warning: { bg: colors.warningSoft, fg: colors.warning, btn: colors.warning, icon: 'alert-circle-outline' as const },
        danger: { bg: colors.dangerSoft, fg: colors.danger, btn: colors.danger, icon: 'close-circle-outline' as const },
      }[notice.tone]
    : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      {/* Fixed Header + Search + Filters */}
      <View style={styles.topArea}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.count, { color: colors.text }]}>
              {filteredUsers.length} of {users.length} portal user(s)
            </Text>
            <Text style={[styles.subCount, { color: colors.textMuted }]}>
              {stats.active} active · {stats.disabled} disabled · {stats.expired} expired
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <TouchableOpacity
              onPress={toggleMask}
              style={[
                styles.maskBtn,
                {
                  backgroundColor: maskEnabled ? colors.primarySoft : colors.card,
                  borderColor: maskEnabled ? colors.primary : colors.borderStrong,
                },
              ]}
              accessibilityLabel="Toggle sensitive data masking"
            >
              <Ionicons
                name={maskEnabled ? 'eye-off-outline' : 'eye-outline'}
                size={16}
                color={maskEnabled ? colors.primaryText : colors.textSecondary}
              />
            </TouchableOpacity>
            <Button
              title="Add User"
              icon="person-add-outline"
              compact
              onPress={openCreateModal}
            />
          </View>
        </View>

        {/* Search + Filter Toggle */}
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: colors.card,
                borderColor: searchFocused ? colors.primary : colors.borderStrong,
              },
            ]}
          >
            <Ionicons
              name="search-outline"
              size={17}
              color={searchFocused ? colors.primaryText : colors.textMuted}
            />
            <TextInput
              placeholder="Search name, email, key, plan..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              autoCorrect={false}
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.text }]}
            />
            {search ? (
              <TouchableOpacity
                onPress={() => setSearch('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={17} color={colors.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => setShowFilters((v) => !v)}
            style={[
              styles.filterBtn,
              {
                backgroundColor: showFilters || activeFilterCount > 0 ? colors.primary : colors.card,
                borderColor: showFilters || activeFilterCount > 0 ? colors.primary : colors.borderStrong,
              },
            ]}
            accessibilityLabel="Toggle user filters"
          >
            <Ionicons
              name={showFilters ? 'options' : 'options-outline'}
              size={18}
              color={showFilters || activeFilterCount > 0 ? colors.primaryFg : colors.text}
            />
            {activeFilterCount > 0 ? (
              <View style={[styles.filterBadge, { backgroundColor: colors.warning }]}>
                <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* Collapsible Filter Panel */}
        {showFilters ? (
          <View
            style={[
              styles.filterPanel,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.filterHead}>
              <Text style={[styles.label, { color: colors.textMuted, marginBottom: 0 }]}>
                ROLE
              </Text>
              {hasAnyFilter ? (
                <TouchableOpacity onPress={resetFilters}>
                  <Text style={[styles.resetText, { color: colors.primaryText }]}>Reset All</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.chipWrap}>
              {(['ALL', 'ADMIN', 'OPERATOR', 'VIEWER'] as RoleFilter[]).map((r) => {
                const active = roleFilter === r;
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setRoleFilter(r)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.primaryText : colors.textSecondary },
                      ]}
                    >
                      {r === 'ALL' ? 'All Roles' : r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: colors.textMuted, marginTop: 10 }]}>STATUS</Text>
            <View style={styles.chipWrap}>
              {(['ALL', 'ACTIVE', 'DISABLED', 'EXPIRED'] as StatusFilter[]).map((st) => {
                const active = statusFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatusFilter(st)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.primaryText : colors.textSecondary },
                      ]}
                    >
                      {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: colors.textMuted, marginTop: 10 }]}>PLAN</Text>
            <View style={styles.chipWrap}>
              {[{ id: 'ALL', label: 'All Plans' }, ...SUBSCRIPTION_PLANS].map((p) => {
                const active = planFilter === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setPlanFilter(p.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.primaryText : colors.textSecondary },
                      ]}
                    >
                      {p.id === 'ALL' ? 'All' : p.id.replace(/_/g, ' ')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

      <FlatList
        data={loading || refreshing ? [] : filteredUsers}
        keyExtractor={(u) => u.id}
        contentContainerStyle={styles.list}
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
        ListEmptyComponent={
          loading || refreshing ? (
            <UserListSkeleton count={4} />
          ) : hasAnyFilter ? (
            <EmptyState
              icon="search-outline"
              title="No matching users"
              description="Try another search term or reset filters."
              actionLabel="Clear Filters"
              onAction={resetFilters}
            />
          ) : (
            <EmptyState
              icon="people-outline"
              title="No users found"
              description="Pull down to refresh."
            />
          )
        }
        renderItem={({ item }) => {
          const expired = isExpired(item);
          return (
            <Card style={styles.card} onPress={() => setSelectedUser(item)}>
              <View style={styles.top}>
                <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.avatarText, { color: colors.primaryText }]}>
                    {(item.name || 'U').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.email, { color: colors.textMuted }]} numberOfLines={1}>
                    {maskEnabled
                      ? maskEmail(item.email || item.username || '—')
                      : item.email || item.username || '—'}
                  </Text>
                </View>
                <Badge label={item.role} tone={item.role === 'ADMIN' ? 'purple' : 'primary'} />
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </View>

              <View style={styles.metaRow}>
                <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                  Plan: {item.subscriptionPlan || 'STARTER'} · Exp:{' '}
                  {formatShortDate(item.subscriptionExpiresAt)}
                </Text>
                <View style={{ flexDirection: 'row', gap: 5 }}>
                  {expired ? <Badge label="Expired" tone="warning" /> : null}
                  <Badge
                    label={item.isActive ? 'Active' : 'Disabled'}
                    tone={item.isActive ? 'success' : 'danger'}
                  />
                </View>
              </View>

              {item.licenseKey ? (
                <Text style={[styles.keyText, { color: colors.primaryText }]} numberOfLines={1}>
                  Key: {maskEnabled ? maskLicenseKey(item.licenseKey) : item.licenseKey}
                </Text>
              ) : null}

              {/* Quick Actions Only */}
              <View style={styles.actions}>
                <Button
                  title="Extend Plan"
                  icon="calendar-outline"
                  variant="secondary"
                  compact
                  onPress={() => openExtendModal(item)}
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
          );
        }}
      />

      {/* User Details & All Actions Modal */}
      <Modal
        visible={Boolean(selectedUser)}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedUser(null)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedUser(null)} />
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}>
            {selectedUser ? (() => {
              const liveUser = users.find((u) => u.id === selectedUser.id) || selectedUser;
              const expired = isExpired(liveUser);
              return (
                <>
                  <View style={styles.sheetHead}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <View style={[styles.avatar, { backgroundColor: colors.primarySoft, width: 40, height: 40 }]}>
                        <Text style={[styles.avatarText, { color: colors.primaryText, fontSize: 16 }]}>
                          {(liveUser.name || 'U').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={1}>
                          {liveUser.name}
                        </Text>
                        <Text style={[styles.email, { color: colors.textMuted }]} numberOfLines={1}>
                          {maskEnabled
                            ? maskEmail(liveUser.email || liveUser.username || '—')
                            : liveUser.email || liveUser.username || '—'}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => setSelectedUser(null)}>
                      <Ionicons name="close" size={22} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  <ScrollView
                    style={styles.modalScroll}
                    contentContainerStyle={styles.modalScrollContent}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator
                    keyboardShouldPersistTaps="handled"
                    bounces
                    overScrollMode="always"
                  >
                    {/* Summary Badges */}
                    <View style={[styles.chipWrap, { marginBottom: 12 }]}>
                      <Badge label={liveUser.role} tone={liveUser.role === 'ADMIN' ? 'purple' : 'primary'} />
                      <Badge
                        label={liveUser.isActive ? 'Active' : 'Disabled'}
                        tone={liveUser.isActive ? 'success' : 'danger'}
                      />
                      {expired ? <Badge label="Expired" tone="warning" /> : null}
                      <Badge label={liveUser.subscriptionPlan || 'STARTER'} tone="info" />
                    </View>

                    {/* Info Box */}
                    <View style={[styles.detailBox, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}>
                      <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                        <Text style={{ fontFamily: FONTS.bold, color: colors.text }}>Expiry: </Text>
                        {formatShortDate(liveUser.subscriptionExpiresAt)}
                      </Text>
                      {liveUser.company ? (
                        <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                          <Text style={{ fontFamily: FONTS.bold, color: colors.text }}>Company: </Text>
                          {liveUser.company}
                        </Text>
                      ) : null}
                      {liveUser.department ? (
                        <Text style={[styles.detailLine, { color: colors.textSecondary }]}>
                          <Text style={{ fontFamily: FONTS.bold, color: colors.text }}>Department: </Text>
                          {liveUser.department}
                        </Text>
                      ) : null}
                      {liveUser.licenseKey ? (
                        <Text style={[styles.detailLine, { color: colors.primaryText, fontFamily: FONTS.bold }]} selectable>
                          Key: {maskEnabled ? maskLicenseKey(liveUser.licenseKey) : liveUser.licenseKey}
                        </Text>
                      ) : null}
                    </View>

                    {/* Allowed Services */}
                    {Array.isArray(liveUser.allowedServices) && liveUser.allowedServices.length > 0 ? (
                      <View style={{ marginBottom: 14 }}>
                        <Text style={[styles.label, { color: colors.textMuted }]}>Allowed Services</Text>
                        <View style={styles.chipWrap}>
                          {liveUser.allowedServices.map((svc) => (
                            <View
                              key={svc}
                              style={[
                                styles.chip,
                                { backgroundColor: colors.primarySoft, borderColor: colors.border },
                              ]}
                            >
                              <Text style={[styles.chipText, { color: colors.primaryText }]}>
                                {svc.replace(/_/g, ' ')}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null}

                    {/* All Management Options */}
                    <Text style={[styles.label, { color: colors.textMuted }]}>Manage User</Text>
                    <View style={{ gap: 7 }}>
                      <Button
                        title="Edit User Details & Services"
                        icon="create-outline"
                        variant="secondary"
                        compact
                        onPress={() => {
                          setSelectedUser(null);
                          openEditModal(liveUser);
                        }}
                      />
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Button
                          title="Extend Plan"
                          icon="calendar-outline"
                          variant="secondary"
                          compact
                          onPress={() => {
                            setSelectedUser(null);
                            openExtendModal(liveUser);
                          }}
                          style={{ flex: 1 }}
                        />
                        <Button
                          title="New Key"
                          icon="key-outline"
                          variant="secondary"
                          compact
                          onPress={() => handleRegenKey(liveUser)}
                          style={{ flex: 1 }}
                        />
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Button
                          title="Reset Password"
                          icon="lock-closed-outline"
                          variant="secondary"
                          compact
                          onPress={() => {
                            setSelectedUser(null);
                            setPwTarget(liveUser);
                            setNewPassword('');
                          }}
                          style={{ flex: 1 }}
                        />
                        <Button
                          title="Activity Logs"
                          icon="time-outline"
                          variant="secondary"
                          compact
                          onPress={() => {
                            setSelectedUser(null);
                            openLogsModal(liveUser);
                          }}
                          style={{ flex: 1 }}
                        />
                      </View>
                      <Button
                        title={liveUser.isActive ? 'Disable Account' : 'Enable Account'}
                        icon={liveUser.isActive ? 'ban-outline' : 'checkmark-circle-outline'}
                        variant={liveUser.isActive ? 'secondary' : 'success'}
                        compact
                        onPress={() => handleToggleActive(liveUser)}
                      />
                      <Button
                        title="Delete User"
                        icon="trash-outline"
                        variant="danger"
                        compact
                        onPress={() => {
                          setSelectedUser(null);
                          handleDeleteUser(liveUser);
                        }}
                      />
                    </View>
                  </ScrollView>
                </>
              );
            })() : null}
          </View>
        </View>
      </Modal>

      {/* Custom Create User Modal */}
      <Modal visible={createOpen} animationType="fade" transparent onRequestClose={() => setCreateOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCreateOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Create Portal User</Text>
              <TouchableOpacity onPress={() => setCreateOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
              bounces
              overScrollMode="always"
            >
              <Input label="Full Name *" value={name} onChangeText={setName} />
              <Input label="Email *" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
              <Input label="Username (optional)" autoCapitalize="none" value={username} onChangeText={setUsername} />
              <Input label="Password (6+ chars) *" secureTextEntry value={password} onChangeText={setPassword} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input label="Company" value={company} onChangeText={setCompany} containerStyle={{ flex: 1 }} />
                <Input label="Department" value={department} onChangeText={setDepartment} containerStyle={{ flex: 1 }} />
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Role</Text>
              <View style={styles.roleRow}>
                {(['OPERATOR', 'VIEWER', 'ADMIN'] as const).map((r) => {
                  const active = role === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      onPress={() => setRole(r)}
                      style={[styles.roleChip, { backgroundColor: active ? colors.primary : colors.bgSecondary }]}
                    >
                      <Text style={[styles.roleChipText, { color: active ? colors.primaryFg : colors.textSecondary }]}>
                        {r}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Initial Plan</Text>
              <View style={[styles.servicesWrap, { marginBottom: 10 }]}>
                {SUBSCRIPTION_PLANS.map((p) => {
                  const active = plan === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      onPress={() => setPlan(p.id)}
                      style={[
                        styles.svcChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? colors.primaryText : colors.textMuted }]}>
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Initial Duration</Text>
              <View style={[styles.servicesWrap, { marginBottom: 10 }]}>
                {DURATION_PRESETS.map((d) => {
                  const active = duration === d.id;
                  return (
                    <TouchableOpacity
                      key={d.id}
                      onPress={() => setDuration(d.id)}
                      style={[
                        styles.svcChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? colors.primaryText : colors.textMuted }]}>
                        {d.label}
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
                      onPress={() => toggleService(svc.id, setSelectedServices)}
                      style={[
                        styles.svcChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? colors.primaryText : colors.textMuted }]}>
                        {svc.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button
                title="Create User"
                loading={saving}
                onPress={handleCreateUser}
                style={{ marginTop: 14 }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Custom Edit User Modal */}
      <Modal visible={Boolean(editTarget)} animationType="fade" transparent onRequestClose={() => setEditTarget(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditTarget(null)} />
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Edit User</Text>
              <TouchableOpacity onPress={() => setEditTarget(null)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
              bounces
              overScrollMode="always"
            >
              <Input label="Full Name *" value={editName} onChangeText={setEditName} />
              <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={editEmail} onChangeText={setEditEmail} />
              <Input label="Username" autoCapitalize="none" value={editUsername} onChangeText={setEditUsername} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input label="Company" value={editCompany} onChangeText={setEditCompany} containerStyle={{ flex: 1 }} />
                <Input label="Department" value={editDepartment} onChangeText={setEditDepartment} containerStyle={{ flex: 1 }} />
              </View>

              <View style={[styles.switchRow, { borderColor: colors.border }]}>
                <View>
                  <Text style={{ color: colors.text, fontFamily: FONTS.bold, fontSize: 13 }}>
                    Account Active
                  </Text>
                  <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 11 }}>
                    Allow sign-in across Web, Desktop & Mobile
                  </Text>
                </View>
                <Switch
                  value={editActive}
                  onValueChange={setEditActive}
                  trackColor={{ false: '#cbd5e1', true: colors.success }}
                  thumbColor="#ffffff"
                />
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Role</Text>
              <View style={styles.roleRow}>
                {(['OPERATOR', 'VIEWER', 'ADMIN'] as const).map((r) => {
                  const active = editRole === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      onPress={() => setEditRole(r)}
                      style={[styles.roleChip, { backgroundColor: active ? colors.primary : colors.bgSecondary }]}
                    >
                      <Text style={[styles.roleChipText, { color: active ? colors.primaryFg : colors.textSecondary }]}>
                        {r}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Subscription Plan</Text>
              <View style={[styles.servicesWrap, { marginBottom: 10 }]}>
                {SUBSCRIPTION_PLANS.map((p) => {
                  const active = editPlan === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      onPress={() => setEditPlan(p.id)}
                      style={[
                        styles.svcChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? colors.primaryText : colors.textMuted }]}>
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Allowed Services</Text>
              <View style={styles.servicesWrap}>
                {SYSTEM_SERVICES.filter((s) => s.id !== 'MASTER_ADMIN').map((svc) => {
                  const active = editServices.includes(svc.id);
                  return (
                    <TouchableOpacity
                      key={svc.id}
                      onPress={() => toggleService(svc.id, setEditServices)}
                      style={[
                        styles.svcChip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? colors.primaryText : colors.textMuted }]}>
                        {svc.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button
                title="Save Changes"
                loading={editSaving}
                onPress={handleSaveEdit}
                style={{ marginTop: 14 }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Custom Extend Plan Modal (Replaces broken web Alert.alert) */}
      <Modal visible={Boolean(extendTarget)} animationType="fade" transparent onRequestClose={() => setExtendTarget(null)}>
        <Pressable style={styles.backdropCenter} onPress={() => setExtendTarget(null)}>
          <Pressable
            style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>Extend Subscription</Text>
                <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 }}>
                  {extendTarget?.name}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setExtendTarget(null)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>Plan</Text>
            <View style={[styles.servicesWrap, { marginBottom: 12 }]}>
              {SUBSCRIPTION_PLANS.map((p) => {
                const active = extendPlan === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setExtendPlan(p.id)}
                    style={[
                      styles.svcChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? colors.primaryText : colors.textSecondary }]}>
                      {p.id.replace(/_/g, ' ')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, { color: colors.textSecondary }]}>Extension Duration</Text>
            <View style={[styles.servicesWrap, { marginBottom: 16 }]}>
              {DURATION_PRESETS.map((d) => {
                const active = extendDuration === d.id;
                return (
                  <TouchableOpacity
                    key={d.id}
                    onPress={() => setExtendDuration(d.id)}
                    style={[
                      styles.svcChip,
                      {
                        backgroundColor: active ? colors.primary : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? colors.primaryFg : colors.textSecondary }]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                title="Cancel"
                variant="secondary"
                compact
                onPress={() => setExtendTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Extend Plan"
                icon="calendar-outline"
                compact
                loading={extendSaving}
                onPress={handleConfirmExtend}
                style={{ flex: 1 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Custom Reset Password Modal */}
      <Modal visible={Boolean(pwTarget)} animationType="fade" transparent onRequestClose={() => setPwTarget(null)}>
        <Pressable style={styles.backdropCenter} onPress={() => setPwTarget(null)}>
          <Pressable
            style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>Reset Password</Text>
                <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 12 }}>
                  {pwTarget?.name}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPwTarget(null)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Input
              label="New Password (min 6 characters)"
              secureTextEntry
              placeholder="Enter new password"
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <Button
                title="Cancel"
                variant="secondary"
                compact
                onPress={() => setPwTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Update Password"
                compact
                loading={pwSaving}
                onPress={handleSavePassword}
                style={{ flex: 1 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Custom Activity Logs Modal */}
      <Modal visible={Boolean(logsTarget)} animationType="fade" transparent onRequestClose={() => setLogsTarget(null)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setLogsTarget(null)} />
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}>
            <View style={styles.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>Activity Logs</Text>
                <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 12 }}>
                  {logsTarget?.name}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setLogsTarget(null)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {logsLoading ? (
              <View style={{ paddingVertical: 32, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : logs.length === 0 ? (
              <EmptyState
                icon="time-outline"
                title="No activity recorded"
                description="User actions will appear here once logged."
              />
            ) : (
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                nestedScrollEnabled
                showsVerticalScrollIndicator
                bounces
                overScrollMode="always"
              >
                {logs.map((log, idx) => (
                  <View
                    key={log.id || idx}
                    style={[styles.logRow, { borderBottomColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontFamily: FONTS.bold, fontSize: 12.5 }}>
                        {log.action || log.event || 'Activity'}
                      </Text>
                      {log.details || log.description ? (
                        <Text style={{ color: colors.textSecondary, fontFamily: FONTS.regular, fontSize: 11.5, marginTop: 1 }}>
                          {typeof log.details === 'string' ? log.details : log.description}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={{ color: colors.textMuted, fontFamily: FONTS.medium, fontSize: 10 }}>
                      {log.createdAt ? formatShortDate(log.createdAt) : ''}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Custom Confirmation Modal */}
      <ConfirmModal
        visible={Boolean(confirm)}
        title={confirm?.title || ''}
        message={confirm?.message || ''}
        confirmLabel={confirm?.confirmLabel}
        cancelLabel={confirm?.cancelLabel || 'Cancel'}
        tone={confirm?.tone}
        icon={confirm?.icon}
        loading={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirm(null);
        }}
        onConfirm={executeConfirm}
      />

      {/* Custom Notice / Result Popup Modal (No native Alert.alert) */}
      <Modal
        visible={Boolean(notice)}
        transparent
        animationType="fade"
        onRequestClose={() => setNotice(null)}
      >
        <Pressable style={styles.backdropCenter} onPress={() => setNotice(null)}>
          <Pressable
            style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}
            onPress={(e) => e.stopPropagation()}
          >
            {notice && noticePalette ? (
              <>
                <View style={styles.noticeTop}>
                  <View style={[styles.noticeIcon, { backgroundColor: noticePalette.bg }]}>
                    <Ionicons
                      name={notice.icon || noticePalette.icon}
                      size={20}
                      color={noticePalette.fg}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.noticeTitle, { color: colors.text }]}>{notice.title}</Text>
                    <Text style={[styles.noticeMsg, { color: colors.textSecondary }]}>
                      {notice.message}
                    </Text>
                  </View>
                </View>
                {notice.highlight ? (
                  <View
                    style={[
                      styles.highlightBox,
                      { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}
                  >
                    <Text style={[styles.highlightText, { color: colors.primaryText }]} selectable>
                      {notice.highlight}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.noticeActions}>
                  <Button
                    title="OK"
                    compact
                    onPress={() => setNotice(null)}
                    style={{ backgroundColor: noticePalette.btn, minWidth: 92 }}
                  />
                </View>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
      {/* Admin PIN Lock Gate Modal */}
      <AdminLockModal
        visible={securityLoaded && pinEnabled && !unlocked}
        mode="verify"
        showBiometric={biometricEnabled}
        onBiometricPress={handleBiometricUnlock}
        verifyFn={verifyPin}
        onSuccess={() => setUnlocked(true)}
        onCancel={() => navigation?.goBack?.()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topArea: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  count: { fontFamily: FONTS.bold, fontSize: 13.5 },
  subCount: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 1 },
  maskBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 13, padding: 0 },
  filterBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: { fontFamily: FONTS.bold, fontSize: 9, color: '#ffffff' },
  filterPanel: {
    marginTop: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  filterHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  resetText: { fontFamily: FONTS.bold, fontSize: 11.5 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  chipText: { fontFamily: FONTS.semibold, fontSize: 11 },
  list: { padding: 16, paddingTop: 6, paddingBottom: 36 },
  card: { marginBottom: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: FONTS.extrabold, fontSize: 14 },
  name: { fontFamily: FONTS.bold, fontSize: 13.5 },
  email: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 1 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 9,
    gap: 6,
  },
  metaText: { fontFamily: FONTS.medium, fontSize: 11, flex: 1 },
  keyText: { fontFamily: FONTS.bold, fontSize: 11, marginTop: 5 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  detailBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 11,
    gap: 4,
    marginBottom: 12,
  },
  detailLine: {
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  iconActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    gap: 4,
  },
  miniAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  miniActionText: { fontFamily: FONTS.bold, fontSize: 10.5 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 15, 24, 0.65)',
    justifyContent: 'flex-end',
  },
  backdropCenter: {
    flex: 1,
    backgroundColor: 'rgba(7, 15, 24, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: RADII.sheet,
    borderTopRightRadius: RADII.sheet,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  modalScroll: {
    flexShrink: 1,
  },
  modalScrollContent: {
    paddingBottom: 28,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RADII.sheet,
    borderWidth: 1,
    padding: 16,
  },
  sheetHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sheetTitle: { fontFamily: FONTS.extrabold, fontSize: 16 },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  roleRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  roleChip: { flex: 1, paddingVertical: 8, borderRadius: RADII.sm, alignItems: 'center' },
  roleChipText: { fontFamily: FONTS.bold, fontSize: 11 },
  servicesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  svcChip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    marginBottom: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  noticeTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  noticeIcon: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTitle: { fontFamily: FONTS.bold, fontSize: 15, marginBottom: 3 },
  noticeMsg: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 18 },
  highlightBox: {
    marginTop: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  highlightText: { fontFamily: FONTS.extrabold, fontSize: 13.5, letterSpacing: 0.5 },
  noticeActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 14 },
});
