import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { getAllDocuments } from '../../services/documentService';
import { DocumentRecord } from '../../types';
import {
  DOCUMENT_TYPES,
  formatCurrency,
  formatShortDate,
} from '../../constants/cargo';
import {
  getUserScopeSubtitle,
  hasServiceAccess,
  isSubscriptionExpired,
} from '../../constants/permissions';
import {
  Badge,
  Card,
  SectionHeader,
  StatCard,
  StatusPill,
  SyncStatusBanner,
} from '../../components/ui';

export function DashboardScreen({ navigation }: any) {
  const { colors, mode, toggleTheme } = useThemeStore();
  const { user } = useAuthStore();
  const { syncAllPortals, lastSyncedAt } = useSyncStore();

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const { documents } = await getAllDocuments();
      setDocs(documents);
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await syncAllPortals();
    await loadData();
    setRefreshing(false);
  };

  const isExpired = isSubscriptionExpired(user);
  const airCount = docs.filter((d) => d.category === 'AIR_FREIGHT').length;
  const seaCount = docs.filter((d) => d.category === 'SEA_FREIGHT').length;
  const salesInvoices = docs.filter(
    (d) => d.documentType === 'TAX_INVOICE' && d.data?.invoiceKind !== 'PURCHASE'
  );
  const salesTotal = salesInvoices.reduce(
    (sum, d) => sum + Number(d.data?.grandTotal || d.data?.totalAmount || 0),
    0
  );
  const draftCount = docs.filter((d) => d.status === 'DRAFT').length;

  const quickActions = [
    {
      label: 'New MAWB',
      icon: 'airplane' as const,
      color: colors.info,
      bg: colors.infoSoft,
      allowed: hasServiceAccess(user, 'AIR_FREIGHT'),
      onPress: () => navigation.navigate('DocumentDetail', { mode: 'create', documentType: 'MAWB', category: 'AIR_FREIGHT' }),
    },
    {
      label: 'Tax Invoice',
      icon: 'receipt' as const,
      color: colors.success,
      bg: colors.successSoft,
      allowed: hasServiceAccess(user, 'SALES_BILLING'),
      onPress: () => navigation.navigate('DocumentDetail', { mode: 'create', documentType: 'TAX_INVOICE', category: 'OTHER', invoiceKind: 'SALES' }),
    },
    {
      label: 'Purchase Bill',
      icon: 'bag-handle' as const,
      color: colors.purple,
      bg: colors.purpleSoft,
      allowed: hasServiceAccess(user, 'PURCHASE_BILLS'),
      onPress: () => navigation.navigate('DocumentDetail', { mode: 'create', documentType: 'TAX_INVOICE', category: 'OTHER', invoiceKind: 'PURCHASE' }),
    },
    {
      label: 'Bill of Lading',
      icon: 'boat' as const,
      color: colors.primaryText,
      bg: colors.primarySoft,
      allowed: hasServiceAccess(user, 'SEA_FREIGHT'),
      onPress: () => navigation.navigate('DocumentDetail', { mode: 'create', documentType: 'BILL_OF_LADING', category: 'SEA_FREIGHT' }),
    },
    {
      label: 'Ledgers',
      icon: 'book' as const,
      color: colors.warning,
      bg: colors.warningSoft,
      allowed: hasServiceAccess(user, 'SALES_BILLING'),
      onPress: () => navigation.navigate('Ledgers'),
    },
    {
      label: 'Templates',
      icon: 'bookmarks' as const,
      color: colors.info,
      bg: colors.infoSoft,
      allowed: true,
      onPress: () => navigation.navigate('TemplatesParties'),
    },
  ].filter((q) => q.allowed);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Greeting Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greeting, { color: colors.textMuted }]}>
              {user?.company || 'CargoMS Logistics OS'}
            </Text>
            <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
              Hi, {user?.name?.split(' ')[0] || 'Operator'}
            </Text>
            <Text style={[styles.scope, { color: colors.textMuted }]} numberOfLines={1}>
              {getUserScopeSubtitle(user)}
            </Text>
          </View>

          <View style={styles.headerActions}>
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
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              style={[styles.avatar, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.avatarText}>
                {(user?.name || 'O').charAt(0).toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <SyncStatusBanner onPress={() => navigation.navigate('Settings')} />

        {isExpired ? (
          <Card style={[styles.expiredBanner, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <Ionicons name="lock-closed" size={18} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>
                Subscription Expired (Read-Only)
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }}>
                Renew via CargoMS Web Portal and pull down to sync your plan.
              </Text>
            </View>
          </Card>
        ) : null}

        {/* KPI Grid */}
        <View style={styles.kpiRow}>
          <StatCard
            label="Total Docs"
            value={docs.length}
            subValue={`${draftCount} draft`}
            icon="documents"
            tone="primary"
            onPress={() => navigation.navigate('Documents')}
          />
          <StatCard
            label="Sales Revenue"
            value={formatCurrency(salesTotal).replace('.00', '')}
            subValue={`${salesInvoices.length} invoice(s)`}
            icon="cash"
            tone="success"
            onPress={() => navigation.navigate('Billing')}
          />
        </View>
        <View style={[styles.kpiRow, { marginTop: 10 }]}>
          <StatCard
            label="Air Freight"
            value={airCount}
            subValue="MAWB / HAWB / DGD"
            icon="airplane"
            tone="info"
            onPress={() => navigation.navigate('Documents', { initialCategory: 'AIR_FREIGHT' })}
          />
          <StatCard
            label="Sea Freight"
            value={seaCount}
            subValue="B/L & IMO DGD"
            icon="boat"
            tone="purple"
            onPress={() => navigation.navigate('Documents', { initialCategory: 'SEA_FREIGHT' })}
          />
        </View>

        {/* Quick Actions */}
        <SectionHeader
          title="Quick Actions"
          actionLabel="All Doc Types"
          onAction={() => navigation.navigate('NewDocument')}
        />
        <View style={styles.quickGrid}>
          {quickActions.map((qa) => (
            <TouchableOpacity
              key={qa.label}
              onPress={qa.onPress}
              activeOpacity={0.8}
              style={[
                styles.quickItem,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: qa.bg }]}>
                <Ionicons name={qa.icon} size={20} color={qa.color} />
              </View>
              <Text style={[styles.quickLabel, { color: colors.text }]} numberOfLines={1}>
                {qa.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Admin Shortcut */}
        {user?.role === 'ADMIN' ? (
          <Card
            onPress={() => navigation.navigate('MasterUsers')}
            style={[styles.adminCard, { borderColor: colors.primary }]}
          >
            <View style={[styles.adminIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="shield-checkmark" size={20} color={colors.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.adminTitle, { color: colors.text }]}>
                Master Administration
              </Text>
              <Text style={[styles.adminSub, { color: colors.textMuted }]}>
                Manage users, service allocations, plans & license keys
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        ) : null}

        {/* Recent Documents */}
        <SectionHeader
          title="Recent Documents"
          actionLabel="View All"
          onAction={() => navigation.navigate('Documents')}
        />
        {docs.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <Ionicons name="document-text-outline" size={30} color={colors.textMuted} />
            <Text style={{ color: colors.text, fontWeight: '700', marginTop: 8 }}>
              No documents yet
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
              Pull down to sync or create your first cargo document.
            </Text>
          </Card>
        ) : (
          docs.slice(0, 6).map((doc) => {
            const meta = DOCUMENT_TYPES[doc.documentType];
            return (
              <Card
                key={doc.id}
                onPress={() => navigation.navigate('DocumentDetail', { id: doc.id, mode: 'edit' })}
                style={styles.docRow}
              >
                <View style={[styles.docIcon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons
                    name={(meta?.icon || 'document-text') as any}
                    size={18}
                    color={colors.primaryText}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.docTopLine}>
                    <Text style={[styles.docNum, { color: colors.text }]} numberOfLines={1}>
                      {doc.documentNumber || meta?.shortName || doc.documentType}
                    </Text>
                    {doc._offlinePending ? <Badge label="Pending" tone="warning" /> : null}
                  </View>
                  <Text style={[styles.docMeta, { color: colors.textMuted }]} numberOfLines={1}>
                    {meta?.name || doc.documentType} • {formatShortDate(doc.updatedAt || doc.createdAt)}
                  </Text>
                </View>
                <StatusPill status={doc.status} />
              </Card>
            );
          })
        )}

        {lastSyncedAt ? (
          <Text style={[styles.lastSync, { color: colors.textMuted }]}>
            Last portal sync: {new Date(lastSyncedAt).toLocaleString()}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  greeting: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.7 },
  userName: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  scope: { fontSize: 12, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  expiredBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickItem: {
    width: '31%',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  quickIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  adminCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  adminIcon: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  adminTitle: { fontSize: 14, fontWeight: '700' },
  adminSub: { fontSize: 11, marginTop: 2 },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  docIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  docTopLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  docNum: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  docMeta: { fontSize: 11, marginTop: 2 },
  lastSync: { fontSize: 11, textAlign: 'center', marginTop: 16 },
});
