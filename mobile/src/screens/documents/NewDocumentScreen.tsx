import React, { useMemo, useState } from 'react';
import {
  Alert,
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
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { DOCUMENT_CATEGORIES, DOCUMENT_TYPES } from '../../constants/cargo';
import {
  isDocumentTypeAllowed,
  isSubscriptionExpired,
} from '../../constants/permissions';
import { DocumentCategory } from '../../types';
import { Badge, Card, EmptyState } from '../../components/ui';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

const CATEGORY_ORDER: DocumentCategory[] = ['AIR_FREIGHT', 'EDI', 'SEA_FREIGHT', 'OTHER'];

export function NewDocumentScreen({ navigation }: any) {
  const { colors } = useThemeStore();
  const { user, syncWithCloud } = useAuthStore();
  const expired = isSubscriptionExpired(user);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await syncWithCloud();
    } catch {}
    setRefreshing(false);
  };

  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | DocumentCategory>('ALL');

  const handleSelect = (docType: string, category: DocumentCategory) => {
    if (expired) {
      Alert.alert(
        'Subscription Expired',
        'Renew your plan on the CargoMS Web Portal and sync to create new documents.'
      );
      return;
    }
    if (!isDocumentTypeAllowed(user, docType)) {
      Alert.alert(
        'Access Restricted',
        'Your account does not have permission for this module. Contact your Master Admin.'
      );
      return;
    }
    navigation.navigate('DocumentDetail', {
      mode: 'create',
      documentType: docType,
      category,
      invoiceKind: docType === 'TAX_INVOICE' ? 'SALES' : undefined,
    });
  };

  const allowedEntries = useMemo(
    () =>
      Object.entries(DOCUMENT_TYPES).filter(([typeKey]) =>
        isDocumentTypeAllowed(user, typeKey)
      ),
    [user]
  );

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATEGORY_ORDER.filter((catId) =>
      selectedCategory === 'ALL' ? true : selectedCategory === catId
    )
      .map((catId) => {
        const cat = DOCUMENT_CATEGORIES[catId];
        const types = allowedEntries.filter(([typeKey, meta]) => {
          if (meta.category !== catId) return false;
          if (!q) return true;
          const hay = [typeKey, meta.name, meta.shortName, meta.description, cat.name]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });
        return { catId, cat, types };
      })
      .filter((s) => s.types.length > 0);
  }, [allowedEntries, search, selectedCategory]);

  const totalMatches = filteredSections.reduce((sum, s) => sum + s.types.length, 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      {/* Fixed Search & Category Filter Header */}
      <View
        style={[
          styles.topControls,
          { backgroundColor: colors.bg, borderBottomColor: colors.border },
        ]}
      >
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
            placeholder="Search MAWB, HAWB, Invoice, DGD, EDI..."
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          bounces
          alwaysBounceHorizontal
          overScrollMode="always"
          contentContainerStyle={styles.filterTabs}
        >
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => setSelectedCategory('ALL')}
            style={[
              styles.catChip,
              {
                backgroundColor: selectedCategory === 'ALL' ? colors.primary : colors.card,
                borderColor: selectedCategory === 'ALL' ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.catChipText,
                { color: selectedCategory === 'ALL' ? colors.primaryFg : colors.textSecondary },
              ]}
            >
              All ({allowedEntries.length})
            </Text>
          </TouchableOpacity>

          {CATEGORY_ORDER.map((catId) => {
            const cat = DOCUMENT_CATEGORIES[catId];
            const count = allowedEntries.filter(([, meta]) => meta.category === catId).length;
            if (count === 0) return null;
            const active = selectedCategory === catId;
            return (
              <TouchableOpacity
                key={catId}
                activeOpacity={0.78}
                onPress={() => setSelectedCategory(catId)}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={cat.icon as any}
                  size={13}
                  color={active ? colors.primaryFg : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.catChipText,
                    { color: active ? colors.primaryFg : colors.textSecondary },
                  ]}
                >
                  {cat.shortName} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary, colors.accent]}
            progressBackgroundColor={colors.card}
          />
        }
      >
        <View style={styles.metaLine}>
          <Text style={[styles.intro, { color: colors.textMuted }]}>
            {search.trim()
              ? `${totalMatches} document type(s) found`
              : 'Select a freight, EDI, or billing document to create.'}
          </Text>
          {search.trim() || selectedCategory !== 'ALL' ? (
            <TouchableOpacity
              onPress={() => {
                setSearch('');
                setSelectedCategory('ALL');
              }}
            >
              <Text style={[styles.clearText, { color: colors.primaryText }]}>Reset</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {filteredSections.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="No document types match"
            description="Try searching for Waybill, Invoice, Manifest, DGD, or Bill of Lading."
            actionLabel="Clear Search"
            onAction={() => {
              setSearch('');
              setSelectedCategory('ALL');
            }}
          />
        ) : (
          filteredSections.map(({ catId, cat, types }) => (
            <View key={catId} style={styles.section}>
              <View style={[styles.sectionHead, { borderBottomColor: colors.border }]}>
                <View style={styles.sectionHeadLeft}>
                  <Ionicons name={cat.icon as any} size={16} color={colors.primaryText} />
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>{cat.name}</Text>
                </View>
                <Text style={[styles.sectionCount, { color: colors.textMuted }]}>
                  {types.length}
                </Text>
              </View>

              <View style={styles.grid}>
                {types.map(([typeKey, meta]) => {
                  const allowed = !expired;
                  return (
                    <Card
                      key={typeKey}
                      onPress={() => handleSelect(typeKey, catId)}
                      style={[styles.typeCard, !allowed && { opacity: 0.55 }]}
                    >
                      <View style={styles.typeTop}>
                        <View style={[styles.typeIcon, { backgroundColor: colors.primarySoft }]}>
                          <Ionicons name={meta.icon as any} size={17} color={colors.primaryText} />
                        </View>
                        {!allowed ? (
                          <Badge label="Locked" tone="danger" />
                        ) : (
                          <Ionicons name="add-circle-outline" size={18} color={colors.textMuted} />
                        )}
                      </View>
                      <Text style={[styles.typeName, { color: colors.text }]} numberOfLines={2}>
                        {meta.name}
                      </Text>
                      <Text style={[styles.typeDesc, { color: colors.textMuted }]} numberOfLines={2}>
                        {meta.description}
                      </Text>
                    </Card>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topControls: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  searchBox: {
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
  filterTabs: {
    gap: 7,
    paddingTop: 10,
    paddingBottom: 4,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  catChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  scroll: { padding: 16, paddingBottom: 36 },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  intro: { fontFamily: FONTS.regular, fontSize: 12, flex: 1 },
  clearText: { fontFamily: FONTS.bold, fontSize: 12 },
  section: { marginBottom: 18 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
    marginBottom: 10,
    borderBottomWidth: 1,
  },
  sectionHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 13.5, letterSpacing: -0.1 },
  sectionCount: { fontFamily: FONTS.bold, fontSize: 11, fontVariant: ['tabular-nums'] },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 9,
  },
  typeCard: { width: '48.6%', padding: 11 },
  typeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  typeIcon: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeName: { fontFamily: FONTS.bold, fontSize: 12.5, lineHeight: 16 },
  typeDesc: { fontFamily: FONTS.regular, fontSize: 10.5, marginTop: 3, lineHeight: 14 },
});
