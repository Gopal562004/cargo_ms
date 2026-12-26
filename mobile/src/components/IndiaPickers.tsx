import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import {
  HsnSacCode,
  INDIAN_HSN_SAC_CODES,
  INDIAN_PORTS_AIRPORTS,
  PortAirportCode,
} from '../constants/indiaLogistics';
import { FONTS } from '../theme/typography';

export function HsnPickerModal({
  visible,
  onSelect,
  onClose,
}: {
  visible: boolean;
  onSelect: (item: HsnSacCode) => void;
  onClose: () => void;
}) {
  const { colors } = useThemeStore();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDIAN_HSN_SAC_CODES;
    return INDIAN_HSN_SAC_CODES.filter(
      (x) =>
        x.code.toLowerCase().includes(q) ||
        x.description.toLowerCase().includes(q) ||
        x.kind.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.card, borderColor: colors.borderStrong },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>HSN / SAC Codes</Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                Select to auto-fill code, description & GST rate
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { borderColor: colors.border }]}>
              <Ionicons name="close" size={17} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.inputBg, borderColor: colors.borderStrong },
              ]}
            >
              <Ionicons name="search-outline" size={15} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search 996713, air freight, box..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.listContent}>
            {filtered.map((item) => (
              <TouchableOpacity
                key={item.code}
                activeOpacity={0.75}
                onPress={() => {
                  onSelect(item);
                  setQuery('');
                  onClose();
                }}
                style={[
                  styles.row,
                  { backgroundColor: colors.bgSecondary, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.rowTop}>
                    <Text style={[styles.code, { color: colors.primaryText }]}>{item.code}</Text>
                    <View style={[styles.kindPill, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.kindText, { color: colors.primaryText }]}>{item.kind}</Text>
                    </View>
                  </View>
                  <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={2}>
                    {item.description}
                  </Text>
                </View>
                <View style={[styles.gstPill, { backgroundColor: colors.successSoft }]}>
                  <Text style={[styles.gstText, { color: colors.success }]}>{item.gstRate}%</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function PortPickerModal({
  visible,
  defaultFilter = 'ALL',
  onSelect,
  onClose,
}: {
  visible: boolean;
  defaultFilter?: 'ALL' | 'AIRPORT' | 'SEAPORT';
  onSelect: (item: PortAirportCode) => void;
  onClose: () => void;
}) {
  const { colors } = useThemeStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'AIRPORT' | 'SEAPORT'>(defaultFilter);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INDIAN_PORTS_AIRPORTS.filter((p) => {
      if (filter === 'AIRPORT' && p.type !== 'AIRPORT') return false;
      if (filter === 'SEAPORT' && p.type === 'AIRPORT') return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q)
      );
    });
  }, [query, filter]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.card, borderColor: colors.borderStrong },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>Indian Ports & Airports</Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                IATA airports, seaports & major ICD codes
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { borderColor: colors.border }]}>
              <Ionicons name="close" size={17} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchWrap}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.inputBg, borderColor: colors.borderStrong },
              ]}
            >
              <Ionicons name="search-outline" size={15} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search INNSA, BOM, DEL, Mundra..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>
            <View style={styles.tabRow}>
              {(['ALL', 'AIRPORT', 'SEAPORT'] as const).map((tab) => {
                const active = filter === tab;
                return (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setFilter(tab)}
                    style={[
                      styles.tabChip,
                      {
                        backgroundColor: active ? colors.primary : colors.bgSecondary,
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
                      {tab === 'ALL' ? 'All' : tab === 'AIRPORT' ? 'Airports' : 'Seaports / ICD'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.listContent}>
            {filtered.map((item) => (
              <TouchableOpacity
                key={item.code}
                activeOpacity={0.75}
                onPress={() => {
                  onSelect(item);
                  setQuery('');
                  onClose();
                }}
                style={[
                  styles.row,
                  { backgroundColor: colors.bgSecondary, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.rowTop}>
                    <Text style={[styles.code, { color: colors.primaryText }]}>{item.code}</Text>
                    <View style={[styles.kindPill, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.kindText, { color: colors.primaryText }]}>{item.type}</Text>
                    </View>
                  </View>
                  <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.name} · {item.city}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 12, 20, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '82%',
    borderRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  title: { fontFamily: FONTS.extrabold, fontSize: 15 },
  sub: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 1 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: { padding: 12, paddingBottom: 8, gap: 8 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    height: 38,
    borderRadius: 3,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 12.5 },
  tabRow: { flexDirection: 'row', gap: 6 },
  tabChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
  },
  tabText: { fontFamily: FONTS.bold, fontSize: 11 },
  scroll: { flexShrink: 1 },
  listContent: { padding: 12, paddingTop: 4, gap: 7 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 3,
    borderWidth: 1,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  code: { fontFamily: FONTS.extrabold, fontSize: 13 },
  kindPill: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 2 },
  kindText: { fontFamily: FONTS.bold, fontSize: 9.5 },
  desc: { fontFamily: FONTS.regular, fontSize: 11.5, marginTop: 2 },
  gstPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 2 },
  gstText: { fontFamily: FONTS.bold, fontSize: 11 },
});
