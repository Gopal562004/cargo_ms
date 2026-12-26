import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { hasServiceAccess, isDocumentTypeAllowed } from '../../constants/permissions';
import { getAllDocuments } from '../../services/documentService';
import { DocumentCategory, DocumentRecord, DocumentStatus } from '../../types';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_TYPES,
  formatCurrency,
  formatShortDate,
} from '../../constants/cargo';
import {
  Badge,
  Card,
  EmptyState,
  PaginationBar,
  StatusPill,
} from '../../components/ui';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';
import { DocumentListSkeleton } from '../../components/Skeleton';
import { AppBackdrop } from '../../components/AppBackdrop';

const CATEGORY_TABS: Array<{ id: 'ALL' | DocumentCategory; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'AIR_FREIGHT', label: DOCUMENT_CATEGORIES.AIR_FREIGHT.shortName },
  { id: 'EDI', label: DOCUMENT_CATEGORIES.EDI.shortName },
  { id: 'SEA_FREIGHT', label: DOCUMENT_CATEGORIES.SEA_FREIGHT.shortName },
  { id: 'OTHER', label: 'Commercial' },
];

const STATUS_OPTIONS: Array<{ id: 'ALL' | DocumentStatus; label: string }> = [
  { id: 'ALL', label: 'All Status' },
  { id: 'DRAFT', label: 'Draft' },
  { id: 'ISSUED', label: 'Issued' },
  { id: 'IN_TRANSIT', label: 'In Transit' },
  { id: 'DELIVERED', label: 'Delivered' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

type SortKey = 'NEWEST' | 'OLDEST' | 'AMOUNT' | 'DOC_NO';

const SORT_OPTIONS: Array<{ id: SortKey; label: string }> = [
  { id: 'NEWEST', label: 'Newest' },
  { id: 'OLDEST', label: 'Oldest' },
  { id: 'AMOUNT', label: 'Amount' },
  { id: 'DOC_NO', label: 'Doc #' },
];

export function DocumentsScreen({ navigation, route }: any) {
  const { colors } = useThemeStore();
  const { user } = useAuthStore();
  const { syncAllPortals, lastSyncedAt } = useSyncStore();
  const insets = useSafeAreaInsets();
  const [headerBandHeight, setHeaderBandHeight] = useState(196);

  const visibleTabs = CATEGORY_TABS.filter((t) => {
    if (t.id === 'ALL') return true;
    if (t.id === 'AIR_FREIGHT') return hasServiceAccess(user, 'AIR_FREIGHT');
    if (t.id === 'EDI') return hasServiceAccess(user, 'EDI_CARGO');
    if (t.id === 'SEA_FREIGHT') return hasServiceAccess(user, 'SEA_FREIGHT');
    if (t.id === 'OTHER')
      return hasServiceAccess(user, ['SALES_BILLING', 'PURCHASE_BILLS', 'AIR_FREIGHT', 'SEA_FREIGHT']);
    return true;
  });

  const [category, setCategory] = useState<'ALL' | DocumentCategory>(
    route?.params?.initialCategory || 'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | DocumentStatus>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('NEWEST');
  const [showFilters, setShowFilters] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [search, setSearch] = useState('');
  const [allDocs, setAllDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    setPage(1);
  }, [category, statusFilter, sortBy, search]);

  useEffect(() => {
    if (route?.params?.initialCategory) {
      setCategory(route.params.initialCategory);
    }
  }, [route?.params?.initialCategory]);

  const loadDocs = useCallback(async () => {
    try {
      const res = await getAllDocuments();
      const allowedDocs = res.documents.filter((d) => isDocumentTypeAllowed(user, d.documentType));
      setAllDocs(allowedDocs);
      setFromCache(res.fromCache);
    } catch {}
    finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadDocs();
    }, [loadDocs])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await syncAllPortals();
    await loadDocs();
    setRefreshing(false);
  };

  // Category counts for tab badges
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: allDocs.length };
    allDocs.forEach((d) => {
      map[d.category] = (map[d.category] || 0) + 1;
    });
    return map;
  }, [allDocs]);

  // Filtered + sorted docs
  const docs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = allDocs.filter((d) => {
      if (category !== 'ALL' && d.category !== category) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (!q) return true;
      const meta = DOCUMENT_TYPES[d.documentType];
      const hay = [
        d.documentNumber,
        d.title,
        d.documentType,
        meta?.name,
        meta?.shortName,
        d.data?.buyerName,
        d.data?.vendorName,
        d.data?.shipperName,
        d.data?.consigneeName,
        d.data?.airwayBillNo,
        d.data?.originAirport,
        d.data?.destinationAirport,
        d.data?.portOfLoading,
        d.data?.portOfDischarge,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'OLDEST') {
        return new Date(a.updatedAt || a.createdAt).getTime() - new Date(b.updatedAt || b.createdAt).getTime();
      }
      if (sortBy === 'AMOUNT') {
        const amtA = Number(a.data?.grandTotal || a.data?.totalAmount || 0);
        const amtB = Number(b.data?.grandTotal || b.data?.totalAmount || 0);
        return amtB - amtA;
      }
      if (sortBy === 'DOC_NO') {
        return String(a.documentNumber || '').localeCompare(String(b.documentNumber || ''));
      }
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
    return sorted;
  }, [allDocs, category, statusFilter, sortBy, search]);

  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) + (sortBy !== 'NEWEST' ? 1 : 0);

  const hasAnyFilter =
    Boolean(search.trim()) || category !== 'ALL' || statusFilter !== 'ALL' || sortBy !== 'NEWEST';

  const resetAllFilters = () => {
    setSearch('');
    setCategory('ALL');
    setStatusFilter('ALL');
    setSortBy('NEWEST');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <AppBackdrop variant="documents" bandHeight={headerBandHeight} />
      <View
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height + insets.top);
          if (h > 80 && Math.abs(h - headerBandHeight) > 1) setHeaderBandHeight(h);
        }}
      >
        <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>All Documents</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {docs.length} of {allDocs.length} record(s)
            {fromCache ? ' · offline' : ''}
            {lastSyncedAt ? ` · Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.navigate('NewDocument')}
          style={[styles.fabTop, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={17} color={colors.primaryFg} />
          <Text style={[styles.fabTopText, { color: colors.primaryFg }]}>New</Text>
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        {/* Search + Filter Toggle Row */}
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
              placeholder="Search doc #, buyer, shipper, AWB..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              returnKeyType="search"
              autoCorrect={false}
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
            accessibilityLabel="Toggle filters"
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

        {/* Collapsible Status & Sort Filter Panel */}
        {showFilters ? (
          <View
            style={[
              styles.filterPanel,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.filterPanelHeader}>
              <Text style={[styles.filterSectionLabel, { color: colors.textMuted }]}>
                STATUS
              </Text>
              {hasAnyFilter ? (
                <TouchableOpacity onPress={resetAllFilters}>
                  <Text style={[styles.resetText, { color: colors.primaryText }]}>Reset All</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.chipWrap}>
              {STATUS_OPTIONS.map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    activeOpacity={0.75}
                    onPress={() => setStatusFilter(opt.id)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.primaryText : colors.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.filterSectionLabel, { color: colors.textMuted, marginTop: 10 }]}>
              SORT BY
            </Text>
            <View style={styles.chipWrap}>
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    activeOpacity={0.75}
                    onPress={() => setSortBy(opt.id)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.bgSecondary,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.primaryText : colors.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Category Tabs with Count Badges */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          bounces
          alwaysBounceHorizontal
          overScrollMode="always"
          contentContainerStyle={styles.tabs}
        >
          {visibleTabs.map((t) => {
            const active = category === t.id;
            const count = categoryCounts[t.id] || 0;
            return (
              <TouchableOpacity
                key={t.id}
                activeOpacity={0.78}
                onPress={() => setCategory(t.id)}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? colors.primaryFg : colors.textSecondary },
                  ]}
                >
                  {t.label}
                </Text>
                <View
                  style={[
                    styles.countPill,
                    {
                      backgroundColor: active ? 'rgba(255,255,255,0.2)' : colors.bgSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.countText,
                      { color: active ? colors.primaryFg : colors.textMuted },
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Active Filter Summary Strip */}
        {hasAnyFilter && !showFilters ? (
          <View style={styles.activeStrip}>
            <Text style={[styles.activeStripText, { color: colors.textMuted }]} numberOfLines={1}>
              Showing {docs.length} filtered result(s)
              {statusFilter !== 'ALL' ? ` · ${statusFilter.replace(/_/g, ' ')}` : ''}
              {sortBy !== 'NEWEST' ? ` · Sorted: ${sortBy}` : ''}
            </Text>
            <TouchableOpacity onPress={resetAllFilters}>
              <Text style={[styles.resetText, { color: colors.primaryText }]}>Clear</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
      </View>

      <FlatList
        data={loading || refreshing ? [] : docs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        ListFooterComponent={
          loading || refreshing ? undefined : (
            <PaginationBar
              page={page}
              totalItems={docs.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          )
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary, colors.accent]} progressBackgroundColor={colors.card} />
        }
        ListEmptyComponent={
          loading || refreshing ? (
            <DocumentListSkeleton count={4} />
          ) : hasAnyFilter ? (
            <EmptyState
              icon="search-outline"
              title="No matching documents"
              description="Try a different keyword or reset your filters."
              actionLabel="Clear Filters"
              onAction={resetAllFilters}
            />
          ) : (
            <EmptyState
              icon="documents-outline"
              title="No documents found"
              description="Create a new Air Waybill, B/L, EDI message, or Tax Invoice."
              actionLabel="Create Document"
              onAction={() => navigation.navigate('NewDocument')}
            />
          )
        }
        renderItem={({ item }) => {
          const meta = DOCUMENT_TYPES[item.documentType];
          const amount = item.data?.grandTotal || item.data?.totalAmount;
          const party =
            item.data?.buyerName ||
            item.data?.vendorName ||
            item.data?.shipperName ||
            item.data?.consigneeName ||
            '';
          const routeText =
            item.data?.originAirport && item.data?.destinationAirport
              ? `${item.data.originAirport} → ${item.data.destinationAirport}`
              : item.data?.portOfLoading && item.data?.portOfDischarge
              ? `${item.data.portOfLoading} → ${item.data.portOfDischarge}`
              : '';

          return (
            <Card
              onPress={() => navigation.navigate('DocumentDetail', { id: item.id, mode: 'edit' })}
              style={styles.docCard}
            >
              <View style={styles.rowTop}>
                <View style={[styles.docIcon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons
                    name={(meta?.icon || 'document-text') as any}
                    size={18}
                    color={colors.primaryText}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.titleLine}>
                    <Text style={[styles.docNum, { color: colors.text }]} numberOfLines={1}>
                      {item.documentNumber || meta?.shortName || item.documentType}
                    </Text>
                    {item._offlinePending ? <Badge label="Sync Pending" tone="warning" /> : null}
                  </View>
                  <Text style={[styles.docType, { color: colors.textMuted }]} numberOfLines={1}>
                    {meta?.name || item.documentType}
                    {party ? ` · ${party}` : ''}
                  </Text>
                </View>
                <StatusPill status={item.status} />
              </View>

              <View style={[styles.rowBottom, { borderTopColor: colors.border }]}>
                <Text style={[styles.metaSmall, { color: colors.textMuted }]}>
                  {formatShortDate(item.updatedAt || item.createdAt)}
                  {routeText ? `  ·  ${routeText}` : ''}
                </Text>
                {amount ? (
                  <Text style={[styles.amount, { color: colors.success }]}>
                    {formatCurrency(amount)}
                  </Text>
                ) : (
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                )}
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },
  title: { fontFamily: FONTS.extrabold, fontSize: 21, letterSpacing: -0.4 },
  sub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  fabTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  fabTopText: { fontFamily: FONTS.bold, fontSize: 12.5 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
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
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 13,
    padding: 0,
  },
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
  filterBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: '#ffffff',
  },
  filterPanel: {
    marginTop: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  filterPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  filterSectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  resetText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  filterChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
  },
  tabs: { gap: 7, paddingVertical: 10 },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 11,
    paddingRight: 7,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  tabText: { fontFamily: FONTS.bold, fontSize: 11.5 },
  countPill: {
    minWidth: 19,
    height: 18,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  countText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  activeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  activeStripText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    flex: 1,
    marginRight: 8,
  },
  list: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 116 },
  docCard: { marginBottom: 8, padding: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  docIcon: { width: 36, height: 36, borderRadius: RADII.sm, alignItems: 'center', justifyContent: 'center' },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  docNum: { fontFamily: FONTS.bold, fontSize: 13.5, flexShrink: 1 },
  docType: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 2 },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  metaSmall: { fontFamily: FONTS.medium, fontSize: 11 },
  amount: { fontFamily: FONTS.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
});
