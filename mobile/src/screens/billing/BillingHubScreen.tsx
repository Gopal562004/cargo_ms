import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../../store/themeStore';
import { useSyncStore } from '../../store/syncStore';
import { getAllDocuments } from '../../services/documentService';
import { DocumentRecord } from '../../types';
import { formatCurrency, formatShortDate } from '../../constants/cargo';
import {
  Card,
  EmptyState,
  PaginationBar,
  StatCard,
  StatusPill,
} from '../../components/ui';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { buildGstr1Json, buildTallyXml, shareExportFile } from '../../utils/caExports';

export function BillingHubScreen({ navigation }: any) {
  const { colors } = useThemeStore();
  const insets = useSafeAreaInsets();
  const [headerBandHeight, setHeaderBandHeight] = useState(248);
  const { syncAllPortals, lastSyncedAt } = useSyncStore();

  const [tab, setTab] = useState<'SALES' | 'PURCHASE'>('SALES');
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  const loadBilling = useCallback(async () => {
    try {
      const { documents } = await getAllDocuments({ documentType: 'TAX_INVOICE' });
      setDocs(documents);
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBilling();
    }, [loadBilling])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await syncAllPortals();
    await loadBilling();
    setRefreshing(false);
  };

  const salesDocs = docs.filter(
    (d) => d.data?.invoiceKind !== 'PURCHASE' && d.data?.isPurchase !== true
  );
  const purchaseDocs = docs.filter(
    (d) => d.data?.invoiceKind === 'PURCHASE' || d.data?.isPurchase === true
  );

  const salesTotal = salesDocs.reduce(
    (s, d) => s + Number(d.data?.grandTotal || d.data?.totalAmount || 0),
    0
  );
  const purchaseTotal = purchaseDocs.reduce(
    (s, d) => s + Number(d.data?.grandTotal || d.data?.totalAmount || 0),
    0
  );

  const activeList = tab === 'SALES' ? salesDocs : purchaseDocs;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <AppBackdrop variant="billing" bandHeight={headerBandHeight} />
      <View
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height + insets.top);
          if (h > 80 && Math.abs(h - headerBandHeight) > 1) setHeaderBandHeight(h);
        }}
      >
        <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 0, marginRight: 10 }}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            Billing Hub
          </Text>
          <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>
            Sales, Purchases & GST
            {lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() =>
            navigation.navigate('DocumentDetail', {
              mode: 'create',
              documentType: 'TAX_INVOICE',
              category: 'OTHER',
              invoiceKind: tab,
            })
          }
          style={[styles.newBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={17} color={colors.primaryFg} />
          <Text style={[styles.newBtnText, { color: colors.primaryFg }]}>
            {tab === 'SALES' ? 'Invoice' : 'Bill'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <View style={styles.kpiRow}>
          <StatCard
            label="Sales Revenue"
            value={formatCurrency(salesTotal).replace('.00', '')}
            subValue={`${salesDocs.length} invoice(s)`}
            icon="trending-up"
            tone="success"
          />
          <StatCard
            label="Purchase Bills"
            value={formatCurrency(purchaseTotal).replace('.00', '')}
            subValue={`${purchaseDocs.length} bill(s)`}
            icon="bag-handle"
            tone="purple"
          />
        </View>

        {/* Sub-module shortcuts */}
        <View style={styles.shortcuts}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Ledgers')}
            style={[styles.shortcut, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="book-outline" size={16} color={colors.warning} />
            <Text style={[styles.shortcutText, { color: colors.text }]}>Ledgers</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('TemplatesParties')}
            style={[styles.shortcut, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="people-outline" size={16} color={colors.info} />
            <Text style={[styles.shortcutText, { color: colors.text }]}>Templates</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={async () => {
              const xml = buildTallyXml(salesDocs, purchaseDocs);
              await shareExportFile(xml, `CargoHub-Tally-${new Date().toISOString().slice(0, 10)}.xml`, 'application/xml').catch(() => {});
            }}
            style={[styles.shortcut, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="download-outline" size={15} color={colors.success} />
            <Text style={[styles.shortcutText, { color: colors.text }]}>Tally XML</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={async () => {
              const json = buildGstr1Json(salesDocs);
              await shareExportFile(json, `CargoHub-GSTR1-${new Date().toISOString().slice(0, 10)}.json`, 'application/json').catch(() => {});
            }}
            style={[styles.shortcut, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Ionicons name="document-text-outline" size={15} color={colors.primaryText} />
            <Text style={[styles.shortcutText, { color: colors.text }]}>GSTR-1</Text>
          </TouchableOpacity>
        </View>

        {/* Segment Switch */}
        <View style={[styles.segment, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {(['SALES', 'PURCHASE'] as const).map((key) => {
            const active = tab === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => {
                  setTab(key);
                  setPage(1);
                }}
                style={[styles.segBtn, active && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.segText, { color: active ? colors.primaryFg : colors.textMuted }]}>
                  {key === 'SALES'
                    ? `Sales Invoices (${salesDocs.length})`
                    : `Purchase Bills (${purchaseDocs.length})`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      </View>

      <FlatList
        data={activeList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        ListFooterComponent={
          <PaginationBar
            page={page}
            totalItems={activeList.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary, colors.accent]} progressBackgroundColor={colors.card} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title={tab === 'SALES' ? 'No sales invoices yet' : 'No purchase bills yet'}
            description="Create a new entry or pull down to sync with your portal."
            actionLabel={tab === 'SALES' ? 'New Tax Invoice' : 'New Purchase Bill'}
            onAction={() =>
              navigation.navigate('DocumentDetail', {
                mode: 'create',
                documentType: 'TAX_INVOICE',
                category: 'OTHER',
                invoiceKind: tab,
              })
            }
          />
        }
        renderItem={({ item }) => {
          const d = item.data || {};
          const party = tab === 'SALES' ? d.buyerName || 'Customer' : d.vendorName || 'Vendor';
          const amount = d.grandTotal || d.totalAmount || 0;
          const gst = d.totalGst || Number(d.cgstAmount || 0) + Number(d.sgstAmount || 0) + Number(d.igstAmount || 0);

          return (
            <Card
              onPress={() => navigation.navigate('DocumentDetail', { id: item.id, mode: 'edit' })}
              style={styles.invCard}
            >
              <View style={styles.invTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.invNo, { color: colors.text }]} numberOfLines={1}>
                    {item.documentNumber || d.invoiceNumber || d.billNumber || 'DRAFT'}
                  </Text>
                  <Text style={[styles.invParty, { color: colors.textMuted }]} numberOfLines={1}>
                    {party}
                  </Text>
                </View>
                <StatusPill status={item.status} />
              </View>
              <View style={[styles.invBottom, { borderTopColor: colors.border }]}>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                  {d.invoiceDate || d.billDate || formatShortDate(item.createdAt)} • GST{' '}
                  {formatCurrency(gst)}
                </Text>
                <Text
                  style={{
                    color: tab === 'SALES' ? colors.success : colors.purple,
                    fontSize: 14,
                    fontWeight: '800',
                  }}
                >
                  {formatCurrency(amount)}
                </Text>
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
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.md,
    flexShrink: 0,
  },
  newBtnText: { fontFamily: FONTS.bold, fontSize: 12.5 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  shortcut: {
    width: '48.5%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  shortcutText: { fontSize: 11.5, fontWeight: '700' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: RADII.md, borderWidth: 1, marginBottom: 10 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: RADII.sm, alignItems: 'center' },
  segText: { fontSize: 11.5, fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 116 },
  invCard: { marginBottom: 10, padding: 12 },
  invTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  invNo: { fontFamily: FONTS.bold, fontSize: 13.5 },
  invParty: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2 },
  invBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
});
