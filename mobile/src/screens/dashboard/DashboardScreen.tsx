import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { usePrivacyStore } from '../../store/privacyStore';
import { useUpdateStore } from '../../store/updateStore';
import { maskCurrency } from '../../utils/masking';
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
  isDocumentTypeAllowed,
  isSubscriptionExpired,
} from '../../constants/permissions';
import {
  Badge,
  Card,
  HeroBanner,
  ResponsiveContainer,
  SectionHeader,
  StatCard,
  StatusPill,
  SubscriptionNoticeBanner,
} from '../../components/ui';
import { DashboardAnalytics } from '../../components/DashboardAnalytics';
import { BrandLogo } from '../../components/BrandLogo';
import { AppBackdrop } from '../../components/AppBackdrop';
import { FadeInView } from '../../components/FadeInView';
import { DashboardSkeleton } from '../../components/Skeleton';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

export function DashboardScreen({ navigation }: any) {
  const { colors } = useThemeStore();
  const insets = useSafeAreaInsets();
  const [headerBandHeight, setHeaderBandHeight] = useState(210);
  const { user } = useAuthStore();
  const { syncAllPortals, lastSyncedAt } = useSyncStore();
  const { maskEnabled, toggleMask } = usePrivacyStore();
  const { updateAvailable, bannerDismissed, dismissBanner, setModalVisible: setUpdateModalVisible } =
    useUpdateStore();

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const { documents } = await getAllDocuments();
      setDocs(documents.filter((d) => isDocumentTypeAllowed(user, d.documentType)));
    } catch {}
    finally {
      setLoading(false);
    }
  }, [user]);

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
      <AppBackdrop variant="dashboard" bandHeight={headerBandHeight} />
      {/* Fixed Header + Multi-Portal Sync Card (NEVER moves on pull-to-refresh) */}
      <View
        style={styles.fixedTop}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height + insets.top);
          if (h > 80 && Math.abs(h - headerBandHeight) > 1) setHeaderBandHeight(h);
        }}
      >
        <ResponsiveContainer>
          <View style={styles.topBrandBar}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <BrandLogo size="sm" subtitle={user?.company || 'Logistics OS'} />
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={toggleMask}
                style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Ionicons
                  name={maskEnabled ? 'eye-off-outline' : 'eye-outline'}
                  size={17}
                  color={maskEnabled ? colors.primaryText : colors.textSecondary}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('Settings')}
                style={[styles.avatar, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.avatarText, { color: colors.primaryFg }]}>
                  {(user?.name || 'O').charAt(0).toUpperCase()}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.greetingBlock}>
            <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
              Hi, {user?.name?.split(' ')[0] || 'Operator'}
            </Text>
            <Text style={[styles.scope, { color: colors.textMuted }]} numberOfLines={1}>
              {getUserScopeSubtitle(user)}
            </Text>
          </View>

          <SubscriptionNoticeBanner user={user} onPress={() => navigation.navigate('Settings')} />

          <HeroBanner
            eyebrow="OPERATIONS"
            title="Multi-Portal Sync"
            subtitle="Web, Desktop & Mobile synced to one workspace."
            actionLabel="+ New"
            onAction={() => navigation.navigate('NewDocument')}
          />

          {/* Compact Update Available Banner (shown right after splash when new update is ready) */}
          {updateAvailable && !bannerDismissed ? (
            <View
              style={[
                styles.updateBanner,
                { backgroundColor: colors.primarySoft, borderColor: colors.primary },
              ]}
            >
              <Ionicons name="cloud-download-outline" size={18} color={colors.primaryText} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.updateTitle, { color: colors.primaryText }]} numberOfLines={1}>
                  New Update Available
                </Text>
                <Text style={[styles.updateSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  Install safely — data & settings stay intact
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setUpdateModalVisible(true)}
                style={[styles.updateBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.updateBtnText, { color: colors.primaryFg }]}>Update</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={dismissBanner}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Ionicons name="close" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          ) : null}
        </ResponsiveContainer>
      </View>

      {/* Scrollable Content strictly BELOW Multi-Portal Sync Card */}
      <ScrollView
        contentContainerStyle={styles.scroll}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary, colors.accent]} progressBackgroundColor={colors.card} />
        }
      >
        <ResponsiveContainer>
        <FadeInView>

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

        {loading || refreshing ? (
          <DashboardSkeleton />
        ) : (
        <>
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
            value={maskEnabled ? maskCurrency(salesTotal) : formatCurrency(salesTotal).replace('.00', '')}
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

        {/* Analytics Charts */}
        <SectionHeader title="Analytics Overview" />
        <DashboardAnalytics docs={docs} />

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
              activeOpacity={0.7}
              style={[
                styles.quickItem,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: qa.bg }]}>
                <Ionicons name={qa.icon} size={18} color={qa.color} />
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
        </>
        )}
        </FadeInView>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fixedTop: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 },
  scroll: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 116 },
  topBrandBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  greetingBlock: { marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
  greeting: { fontFamily: FONTS.bold, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.8 },
  userName: { fontFamily: FONTS.extrabold, fontSize: 22, letterSpacing: -0.5 },
  scope: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { width: 34, height: 34, borderRadius: RADII.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 34, height: 34, borderRadius: RADII.md, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONTS.bold, color: '#fff', fontSize: 14 },
  expiredBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  updateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: 10,
  },
  updateTitle: { fontFamily: FONTS.bold, fontSize: 12 },
  updateSub: { fontFamily: FONTS.regular, fontSize: 10.5 },
  updateBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.sm,
  },
  updateBtnText: { fontFamily: FONTS.bold, fontSize: 11 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickItem: {
    width: '31.5%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 7,
    shadowColor: '#0f1c2b',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  quickIcon: { width: 38, height: 38, borderRadius: RADII.md, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontFamily: FONTS.semibold, fontSize: 10.5, textAlign: 'center' },
  adminCard: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  adminIcon: { width: 36, height: 36, borderRadius: RADII.sm, alignItems: 'center', justifyContent: 'center' },
  adminTitle: { fontFamily: FONTS.bold, fontSize: 13.5 },
  adminSub: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 1 },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 7 },
  docIcon: { width: 34, height: 34, borderRadius: RADII.sm, alignItems: 'center', justifyContent: 'center' },
  docTopLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  docNum: { fontFamily: FONTS.bold, fontSize: 13.5, flexShrink: 1 },
  docMeta: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 2 },
  lastSync: { fontFamily: FONTS.medium, fontSize: 10.5, textAlign: 'center', marginTop: 14 },
});
