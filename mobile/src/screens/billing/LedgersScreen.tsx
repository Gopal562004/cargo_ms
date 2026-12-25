import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { getCachedLedgers } from '../../services/syncService';
import { getAllDocuments } from '../../services/documentService';
import { DocumentRecord, LedgerRecord } from '../../types';
import { TALLY_GROUPS, formatCurrency } from '../../constants/cargo';
import { Badge, Card } from '../../components/ui';

export function LedgersScreen() {
  const { colors } = useThemeStore();
  const [ledgers, setLedgers] = useState<LedgerRecord[]>([]);
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [ledList, docRes] = await Promise.all([
      getCachedLedgers(),
      getAllDocuments({ documentType: 'TAX_INVOICE' }).catch(() => ({ documents: [] })),
    ]);
    setLedgers(ledList);
    setDocs(docRes.documents);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const computed = useMemo(() => {
    const sales = docs.filter((d) => d.data?.invoiceKind !== 'PURCHASE');
    const purchases = docs.filter((d) => d.data?.invoiceKind === 'PURCHASE');

    const totalSalesTaxable = sales.reduce(
      (s, d) => s + Number(d.data?.taxableAmount || d.data?.subTotal || 0),
      0
    );
    const totalOutCgst = sales.reduce((s, d) => s + Number(d.data?.cgstAmount || 0), 0);
    const totalOutSgst = sales.reduce((s, d) => s + Number(d.data?.sgstAmount || 0), 0);
    const totalOutIgst = sales.reduce((s, d) => s + Number(d.data?.igstAmount || 0), 0);

    const totalInCgst = purchases.reduce((s, d) => s + Number(d.data?.cgstAmount || 0), 0);
    const totalInSgst = purchases.reduce((s, d) => s + Number(d.data?.sgstAmount || 0), 0);
    const totalInIgst = purchases.reduce((s, d) => s + Number(d.data?.igstAmount || 0), 0);
    const totalExp = purchases.reduce(
      (s, d) => s + Number(d.data?.taxableAmount || d.data?.subTotal || 0),
      0
    );

    return ledgers.map((l) => {
      let balance = Number(l.openingBalance) || 0;
      let drcr = l.openingDrCr;

      if (l.parentGroup === 'SALES_ACCOUNTS') {
        balance += totalSalesTaxable;
        drcr = 'Cr';
      } else if (l.alias === 'FREIGHT_EXP') {
        balance += totalExp;
        drcr = 'Dr';
      } else if (l.alias === 'O_CGST') {
        balance += totalOutCgst;
        drcr = 'Cr';
      } else if (l.alias === 'O_SGST') {
        balance += totalOutSgst;
        drcr = 'Cr';
      } else if (l.alias === 'O_IGST') {
        balance += totalOutIgst;
        drcr = 'Cr';
      } else if (l.alias === 'I_CGST') {
        balance += totalInCgst;
        drcr = 'Dr';
      } else if (l.alias === 'I_SGST') {
        balance += totalInSgst;
        drcr = 'Dr';
      } else if (l.alias === 'I_IGST') {
        balance += totalInIgst;
        drcr = 'Dr';
      }

      const group = TALLY_GROUPS.find((g) => g.id === l.parentGroup);
      return { ...l, closingBalance: balance, closingDrCr: drcr, groupName: group?.name || l.parentGroup };
    });
  }, [ledgers, docs]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <FlatList
        data={computed}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary, colors.accent]} progressBackgroundColor={colors.card} />
        }
        ListHeaderComponent={
          <Text style={[styles.intro, { color: colors.textMuted }]}>
            Tally-style accounting ledgers computed live from your synced Sales Invoices & Purchase Bills.
          </Text>
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <View style={styles.row}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="book" size={18} color={colors.primaryText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.group, { color: colors.textMuted }]}>{item.groupName}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text
                  style={[
                    styles.bal,
                    { color: item.closingDrCr === 'Cr' ? colors.success : colors.info },
                  ]}
                >
                  {formatCurrency(item.closingBalance)}
                </Text>
                <Badge
                  label={item.closingDrCr}
                  tone={item.closingDrCr === 'Cr' ? 'success' : 'info'}
                />
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { padding: 16, paddingBottom: 32 },
  intro: { fontSize: 12, lineHeight: 18, marginBottom: 12 },
  card: { marginBottom: 10, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 34, height: 34, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 14, fontWeight: '700' },
  group: { fontSize: 11, marginTop: 2 },
  bal: { fontSize: 14, fontWeight: '800', marginBottom: 3 },
});
