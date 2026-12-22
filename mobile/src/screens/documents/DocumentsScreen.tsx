import React, { useCallback, useEffect, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { hasServiceAccess, isDocumentTypeAllowed } from '../../constants/permissions';
import { getAllDocuments } from '../../services/documentService';
import { DocumentCategory, DocumentRecord } from '../../types';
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
  SyncStatusBanner,
} from '../../components/ui';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

const CATEGORY_TABS: Array<{ id: 'ALL' | DocumentCategory; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'AIR_FREIGHT', label: DOCUMENT_CATEGORIES.AIR_FREIGHT.shortName },
  { id: 'EDI', label: DOCUMENT_CATEGORIES.EDI.shortName },
  { id: 'SEA_FREIGHT', label: DOCUMENT_CATEGORIES.SEA_FREIGHT.shortName },
  { id: 'OTHER', label: 'Commercial' },
];

export function DocumentsScreen({ navigation, route }: any) {
  const { colors } = useThemeStore();
  const { user } = useAuthStore();
  const { syncAllPortals } = useSyncStore();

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
  const [search, setSearch] = useState('');
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [fromCache, setFromCache] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    setPage(1);
  }, [category, search]);

  useEffect(() => {
    if (route?.params?.initialCategory) {
      setCategory(route.params.initialCategory);
    }
  }, [route?.params?.initialCategory]);

  const loadDocs = useCallback(async () => {
    try {
      const res = await getAllDocuments({
        category: category === 'ALL' ? undefined : category,
        search: search.trim() || undefined,
      });
      // Strictly show only documents the logged-in user has service access to
      const allowedDocs = res.documents.filter((d) => isDocumentTypeAllowed(user, d.documentType));
      setDocs(allowedDocs);
      setFromCache(res.fromCache);
    } catch {}
  }, [category, search, user]);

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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>All Documents</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            {docs.length} record(s){fromCache ? ' • cached offline' : ''}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('NewDocument')}
          style={[styles.fabTop, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={18} color={colors.primaryFg} />
          <Text style={[styles.fabTopText, { color: colors.primaryFg }]}>New</Text>
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <SyncStatusBanner />
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            placeholder="Search doc #, buyer, shipper, AWB..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabs}
        >
          {visibleTabs.map((t) => {
            const active = category === t.id;
            return (
              <TouchableOpacity
                key={t.id}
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
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={docs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListFooterComponent={
          <PaginationBar
            page={page}
            totalItems={docs.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="documents-outline"
            title="No documents found"
            description="Create a new Air Waybill, B/L, EDI message, or Tax Invoice."
            actionLabel="Create Document"
            onAction={() => navigation.navigate('NewDocument')}
          />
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
                <View style={{ flex: 1 }}>
                  <View style={styles.titleLine}>
                    <Text style={[styles.docNum, { color: colors.text }]} numberOfLines={1}>
                      {item.documentNumber || meta?.shortName || item.documentType}
                    </Text>
                    {item._offlinePending ? <Badge label="Sync Pending" tone="warning" /> : null}
                  </View>
                  <Text style={[styles.docType, { color: colors.textMuted }]} numberOfLines={1}>
                    {meta?.name || item.documentType}
                    {party ? ` • ${party}` : ''}
                  </Text>
                </View>
                <StatusPill status={item.status} />
              </View>

              <View style={[styles.rowBottom, { borderTopColor: colors.border }]}>
                <Text style={[styles.metaSmall, { color: colors.textMuted }]}>
                  {formatShortDate(item.updatedAt || item.createdAt)}
                  {routeText ? `  •  ${routeText}` : ''}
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
    borderRadius: RADII.sm,
  },
  fabTopText: { color: '#fff', fontSize: 12.5, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, padding: 0 },
  tabs: { gap: 6, paddingVertical: 10 },
  tabChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  tabText: { fontSize: 11.5, fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  docCard: { marginBottom: 8, padding: 11 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  docIcon: { width: 34, height: 34, borderRadius: RADII.sm, alignItems: 'center', justifyContent: 'center' },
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
