import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { createContact, deleteContact, getAllContacts } from '../../services/contactService';
import { createTemplate, deleteTemplate, getAllTemplates } from '../../services/templateService';
import { ContactRecord, ContactType, TemplateRecord } from '../../types';
import { GST_RATES } from '../../constants/cargo';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  ResponsiveContainer,
  SubscriptionNoticeBanner,
} from '../../components/ui';
import { FadeInView } from '../../components/FadeInView';
import { RADII } from '../../theme/colors';
import { FONTS } from '../../theme/typography';

type DirectoryTab = 'TEMPLATES' | 'ITEMS' | 'PARTIES' | 'SERIES';

interface ItemPreset {
  id: string;
  description: string;
  hsnCode: string;
  unit: string;
  price: number;
  gstRate: number;
}

interface SeriesSettings {
  prefix: string;
  financialYear: string;
  startSequence: string;
  paddingDigits: string;
  suffix: string;
}

const ITEM_PRESETS_KEY = 'cargoms_item_presets_v1';
const SERIES_KEY = 'cargoms_fy_series_v1';

const DEFAULT_SERIES: SeriesSettings = {
  prefix: 'INV/',
  financialYear: '2026-27',
  startSequence: '1',
  paddingDigits: '3',
  suffix: '',
};

export function TemplatesPartiesScreen({ navigation }: any) {
  const { colors } = useThemeStore();
  const { user } = useAuthStore();
  const { refreshPendingCount } = useSyncStore();

  const [tab, setTab] = useState<DirectoryTab>('TEMPLATES');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [itemPresets, setItemPresets] = useState<ItemPreset[]>([]);
  const [series, setSeries] = useState<SeriesSettings>(DEFAULT_SERIES);

  // Add Template Modal
  const [tplModal, setTplModal] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplIssuer, setTplIssuer] = useState('');
  const [tplIssuerGstin, setTplIssuerGstin] = useState('');
  const [tplBuyer, setTplBuyer] = useState('');
  const [tplBuyerGstin, setTplBuyerGstin] = useState('');
  const [tplItemDesc, setTplItemDesc] = useState('');
  const [tplItemHsn, setTplItemHsn] = useState('48191010');
  const [tplItemRate, setTplItemRate] = useState('0');
  const [tplItemGst, setTplItemGst] = useState(5);

  // Add Item Preset Modal
  const [itemModal, setItemModal] = useState(false);
  const [itemDesc, setItemDesc] = useState('');
  const [itemHsn, setItemHsn] = useState('48191010');
  const [itemUnit, setItemUnit] = useState('Pcs');
  const [itemPrice, setItemPrice] = useState('');
  const [itemGst, setItemGst] = useState(18);

  // Add Party Modal
  const [partyModal, setPartyModal] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [partyType, setPartyType] = useState<ContactType>('CONSIGNEE');
  const [partyTaxId, setPartyTaxId] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [partyEmail, setPartyEmail] = useState('');
  const [partyAddress, setPartyAddress] = useState('');

  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    const [tRes, cRes, rawItems, rawSeries] = await Promise.all([
      getAllTemplates().catch(() => ({ templates: [] })),
      getAllContacts().catch(() => ({ contacts: [] })),
      AsyncStorage.getItem(ITEM_PRESETS_KEY).catch(() => null),
      AsyncStorage.getItem(SERIES_KEY).catch(() => null),
    ]);
    setTemplates(tRes.templates);
    setContacts(cRes.contacts);
    if (rawItems) {
      try {
        setItemPresets(JSON.parse(rawItems));
      } catch {}
    }
    if (rawSeries) {
      try {
        setSeries({ ...DEFAULT_SERIES, ...JSON.parse(rawSeries) });
      } catch {}
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  useEffect(() => {
    navigation.setOptions({ title: 'Billing Templates & Directory' });
  }, [navigation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  // Filtered views
  const q = search.trim().toLowerCase();
  const filteredTemplates = templates.filter((t) => {
    if (!q) return true;
    const d = t.data || {};
    return (
      (t.name || '').toLowerCase().includes(q) ||
      (d.companyDetails?.companyName || d.companyName || '').toLowerCase().includes(q) ||
      (d.buyer?.buyerName || d.buyerName || '').toLowerCase().includes(q)
    );
  });
  const filteredContacts = contacts.filter((c) => {
    if (!q) return true;
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.taxId || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });
  const filteredItems = itemPresets.filter((it) => {
    if (!q) return true;
    return (
      it.description.toLowerCase().includes(q) ||
      it.hsnCode.toLowerCase().includes(q)
    );
  });

  // Actions
  const handleCreateBillFromTemplate = (tpl: TemplateRecord) => {
    const d = tpl.data || {};
    const comp = d.companyDetails || {};
    const buyer = d.buyer || {};
    const cons = d.consignee || {};
    navigation.navigate('DocumentDetail', {
      mode: 'create',
      documentType: tpl.documentType || 'TAX_INVOICE',
      category: 'OTHER',
      invoiceKind: 'SALES',
      templateData: {
        companyName: comp.companyName || d.companyName || '',
        companyAddress: comp.companyAddress || d.companyAddress || '',
        companyGstin: comp.companyGstin || d.companyGstin || '',
        bankName: comp.bankName || d.bankName || '',
        accountNumber: comp.accountNumber || d.accountNumber || '',
        ifscCode: comp.ifscCode || d.ifscCode || '',
        branchName: comp.branchName || d.branchName || '',
        buyerName: buyer.buyerName || d.buyerName || '',
        buyerAddress: buyer.buyerAddress || d.buyerAddress || '',
        buyerGstin: buyer.buyerGstin || d.buyerGstin || '',
        consigneeName: cons.consigneeName || d.consigneeName || '',
        items: Array.isArray(d.items) && d.items.length > 0 ? d.items : undefined,
      },
    });
  };

  const handleSaveTemplate = async () => {
    if (!tplName.trim()) {
      Alert.alert('Validation', 'Template name is required.');
      return;
    }
    setSaving(true);
    try {
      const items = tplItemDesc.trim()
        ? [
            {
              sn: 1,
              description: tplItemDesc.trim(),
              hsnCode: tplItemHsn.trim() || '48191010',
              qty: 1,
              unit: 'Pcs',
              price: Number(tplItemRate) || 0,
              gstRate: tplItemGst,
            },
          ]
        : [];
      await createTemplate({
        name: tplName.trim(),
        description: 'Full Invoice Template',
        documentType: 'TAX_INVOICE',
        data: {
          category: 'Full Invoice Template',
          companyDetails: {
            companyName: tplIssuer.trim(),
            companyGstin: tplIssuerGstin.trim(),
          },
          buyer: {
            buyerName: tplBuyer.trim(),
            buyerGstin: tplBuyerGstin.trim(),
          },
          items,
        },
      });
      await refreshPendingCount();
      setTplModal(false);
      setTplName('');
      setTplIssuer('');
      setTplIssuerGstin('');
      setTplBuyer('');
      setTplBuyerGstin('');
      setTplItemDesc('');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to save template.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveItemPreset = async () => {
    if (!itemDesc.trim()) {
      Alert.alert('Validation', 'Item description is required.');
      return;
    }
    const next: ItemPreset[] = [
      {
        id: `item_${Date.now()}`,
        description: itemDesc.trim(),
        hsnCode: itemHsn.trim() || '48191010',
        unit: itemUnit.trim() || 'Pcs',
        price: Number(itemPrice) || 0,
        gstRate: itemGst,
      },
      ...itemPresets,
    ];
    setItemPresets(next);
    await AsyncStorage.setItem(ITEM_PRESETS_KEY, JSON.stringify(next));
    setItemModal(false);
    setItemDesc('');
    setItemPrice('');
  };

  const handleDeleteItemPreset = async (id: string) => {
    const next = itemPresets.filter((it) => it.id !== id);
    setItemPresets(next);
    await AsyncStorage.setItem(ITEM_PRESETS_KEY, JSON.stringify(next));
  };

  const handleSaveParty = async () => {
    if (!partyName.trim()) {
      Alert.alert('Validation', 'Party name is required.');
      return;
    }
    setSaving(true);
    try {
      await createContact({
        type: partyType,
        name: partyName.trim(),
        company: partyName.trim(),
        taxId: partyTaxId.trim() || undefined,
        phone: partyPhone.trim() || undefined,
        email: partyEmail.trim() || undefined,
        address: partyAddress.trim() || undefined,
      });
      await refreshPendingCount();
      setPartyModal(false);
      setPartyName('');
      setPartyTaxId('');
      setPartyPhone('');
      setPartyEmail('');
      setPartyAddress('');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to save party.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSeries = async () => {
    await AsyncStorage.setItem(SERIES_KEY, JSON.stringify(series));
    Alert.alert('Series Saved', `Next invoice format: ${previewInvoiceNumber}`);
  };

  const paddedSeq = String(Number(series.startSequence) || 1).padStart(
    Number(series.paddingDigits) || 3,
    '0'
  );
  const previewInvoiceNumber = `${series.prefix}${paddedSeq}/${series.financialYear}${
    series.suffix ? `/${series.suffix}` : ''
  }`;

  const tabs: Array<{ id: DirectoryTab; label: string }> = [
    { id: 'TEMPLATES', label: `Templates (${templates.length})` },
    { id: 'ITEMS', label: `Items (${itemPresets.length})` },
    { id: 'PARTIES', label: `Directory (${contacts.length})` },
    { id: 'SERIES', label: 'FY & Series' },
  ];

  const onAddPress = () => {
    if (tab === 'TEMPLATES') setTplModal(true);
    else if (tab === 'ITEMS') setItemModal(true);
    else if (tab === 'PARTIES') setPartyModal(true);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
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
          <SubscriptionNoticeBanner user={user} onPress={() => navigation.navigate('Settings')} />

          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heading, { color: colors.text }]}>
                Billing Templates & Directory
              </Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                Full invoice templates, cargo item presets, company directory & FY series.
              </Text>
            </View>
            {tab !== 'SERIES' ? (
              <Button
                title={tab === 'TEMPLATES' ? 'New Template' : tab === 'ITEMS' ? 'Add Item' : 'Add Party'}
                icon="add"
                compact
                onPress={onAddPress}
              />
            ) : null}
          </View>

          {/* 4 Desktop-Parity Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            bounces
            alwaysBounceHorizontal
            overScrollMode="always"
            contentContainerStyle={styles.tabsRow}
          >
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={[
                    styles.tabChip,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: FONTS.bold,
                      fontSize: 11.5,
                      color: active ? colors.primaryFg : colors.textSecondary,
                    }}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Search Bar */}
          {tab !== 'SERIES' ? (
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search" size={15} color={colors.textMuted} />
              <TextInput
                placeholder={
                  tab === 'TEMPLATES'
                    ? 'Search templates by title, buyer, company...'
                    : tab === 'ITEMS'
                    ? 'Search cargo & packaging items...'
                    : 'Search company, GSTIN, email...'
                }
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
                style={[styles.searchInput, { color: colors.text }]}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {/* TAB 1: FULL INVOICE TEMPLATES */}
          {tab === 'TEMPLATES' ? (
            <>
              <Text style={[styles.showing, { color: colors.textMuted }]}>
                Showing {filteredTemplates.length} of {templates.length} template(s)
              </Text>
              {filteredTemplates.length === 0 ? (
                <EmptyState
                  icon="bookmarks-outline"
                  title="No invoice templates found"
                  description="Create a template here or sync from CargoMS Desktop / Web."
                  actionLabel="New Template"
                  onAction={() => setTplModal(true)}
                />
              ) : (
                filteredTemplates.map((tpl) => {
                  const d = tpl.data || {};
                  const issuer = d.companyDetails?.companyName || d.companyName || '—';
                  const buyer = d.buyer?.buyerName || d.buyerName || '—';
                  const gstin = d.buyer?.buyerGstin || d.buyerGstin || 'N/A';
                  const cons = d.consignee?.consigneeName || d.consigneeName || '—';
                  const itemsSummary = Array.isArray(d.items) && d.items.length > 0
                    ? d.items.map((it: any) => `${it.description} (${it.gstRate || 0}% GST)`).join(', ')
                    : 'No default items';

                  return (
                    <Card key={tpl.id} style={styles.tplCard}>
                      <View style={styles.tplHead}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.tplName, { color: colors.text }]}>{tpl.name}</Text>
                          <Badge label={tpl.description || 'Full Invoice Template'} tone="info" />
                        </View>
                        <TouchableOpacity
                          onPress={() =>
                            Alert.alert('Delete Template', `Delete ${tpl.name}?`, [
                              { text: 'Cancel', style: 'cancel' },
                              {
                                text: 'Delete',
                                style: 'destructive',
                                onPress: async () => {
                                  await deleteTemplate(tpl.id);
                                  await loadAll();
                                },
                              },
                            ])
                          }
                        >
                          <Ionicons name="trash-outline" size={17} color={colors.danger} />
                        </TouchableOpacity>
                      </View>

                      <View style={[styles.tplMeta, { borderTopColor: colors.border }]}>
                        <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                          <Text style={styles.metaKey}>Issuer: </Text>
                          {issuer}
                        </Text>
                        <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                          <Text style={styles.metaKey}>Billed To: </Text>
                          {buyer}
                        </Text>
                        <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                          <Text style={styles.metaKey}>GSTIN: </Text>
                          {gstin}
                        </Text>
                        <Text style={[styles.metaLine, { color: colors.textSecondary }]}>
                          <Text style={styles.metaKey}>Shipped To: </Text>
                          {cons}
                        </Text>
                        <Text style={[styles.metaLine, { color: colors.textMuted, marginTop: 3 }]}>
                          <Text style={styles.metaKey}>Items: </Text>
                          {itemsSummary}
                        </Text>
                      </View>

                      <Button
                        title="Create Bill from Template"
                        icon="receipt-outline"
                        compact
                        onPress={() => handleCreateBillFromTemplate(tpl)}
                        style={{ marginTop: 10 }}
                      />
                    </Card>
                  );
                })
              )}
            </>
          ) : null}

          {/* TAB 2: CARGO & PACKAGING ITEM PRESETS */}
          {tab === 'ITEMS' ? (
            <>
              <Text style={[styles.showing, { color: colors.textMuted }]}>
                Showing {filteredItems.length} of {itemPresets.length} item preset(s)
              </Text>
              {filteredItems.length === 0 ? (
                <EmptyState
                  icon="cube-outline"
                  title="No cargo & packaging items"
                  description="Save reusable boxes, DGD charges, HSN codes & GST rates for faster billing."
                  actionLabel="Add Item Preset"
                  onAction={() => setItemModal(true)}
                />
              ) : (
                filteredItems.map((it) => (
                  <Card key={it.id} style={styles.rowCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowName, { color: colors.text }]}>{it.description}</Text>
                      <Text style={[styles.rowMeta, { color: colors.textMuted }]}>
                        HSN: {it.hsnCode} · Unit: {it.unit} · ₹{it.price.toFixed(2)} · {it.gstRate}% GST
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteItemPreset(it.id)}>
                      <Ionicons name="trash-outline" size={17} color={colors.danger} />
                    </TouchableOpacity>
                  </Card>
                ))
              )}
            </>
          ) : null}

          {/* TAB 3: COMPANY & DIRECTORY */}
          {tab === 'PARTIES' ? (
            <>
              <Text style={[styles.showing, { color: colors.textMuted }]}>
                Showing {filteredContacts.length} of {contacts.length} party record(s)
              </Text>
              {filteredContacts.length === 0 ? (
                <EmptyState
                  icon="people-outline"
                  title="No companies in directory"
                  description="Add customers, shippers, consignees or vendors synced with CargoMS Web."
                  actionLabel="Add Party"
                  onAction={() => setPartyModal(true)}
                />
              ) : (
                filteredContacts.map((c) => (
                  <Card key={c.id} style={styles.rowCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowName, { color: colors.text }]}>{c.name}</Text>
                      <Text style={[styles.rowMeta, { color: colors.textMuted }]}>
                        {c.taxId ? `GSTIN: ${c.taxId}` : c.email || c.phone || 'No contact details'}
                      </Text>
                    </View>
                    <Badge label={c.type} tone="info" />
                    <TouchableOpacity
                      onPress={() =>
                        Alert.alert('Delete Party', `Delete ${c.name}?`, [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: async () => {
                              await deleteContact(c.id);
                              await loadAll();
                            },
                          },
                        ])
                      }
                      style={{ marginLeft: 8 }}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.danger} />
                    </TouchableOpacity>
                  </Card>
                ))
              )}
            </>
          ) : null}

          {/* TAB 4: FINANCIAL YEAR & SERIES SETTINGS */}
          {tab === 'SERIES' ? (
            <Card style={{ marginTop: 6 }}>
              <Text style={[styles.tplName, { color: colors.text, marginBottom: 4 }]}>
                Financial Year & Invoice Series
              </Text>
              <Text style={[styles.rowMeta, { color: colors.textMuted, marginBottom: 12 }]}>
                Configure automatic numbering format matching CargoMS Desktop.
              </Text>

              <View style={[styles.previewBox, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
                <Text style={{ fontFamily: FONTS.bold, fontSize: 10, color: colors.textMuted }}>
                  NEXT INVOICE NUMBER PREVIEW
                </Text>
                <Text style={{ fontFamily: FONTS.extrabold, fontSize: 18, color: colors.primaryText, marginTop: 2 }}>
                  {previewInvoiceNumber}
                </Text>
              </View>

              <Input
                label="Series Prefix"
                value={series.prefix}
                onChangeText={(v) => setSeries((s) => ({ ...s, prefix: v }))}
              />
              <Input
                label="Financial Year"
                value={series.financialYear}
                onChangeText={(v) => setSeries((s) => ({ ...s, financialYear: v }))}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input
                  label="Start Sequence"
                  keyboardType="numeric"
                  value={series.startSequence}
                  onChangeText={(v) => setSeries((s) => ({ ...s, startSequence: v }))}
                  containerStyle={{ flex: 1 }}
                />
                <Input
                  label="Padding Digits"
                  keyboardType="numeric"
                  value={series.paddingDigits}
                  onChangeText={(v) => setSeries((s) => ({ ...s, paddingDigits: v }))}
                  containerStyle={{ flex: 1 }}
                />
              </View>
              <Input
                label="Optional Suffix"
                placeholder="Leave blank if unused"
                value={series.suffix}
                onChangeText={(v) => setSeries((s) => ({ ...s, suffix: v }))}
              />
              <Button title="Save Series Settings" icon="save-outline" onPress={handleSaveSeries} />
            </Card>
          ) : null}
          </FadeInView>
        </ResponsiveContainer>
      </ScrollView>

      {/* New Template Modal */}
      <Modal visible={tplModal} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>New Invoice Template</Text>
              <TouchableOpacity onPress={() => setTplModal(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 460 }} bounces alwaysBounceVertical overScrollMode="always">
              <Input label="Template Title" placeholder="e.g. Standard DGD Invoice" value={tplName} onChangeText={setTplName} />
              <Input label="Issuer Company Name" value={tplIssuer} onChangeText={setTplIssuer} />
              <Input label="Issuer GSTIN" autoCapitalize="characters" value={tplIssuerGstin} onChangeText={setTplIssuerGstin} />
              <Input label="Default Buyer (Optional)" value={tplBuyer} onChangeText={setTplBuyer} />
              <Input label="Buyer GSTIN" autoCapitalize="characters" value={tplBuyerGstin} onChangeText={setTplBuyerGstin} />
              <Input label="Default Item Description" placeholder="UN APPROVED BOX X3" value={tplItemDesc} onChangeText={setTplItemDesc} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input label="HSN" value={tplItemHsn} onChangeText={setTplItemHsn} containerStyle={{ flex: 1 }} />
                <Input label="Rate (₹)" keyboardType="numeric" value={tplItemRate} onChangeText={setTplItemRate} containerStyle={{ flex: 1 }} />
              </View>
              <Button title="Save Template" loading={saving} onPress={handleSaveTemplate} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Item Preset Modal */}
      <Modal visible={itemModal} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Add Cargo / Packaging Item</Text>
              <TouchableOpacity onPress={() => setItemModal(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Input label="Item Description" placeholder="UN APPROVED BOX X6" value={itemDesc} onChangeText={setItemDesc} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Input label="HSN / SAC" value={itemHsn} onChangeText={setItemHsn} containerStyle={{ flex: 1 }} />
              <Input label="Unit" value={itemUnit} onChangeText={setItemUnit} containerStyle={{ flex: 1 }} />
            </View>
            <Input label="Default Rate (₹)" keyboardType="numeric" value={itemPrice} onChangeText={setItemPrice} />
            <View style={styles.typeRow}>
              {GST_RATES.map((r) => {
                const active = itemGst === r;
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setItemGst(r)}
                    style={[styles.typeChip, { backgroundColor: active ? colors.primary : colors.bgSecondary }]}
                  >
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: active ? colors.primaryFg : colors.textSecondary }}>
                      {r}%
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Button title="Save Item Preset" onPress={handleSaveItemPreset} />
          </View>
        </View>
      </Modal>

      {/* Add Party Modal */}
      <Modal visible={partyModal} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Add Company / Party</Text>
              <TouchableOpacity onPress={() => setPartyModal(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Input label="Company / Party Name" value={partyName} onChangeText={setPartyName} />
            <View style={styles.typeRow}>
              {(['CONSIGNEE', 'SHIPPER', 'CARRIER', 'AGENT'] as ContactType[]).map((t) => {
                const active = partyType === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setPartyType(t)}
                    style={[styles.typeChip, { backgroundColor: active ? colors.primary : colors.bgSecondary }]}
                  >
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 10, color: active ? colors.primaryFg : colors.textSecondary }}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Input label="GSTIN / Tax ID" autoCapitalize="characters" value={partyTaxId} onChangeText={setPartyTaxId} />
            <Input label="Phone" keyboardType="phone-pad" value={partyPhone} onChangeText={setPartyPhone} />
            <Input label="Email" autoCapitalize="none" value={partyEmail} onChangeText={setPartyEmail} />
            <Input label="Address" multiline value={partyAddress} onChangeText={setPartyAddress} />
            <Button title="Save Party" loading={saving} onPress={handleSaveParty} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 36 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  heading: { fontFamily: FONTS.extrabold, fontSize: 19, letterSpacing: -0.3 },
  sub: { fontFamily: FONTS.regular, fontSize: 11.5, marginTop: 2 },
  tabsRow: { gap: 6, paddingBottom: 10 },
  tabChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADII.sm, borderWidth: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginBottom: 8,
  },
  searchInput: { fontFamily: FONTS.regular, flex: 1, fontSize: 13, padding: 0 },
  showing: { fontFamily: FONTS.medium, fontSize: 11, marginBottom: 8 },
  tplCard: { marginBottom: 10 },
  tplHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  tplName: { fontFamily: FONTS.bold, fontSize: 15, marginBottom: 4 },
  tplMeta: { marginTop: 10, paddingTop: 9, borderTopWidth: 1, gap: 2 },
  metaLine: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 17 },
  metaKey: { fontFamily: FONTS.bold },
  rowCard: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, padding: 12 },
  rowName: { fontFamily: FONTS.bold, fontSize: 13.5 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 2 },
  previewBox: { padding: 12, borderRadius: RADII.sm, borderWidth: 1, marginBottom: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: RADII.sheet, borderTopRightRadius: RADII.sheet, borderWidth: 1, padding: 18, paddingBottom: 28 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  typeRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  typeChip: { flex: 1, paddingVertical: 7, borderRadius: RADII.xs, alignItems: 'center' },
});
