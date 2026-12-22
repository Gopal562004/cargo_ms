import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { useSyncStore } from '../../store/syncStore';
import {
  createDocument,
  deleteDocument,
  downloadAndShareDocumentPDF,
  duplicateDocument,
  getDocumentById,
  getDocumentHistory,
  printDocumentPDF,
  updateDocument,
  updateDocumentStatus,
} from '../../services/documentService';
import {
  DocumentCategory,
  DocumentStatus,
  InvoiceLineItem,
  StatusHistoryEntry,
} from '../../types';
import {
  DOCUMENT_TYPES,
  GST_RATES,
  STATUS_TRANSITIONS,
  formatCurrency,
  formatShortDate,
} from '../../constants/cargo';
import {
  Badge,
  Button,
  Card,
  Input,
  LoadingView,
  StatusPill,
} from '../../components/ui';

export function DocumentDetailScreen({ navigation, route }: any) {
  const { colors } = useThemeStore();
  const { refreshPendingCount } = useSyncStore();

  const initialMode: 'create' | 'edit' = route?.params?.mode || (route?.params?.id ? 'edit' : 'create');
  const docId: string | undefined = route?.params?.id;
  const initialType: string = route?.params?.documentType || 'TAX_INVOICE';
  const initialCategory: DocumentCategory =
    route?.params?.category || DOCUMENT_TYPES[initialType]?.category || 'OTHER';
  const initialInvoiceKind: 'SALES' | 'PURCHASE' = route?.params?.invoiceKind || 'SALES';

  const [loading, setLoading] = useState(initialMode === 'edit');
  const [saving, setSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const [documentType, setDocumentType] = useState(initialType);
  const [category, setCategory] = useState<DocumentCategory>(initialCategory);
  const [documentNumber, setDocumentNumber] = useState('');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<DocumentStatus>('DRAFT');
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [formData, setFormData] = useState<Record<string, any>>({
    invoiceKind: initialInvoiceKind,
    taxType: 'INTRA_STATE',
    invoiceDate: new Date().toLocaleDateString('en-GB'),
  });
  const [items, setItems] = useState<InvoiceLineItem[]>([
    { sn: 1, description: '', hsnCode: '996713', qty: 1, unit: 'Pcs', price: 0, gstRate: 18 },
  ]);

  const isTaxInvoice = documentType === 'TAX_INVOICE';
  const isPurchase = isTaxInvoice && formData.invoiceKind === 'PURCHASE';
  const isAir = category === 'AIR_FREIGHT' || category === 'EDI';
  const isSea = category === 'SEA_FREIGHT';

  const setField = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    const meta = DOCUMENT_TYPES[documentType];
    navigation.setOptions({
      title:
        initialMode === 'create'
          ? isPurchase
            ? 'New Purchase Bill'
            : `New ${meta?.shortName || documentType}`
          : documentNumber || meta?.shortName || 'Document',
    });
  }, [navigation, initialMode, documentType, documentNumber, isPurchase]);

  useEffect(() => {
    if (initialMode === 'edit' && docId) {
      (async () => {
        try {
          const doc = await getDocumentById(docId);
          setDocumentType(doc.documentType);
          setCategory(doc.category);
          setDocumentNumber(doc.documentNumber || '');
          setTitle(doc.title || '');
          setStatus(doc.status);
          const d = doc.data || {};
          setFormData(d);
          if (Array.isArray(d.items) && d.items.length > 0) {
            setItems(d.items);
          }
          const h = await getDocumentHistory(docId);
          setHistory(h);
        } catch (err: any) {
          Alert.alert('Error', err?.message || 'Unable to load document');
        } finally {
          setLoading(false);
        }
      })();
    }
  }, [initialMode, docId]);

  // Live GST invoice totals
  const totals = useMemo(() => {
    let subTotal = 0;
    let totalGst = 0;
    const isIntra = (formData.taxType || 'INTRA_STATE') === 'INTRA_STATE';

    for (const it of items) {
      const lineBase = (Number(it.qty) || 0) * (Number(it.price) || 0);
      const gst = (lineBase * (Number(it.gstRate) || 0)) / 100;
      subTotal += lineBase;
      totalGst += gst;
    }

    return {
      subTotal,
      cgstAmount: isIntra ? totalGst / 2 : 0,
      sgstAmount: isIntra ? totalGst / 2 : 0,
      igstAmount: isIntra ? 0 : totalGst,
      totalGst,
      grandTotal: subTotal + totalGst,
    };
  }, [items, formData.taxType]);

  const updateItem = (index: number, patch: Partial<InvoiceLineItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { sn: prev.length + 1, description: '', hsnCode: '996713', qty: 1, unit: 'Pcs', price: 0, gstRate: 18 },
    ]);
  };

  const removeItem = (index: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const mergedData = isTaxInvoice
        ? {
            ...formData,
            invoiceNumber: documentNumber || formData.invoiceNumber,
            items,
            subTotal: totals.subTotal,
            taxableAmount: totals.subTotal,
            cgstAmount: totals.cgstAmount,
            sgstAmount: totals.sgstAmount,
            igstAmount: totals.igstAmount,
            totalGst: totals.totalGst,
            grandTotal: totals.grandTotal,
            totalAmount: totals.grandTotal,
          }
        : formData;

      if (initialMode === 'create' || !docId) {
        const res = await createDocument({
          documentType,
          category,
          documentNumber: documentNumber.trim() || undefined,
          title:
            title.trim() ||
            (isPurchase
              ? `Purchase Bill - ${formData.vendorName || 'Vendor'}`
              : `${DOCUMENT_TYPES[documentType]?.shortName || documentType}`),
          status,
          data: mergedData,
        });
        await refreshPendingCount();
        Alert.alert(
          res.queuedOffline ? 'Saved Offline' : 'Document Saved',
          res.queuedOffline
            ? 'Queued locally and will sync automatically when back online.'
            : 'Saved & synchronized with your active CargoMS portal.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      } else {
        const res = await updateDocument(docId, {
          documentNumber: documentNumber.trim() || undefined,
          title: title.trim() || undefined,
          status,
          data: mergedData,
        });
        await refreshPendingCount();
        Alert.alert(
          res.queuedOffline ? 'Updated Offline' : 'Document Updated',
          res.queuedOffline
            ? 'Queued locally and will sync when connectivity returns.'
            : 'Changes synced across CargoMS portals.'
        );
      }
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (nextStatus: DocumentStatus) => {
    if (!docId) {
      setStatus(nextStatus);
      return;
    }
    try {
      const res = await updateDocumentStatus(docId, nextStatus, `Updated from CargoMS Mobile`);
      setStatus(nextStatus);
      await refreshPendingCount();
      Alert.alert(
        res.queuedOffline ? 'Queued Offline' : 'Status Updated',
        `Document status changed to ${nextStatus.replace(/_/g, ' ')}.`
      );
    } catch (err: any) {
      Alert.alert('Status Error', err?.message || 'Unable to change status.');
    }
  };

  const handleDuplicate = async () => {
    if (!docId) return;
    try {
      const copy = await duplicateDocument(docId);
      Alert.alert('Duplicated', `Created copy ${copy.documentNumber || ''}`, [
        {
          text: 'Open Copy',
          onPress: () => navigation.replace('DocumentDetail', { id: copy.id, mode: 'edit' }),
        },
        { text: 'Stay Here' },
      ]);
    } catch (err: any) {
      Alert.alert('Duplicate Failed', err?.message || 'Could not duplicate document.');
    }
  };

  const handleDelete = () => {
    if (!docId) return;
    Alert.alert('Delete Document', 'Are you sure you want to delete this document?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDocument(docId);
            await refreshPendingCount();
            navigation.goBack();
          } catch (err: any) {
            Alert.alert('Delete Failed', err?.message || 'Unable to delete document.');
          }
        },
      },
    ]);
  };

  const handleSharePdf = async () => {
    if (!docId) {
      Alert.alert('Save First', 'Please save the document before exporting PDF.');
      return;
    }
    setPdfBusy(true);
    try {
      await downloadAndShareDocumentPDF(docId, documentNumber);
    } catch (err: any) {
      Alert.alert('PDF Error', err?.message || 'Unable to download PDF from portal.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!docId) {
      Alert.alert('Save First', 'Please save the document before printing.');
      return;
    }
    setPdfBusy(true);
    try {
      await printDocumentPDF(docId, documentNumber);
    } catch (err: any) {
      Alert.alert('Print Error', err?.message || 'Unable to print PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading) return <LoadingView message="Loading document..." />;

  const nextStatuses = STATUS_TRANSITIONS[status] || [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Header Summary Card */}
          <Card style={{ marginBottom: 12 }}>
            <View style={styles.topMeta}>
              <Badge label={DOCUMENT_TYPES[documentType]?.shortName || documentType} tone="primary" />
              <StatusPill status={status} />
            </View>
            <Input
              label={isTaxInvoice ? 'Invoice / Bill Number' : 'Document / AWB / B/L Number'}
              placeholder={isTaxInvoice ? 'INV/001/2026-27' : isAir ? '176-12345678' : 'DOC-2026-001'}
              value={documentNumber}
              onChangeText={setDocumentNumber}
              containerStyle={{ marginTop: 10 }}
            />
            <Input
              label="Reference Title"
              placeholder="Optional descriptive title"
              value={title}
              onChangeText={setTitle}
            />

            {initialMode === 'edit' && docId ? (
              <View style={styles.pdfRow}>
                <Button
                  title="Share PDF"
                  icon="share-outline"
                  variant="secondary"
                  compact
                  loading={pdfBusy}
                  onPress={handleSharePdf}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Print"
                  icon="print-outline"
                  variant="secondary"
                  compact
                  loading={pdfBusy}
                  onPress={handlePrintPdf}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </Card>

          {/* Status Workflow */}
          {nextStatuses.length > 0 ? (
            <Card style={{ marginBottom: 12 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Workflow Status</Text>
              <View style={styles.statusChips}>
                {nextStatuses.map((s) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => handleStatusChange(s)}
                    style={[
                      styles.statusChip,
                      { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}
                  >
                    <Text style={{ color: colors.primaryText, fontSize: 12, fontWeight: '700' }}>
                      Mark {s.replace(/_/g, ' ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Card>
          ) : null}

          {/* TAX INVOICE / PURCHASE BILL EDITOR */}
          {isTaxInvoice ? (
            <>
              <Card style={{ marginBottom: 12 }}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  {isPurchase ? 'Vendor & Expense Details' : 'Buyer & Tax Details'}
                </Text>

                <View style={styles.row2}>
                  <Input
                    label="Date"
                    placeholder="DD/MM/YYYY"
                    value={formData.invoiceDate || formData.billDate || ''}
                    onChangeText={(v) => setField(isPurchase ? 'billDate' : 'invoiceDate', v)}
                    containerStyle={{ flex: 1 }}
                  />
                  <Input
                    label="AWB / Ref No"
                    placeholder="176-XXXX XXXX"
                    value={formData.airwayBillNo || ''}
                    onChangeText={(v) => setField('airwayBillNo', v)}
                    containerStyle={{ flex: 1 }}
                  />
                </View>

                <Input
                  label={isPurchase ? 'Vendor Name' : 'Buyer Name'}
                  placeholder={isPurchase ? 'Airline / Vendor Pvt Ltd' : 'Customer Logistics Pvt Ltd'}
                  value={isPurchase ? formData.vendorName || '' : formData.buyerName || ''}
                  onChangeText={(v) => setField(isPurchase ? 'vendorName' : 'buyerName', v)}
                />
                <Input
                  label={isPurchase ? 'Vendor GSTIN' : 'Buyer GSTIN'}
                  placeholder="27XXXXX1234X1Z5"
                  autoCapitalize="characters"
                  value={isPurchase ? formData.vendorGstin || '' : formData.buyerGstin || ''}
                  onChangeText={(v) => setField(isPurchase ? 'vendorGstin' : 'buyerGstin', v)}
                />
                <Input
                  label="Address"
                  placeholder="Full billing address"
                  multiline
                  value={isPurchase ? formData.vendorAddress || '' : formData.buyerAddress || ''}
                  onChangeText={(v) => setField(isPurchase ? 'vendorAddress' : 'buyerAddress', v)}
                />

                <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Tax Regime</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                  {(['INTRA_STATE', 'INTER_STATE'] as const).map((tt) => {
                    const active = (formData.taxType || 'INTRA_STATE') === tt;
                    return (
                      <TouchableOpacity
                        key={tt}
                        onPress={() => setField('taxType', tt)}
                        style={[
                          styles.taxToggle,
                          {
                            backgroundColor: active ? colors.primary : colors.bgSecondary,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                          {tt === 'INTRA_STATE' ? 'CGST + SGST' : 'IGST'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Card>

              {/* Line Items */}
              <Card style={{ marginBottom: 12 }}>
                <View style={styles.itemsHeader}>
                  <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 0 }]}>
                    Line Items ({items.length})
                  </Text>
                  <TouchableOpacity onPress={addItem} style={styles.addItemBtn}>
                    <Ionicons name="add-circle" size={18} color={colors.primaryText} />
                    <Text style={{ color: colors.primaryText, fontWeight: '700', fontSize: 12 }}>
                      Add Item
                    </Text>
                  </TouchableOpacity>
                </View>

                {items.map((item, idx) => (
                  <View
                    key={idx}
                    style={[styles.lineItemBox, { borderColor: colors.border, backgroundColor: colors.bgSecondary }]}
                  >
                    <View style={styles.lineItemTop}>
                      <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                        Item #{idx + 1}
                      </Text>
                      {items.length > 1 ? (
                        <TouchableOpacity onPress={() => removeItem(idx)}>
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <Input
                      label="Description"
                      placeholder="DGD Charges / UN Box / Freight"
                      value={item.description}
                      onChangeText={(v) => updateItem(idx, { description: v })}
                    />
                    <View style={styles.row3}>
                      <Input
                        label="Qty"
                        keyboardType="numeric"
                        value={String(item.qty)}
                        onChangeText={(v) => updateItem(idx, { qty: Number(v) || 0 })}
                        containerStyle={{ flex: 1 }}
                      />
                      <Input
                        label="Rate (₹)"
                        keyboardType="numeric"
                        value={String(item.price)}
                        onChangeText={(v) => updateItem(idx, { price: Number(v) || 0 })}
                        containerStyle={{ flex: 1.4 }}
                      />
                      <Input
                        label="HSN"
                        value={item.hsnCode || ''}
                        onChangeText={(v) => updateItem(idx, { hsnCode: v })}
                        containerStyle={{ flex: 1.2 }}
                      />
                    </View>
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>GST %</Text>
                    <View style={styles.gstRow}>
                      {GST_RATES.map((rate) => {
                        const active = Number(item.gstRate) === rate;
                        return (
                          <TouchableOpacity
                            key={rate}
                            onPress={() => updateItem(idx, { gstRate: rate })}
                            style={[
                              styles.gstChip,
                              {
                                backgroundColor: active ? colors.primary : colors.card,
                                borderColor: active ? colors.primary : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                              {rate}%
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ))}

                {/* Totals */}
                <View style={[styles.totalsBox, { borderTopColor: colors.border }]}>
                  <TotalLine label="Taxable Subtotal" value={formatCurrency(totals.subTotal)} color={colors.text} />
                  {totals.cgstAmount > 0 ? (
                    <>
                      <TotalLine label="CGST" value={formatCurrency(totals.cgstAmount)} color={colors.textSecondary} />
                      <TotalLine label="SGST" value={formatCurrency(totals.sgstAmount)} color={colors.textSecondary} />
                    </>
                  ) : (
                    <TotalLine label="IGST" value={formatCurrency(totals.igstAmount)} color={colors.textSecondary} />
                  )}
                  <TotalLine label="Grand Total" value={formatCurrency(totals.grandTotal)} color={colors.success} bold />
                </View>
              </Card>
            </>
          ) : (
            /* FREIGHT / EDI / COMMERCIAL EDITOR */
            <Card style={{ marginBottom: 12 }}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {isAir
                  ? 'Air Freight / eAWB Details'
                  : isSea
                  ? 'Ocean Freight / B/L Details'
                  : 'Cargo Document Details'}
              </Text>

              <View style={styles.row2}>
                <Input
                  label={isSea ? 'Port of Loading' : 'Origin Airport'}
                  placeholder={isSea ? 'INNSA' : 'BOM'}
                  autoCapitalize="characters"
                  value={isSea ? formData.portOfLoading || '' : formData.originAirport || ''}
                  onChangeText={(v) => setField(isSea ? 'portOfLoading' : 'originAirport', v)}
                  containerStyle={{ flex: 1 }}
                />
                <Input
                  label={isSea ? 'Port of Discharge' : 'Destination'}
                  placeholder={isSea ? 'AEJEA' : 'DXB'}
                  autoCapitalize="characters"
                  value={isSea ? formData.portOfDischarge || '' : formData.destinationAirport || ''}
                  onChangeText={(v) => setField(isSea ? 'portOfDischarge' : 'destinationAirport', v)}
                  containerStyle={{ flex: 1 }}
                />
              </View>

              <Input
                label="Shipper Name & Address"
                placeholder="Shipper company details"
                multiline
                value={formData.shipperName || ''}
                onChangeText={(v) => setField('shipperName', v)}
              />
              <Input
                label="Consignee Name & Address"
                placeholder="Consignee company details"
                multiline
                value={formData.consigneeName || ''}
                onChangeText={(v) => setField('consigneeName', v)}
              />
              <View style={styles.row2}>
                <Input
                  label={isSea ? 'Vessel / Voyage' : 'Flight / Carrier'}
                  placeholder={isSea ? 'MSC AURORA' : 'EK 501'}
                  value={isSea ? formData.vesselName || '' : formData.flightNumber || ''}
                  onChangeText={(v) => setField(isSea ? 'vesselName' : 'flightNumber', v)}
                  containerStyle={{ flex: 1 }}
                />
                <Input
                  label="Gross Weight (KG)"
                  keyboardType="numeric"
                  placeholder="250"
                  value={String(formData.grossWeight || '')}
                  onChangeText={(v) => setField('grossWeight', v)}
                  containerStyle={{ flex: 1 }}
                />
              </View>
              <View style={styles.row2}>
                <Input
                  label="Pieces"
                  keyboardType="numeric"
                  placeholder="10"
                  value={String(formData.pieces || '')}
                  onChangeText={(v) => setField('pieces', v)}
                  containerStyle={{ flex: 1 }}
                />
                <Input
                  label="Handling / SHC"
                  placeholder="GEN / DGR / PER"
                  autoCapitalize="characters"
                  value={formData.handlingInfo || ''}
                  onChangeText={(v) => setField('handlingInfo', v)}
                  containerStyle={{ flex: 1 }}
                />
              </View>
              <Input
                label="Nature & Quantity of Goods"
                placeholder="Describe cargo contents, UN numbers, dimensions..."
                multiline
                value={formData.goodsDescription || ''}
                onChangeText={(v) => setField('goodsDescription', v)}
              />
            </Card>
          )}

          {/* Save & Action Buttons */}
          <Button
            title={saving ? 'Saving...' : initialMode === 'create' ? 'Save & Sync Document' : 'Save Changes'}
            icon="save-outline"
            loading={saving}
            onPress={handleSave}
            style={{ marginBottom: 10 }}
          />

          {initialMode === 'edit' && docId ? (
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              <Button
                title="Duplicate"
                icon="copy-outline"
                variant="secondary"
                compact
                onPress={handleDuplicate}
                style={{ flex: 1 }}
              />
              <Button
                title="Delete"
                icon="trash-outline"
                variant="danger"
                compact
                onPress={handleDelete}
                style={{ flex: 1 }}
              />
            </View>
          ) : null}

          {/* Audit / Status History */}
          {history.length > 0 ? (
            <Card>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Status History</Text>
              {history.map((h) => (
                <View key={h.id} style={[styles.histRow, { borderBottomColor: colors.border }]}>
                  <StatusPill status={h.status} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      {h.note || 'Status updated'}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 10 }}>
                      {h.changedBy || 'System'} • {formatShortDate(h.changedAt)}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function TotalLine({
  label,
  value,
  color,
  bold,
}: {
  label: string;
  value: string;
  color: string;
  bold?: boolean;
}) {
  return (
    <View style={styles.totalLine}>
      <Text style={{ color, fontSize: bold ? 15 : 13, fontWeight: bold ? '800' : '500' }}>
        {label}
      </Text>
      <Text style={{ color, fontSize: bold ? 16 : 13, fontWeight: bold ? '800' : '700' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  topMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 10 },
  subLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  pdfRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  statusChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, borderWidth: 1 },
  row2: { flexDirection: 'row', gap: 10 },
  row3: { flexDirection: 'row', gap: 8 },
  taxToggle: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  itemsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  addItemBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lineItemBox: { borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 10 },
  lineItemTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  gstRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  gstChip: { flex: 1, paddingVertical: 6, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  totalsBox: { borderTopWidth: 1, paddingTop: 10, marginTop: 4, gap: 6 },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1 },
});
