import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DocumentRecord } from '../types';
import { useThemeStore } from '../store/themeStore';
import { Card } from './ui';
import { RADII } from '../theme/colors';
import { FONTS } from '../theme/typography';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDocDate(doc: DocumentRecord): Date {
  const raw = doc.data?.invoiceDate || doc.data?.billDate;
  if (typeof raw === 'string' && raw.includes('/')) {
    const parts = raw.split('/');
    if (parts.length === 3) {
      const dd = Number(parts[0]);
      const mm = Number(parts[1]) - 1;
      const yy = Number(parts[2].length === 2 ? `20${parts[2]}` : parts[2]);
      const d = new Date(yy, mm, dd);
      if (!Number.isNaN(d.getTime())) return d;
    }
  }
  const d = new Date(doc.createdAt || doc.updatedAt || Date.now());
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function shortRupee(val: number): string {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
  return `₹${Math.round(val)}`;
}

export function DashboardAnalytics({ docs }: { docs: DocumentRecord[] }) {
  const { colors } = useThemeStore();

  // Monthly revenue bars (grouped from Sales Invoices)
  const monthlyBars = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: number; value: number }>();
    for (const d of docs) {
      if (d.documentType !== 'TAX_INVOICE' || d.data?.invoiceKind === 'PURCHASE') continue;
      const amt = Number(d.data?.grandTotal || d.data?.totalAmount || 0);
      if (amt <= 0) continue;
      const dt = parseDocDate(d);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const existing = map.get(key);
      if (existing) existing.value += amt;
      else {
        map.set(key, {
          label: MONTH_SHORT[dt.getMonth()],
          sortKey: dt.getFullYear() * 100 + dt.getMonth(),
          value: amt,
        });
      }
    }
    const sorted = Array.from(map.values()).sort((a, b) => a.sortKey - b.sortKey);
    return sorted.slice(-6);
  }, [docs]);

  const maxBar = Math.max(...monthlyBars.map((b) => b.value), 1);

  // Status breakdown
  const statusStats = useMemo(() => {
    const total = Math.max(docs.length, 1);
    const completed = docs.filter((d) => d.status === 'COMPLETED' || d.status === 'DELIVERED').length;
    const issued = docs.filter((d) => d.status === 'ISSUED' || d.status === 'VALIDATED' || d.status === 'BOOKED').length;
    const draft = docs.filter((d) => d.status === 'DRAFT').length;
    const transit = docs.filter((d) => d.status === 'IN_TRANSIT' || d.status === 'DEPARTED' || d.status === 'ARRIVED').length;
    const cancelled = docs.filter((d) => d.status === 'CANCELLED').length;
    return [
      { label: 'Completed', count: completed, pct: (completed / total) * 100, color: colors.success },
      { label: 'Issued', count: issued, pct: (issued / total) * 100, color: colors.primary },
      { label: 'In Transit', count: transit, pct: (transit / total) * 100, color: colors.info },
      { label: 'Draft', count: draft, pct: (draft / total) * 100, color: colors.warning },
      { label: 'Cancelled', count: cancelled, pct: (cancelled / total) * 100, color: colors.danger },
    ].filter((s) => s.count > 0);
  }, [docs, colors]);

  if (docs.length === 0) return null;

  return (
    <View style={{ gap: 10 }}>
      {/* Monthly Revenue Bar Chart */}
      {monthlyBars.length > 0 ? (
        <Card>
          <View style={styles.headRow}>
            <Text style={[styles.chartTitle, { color: colors.text }]}>Revenue Trend</Text>
            <Text style={[styles.chartSub, { color: colors.textMuted }]}>
              Last {monthlyBars.length} active month(s)
            </Text>
          </View>
          <View style={styles.barChart}>
            {monthlyBars.map((bar, idx) => {
              const heightPct = Math.max((bar.value / maxBar) * 100, 10);
              const isLatest = idx === monthlyBars.length - 1;
              return (
                <View key={idx} style={styles.barCol}>
                  <Text style={[styles.barVal, { color: colors.textMuted }]} numberOfLines={1}>
                    {shortRupee(bar.value)}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.bgSecondary }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${heightPct}%`,
                          backgroundColor: isLatest ? colors.primary : colors.accent,
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      { color: isLatest ? colors.primaryText : colors.textMuted },
                    ]}
                  >
                    {bar.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}

      {/* Document Status Distribution */}
      <Card>
        <View style={styles.headRow}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Status Distribution</Text>
          <Text style={[styles.chartSub, { color: colors.textMuted }]}>{docs.length} total</Text>
        </View>
        <View style={[styles.stackedTrack, { backgroundColor: colors.bgSecondary }]}>
          {statusStats.map((s) => (
            <View
              key={s.label}
              style={{
                width: `${Math.max(s.pct, 4)}%`,
                height: '100%',
                backgroundColor: s.color,
              }}
            />
          ))}
        </View>
        <View style={styles.legendGrid}>
          {statusStats.map((s) => (
            <View key={s.label} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: s.color }]} />
              <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                {s.label}: <Text style={{ fontFamily: FONTS.bold, color: colors.text }}>{s.count}</Text>
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  chartTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  chartSub: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
  },
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 118,
    gap: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barVal: {
    fontFamily: FONTS.semibold,
    fontSize: 9.5,
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    width: '100%',
    maxWidth: 42,
    flex: 1,
    borderRadius: RADII.xs,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: RADII.xs,
  },
  barLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    marginTop: 5,
  },
  stackedTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: RADII.xs,
    overflow: 'hidden',
    gap: 1.5,
    marginBottom: 10,
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 1.5,
  },
  legendText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
});
