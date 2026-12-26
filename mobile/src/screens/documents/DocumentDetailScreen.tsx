import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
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
import { getAllTemplates } from '../../services/templateService';
import {
  DocumentCategory,
  DocumentStatus,
  InvoiceLineItem,
  StatusHistoryEntry,
  TemplateRecord,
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
  ResponsiveContainer,
  StatusPill,
} from '../../components/ui';
import { DocumentSheetViewer } from '../../components/DocumentSheetViewer';
import { ConfirmModal } from '../../components/ConfirmModal';
import { FadeInView } from '../../components/FadeInView';
import { HsnPickerModal, PortPickerModal } from '../../components/IndiaPickers';
import { DatePickerModal } from '../../components/DatePickerModal';
import { CONTAINER_SIZES, SUPPORTED_CURRENCIES } from '../../constants/indiaLogistics';
import { FONTS } from '../../theme/typography';

export function DocumentDetailScreen({ navigation, route }: any) {
  const { colors } = useThemeStore();
  const { refreshPendingCount } = useSyncStore();

  const initialMode: 'create' | 'edit' = route?.params?.mode || (route?.params?.id ? 'edit' : 'create');
  const docId: string | undefined = route?.params?.id;
  const initialType: string = route?.params?.documentType || 'TAX_INVOICE';
  const initialCategory: DocumentCategory =
    route?.params?.category || DOCUMENT_TYPES[initialType]?.category || 'OTHER';
  const initialInvoiceKind: 'SALES' | 'PURCHASE' = route?.params?.invoiceKind || 'SALES';
  const templateData: Record<string, any> | undefined = route?.params?.templateData;

  const [loading, setLoading] = useState(initialMode === 'edit');
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [tplPickerOpen, setTplPickerOpen] = useState(false);
  const [tplLoading, setTplLoading] = useState(false);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [appliedTplName, setAppliedTplName] = useState<string>('');
  const [hsnPickerIndex, setHsnPickerIndex] = useState<number | null>(null);
  const [portPickerField, setPortPickerField] = useState<string | null>(null);
  const [datePickerState, setDatePickerState] = useState<{ field: string; title: string } | null>(null);
  const [showIndiaExtras, setShowIndiaExtras] = useState(false);
  const [showCustomsExtras, setShowCustomsExtras] = useState(false);
  const [previousStatus, setPreviousStatus] = useState<DocumentStatus | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'primary' | 'danger' | 'warning' | 'success';
    icon?: keyof typeof Ionicons.glyphMap;
    action: () => Promise<void> | void;
  } | null>(null);
  // Existing documents open in Read-Only Template Viewer first; user taps "Edit" to open the form.
  const [isEditing, setIsEditing] = useState(initialMode === 'create');
  // When editing/creating, default to filling directly inside the visual Template Sheet!
  const [editorStyle, setEditorStyle] = useState<'template' | 'form'>('template');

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
    ...(templateData || {}),
  });
  const [items, setItems] = useState<InvoiceLineItem[]>(
    Array.isArray(templateData?.items) && templateData.items.length > 0
      ? templateData.items
      : [{ sn: 1, description: '', hsnCode: '996713', qty: 1, unit: 'Pcs', price: 0, gstRate: 18 }]
  );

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

  const loadDocument = async (showSpinner = false) => {
    if (initialMode !== 'edit' || !docId) return;
    if (showSpinner) setLoading(true);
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
      if (showSpinner) Alert.alert('Error', err?.message || 'Unable to load document');
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialMode === 'edit' && docId) {
      loadDocument(true);
    }
  }, [initialMode, docId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDocument(false);
    setRefreshing(false);
  };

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
        // Redirect immediately to the newly created document's Template Preview screen
        navigation.replace('DocumentDetail', { id: res.document.id, mode: 'edit' });
      } else {
        const res = await updateDocument(docId, {
          documentNumber: documentNumber.trim() || undefined,
          title: title.trim() || undefined,
          data: mergedData,
        });
        if (Array.isArray(res?.document?.statusHistory)) {
          setHistory(res.document.statusHistory);
        } else {
          const freshHistory = await getDocumentHistory(docId).catch(() => null);
          if (freshHistory) setHistory(freshHistory);
        }
        await refreshPendingCount();
        // Return immediately to the Document Preview screen showing the saved changes
        setIsEditing(false);
      }
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save document.');
    } finally {
      setSaving(false);
    }
  };

  const requestStatusChange = (nextStatus: DocumentStatus) => {
    const label = nextStatus.replace(/_/g, ' ');
    const isCancel = nextStatus === 'CANCELLED';
    setConfirmState({
      title: `Mark as ${label}?`,
      message: `Change ${documentNumber || 'this document'} from ${status.replace(/_/g, ' ')} to ${label}? You can undo right after.`,
      confirmLabel: `Mark ${label}`,
      tone: isCancel ? 'danger' : nextStatus === 'COMPLETED' ? 'success' : 'warning',
      icon: isCancel ? 'close-circle-outline' : 'swap-horizontal-outline',
      action: () => executeStatusChange(nextStatus),
    });
  };

  const executeStatusChange = async (nextStatus: DocumentStatus) => {
    const prev = status;
    setConfirmState(null);
    if (!docId) {
      setPreviousStatus(prev);
      setStatus(nextStatus);
      return;
    }
    try {
      const res = await updateDocumentStatus(docId, nextStatus, `Updated from CargoMS Mobile`);
      setPreviousStatus(prev);
      setStatus(nextStatus);
      await refreshPendingCount();
      if (res.queuedOffline) {
        Alert.alert('Queued Offline', `Status set to ${nextStatus.replace(/_/g, ' ')}.`);
      }
    } catch (err: any) {
      Alert.alert('Status Error', err?.message || 'Unable to change status.');
    }
  };

  const handleUndoStatus = () => {
    // Allow undoing either the session's previousStatus or the prior entry in status history
    const fallbackPrev =
      previousStatus ||
      (history.length >= 2 ? history[1]?.status : null) ||
      (status !== 'DRAFT' ? 'DRAFT' : null);
    if (!fallbackPrev || fallbackPrev === status) return;
    setConfirmState({
      title: 'Undo Status Change?',
      message: `Revert ${documentNumber || 'this document'} back to ${fallbackPrev.replace(/_/g, ' ')}?`,
      confirmLabel: `Revert to ${fallbackPrev.replace(/_/g, ' ')}`,
      tone: 'warning',
      icon: 'arrow-undo-outline',
      action: async () => {
        setConfirmState(null);
        if (!docId) {
          setStatus(fallbackPrev);
          setPreviousStatus(null);
          return;
        }
        try {
          await updateDocumentStatus(docId, fallbackPrev, `Reverted status from CargoMS Mobile`);
          setStatus(fallbackPrev);
          setPreviousStatus(null);
          await refreshPendingCount();
        } catch (err: any) {
          Alert.alert('Undo Failed', err?.message || 'Could not revert status on server.');
        }
      },
    });
  };

  const handleDuplicate = () => {
    if (!docId) return;
    setConfirmState({
      title: 'Duplicate Document?',
      message: `Create a new draft copy of ${documentNumber || 'this document'}?`,
      confirmLabel: 'Duplicate',
      tone: 'primary',
      icon: 'copy-outline',
      action: async () => {
        setConfirmState(null);
        try {
          const copy = await duplicateDocument(docId);
          navigation.replace('DocumentDetail', { id: copy.id, mode: 'edit' });
        } catch (err: any) {
          Alert.alert('Duplicate Failed', err?.message || 'Could not duplicate document.');
        }
      },
    });
  };

  const handleDelete = () => {
    if (!docId) return;
    setConfirmState({
      title: 'Delete Document?',
      message: `Are you sure you want to permanently delete ${documentNumber || 'this document'}?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      icon: 'trash-outline',
      action: async () => {
        setConfirmState(null);
        try {
          await deleteDocument(docId);
          await refreshPendingCount();
          navigation.goBack();
        } catch (err: any) {
          Alert.alert('Delete Failed', err?.message || 'Unable to delete document.');
        }
      },
    });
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

  const openTemplatePicker = async () => {
    setTplPickerOpen(true);
    setTplLoading(true);
    try {
      const res = await getAllTemplates();
      setTemplates(res.templates || []);
    } catch {
      setTemplates([]);
    } finally {
      setTplLoading(false);
    }
  };

  const applyTemplate = (tpl: TemplateRecord) => {
    const d = tpl.data || {};
    const comp = d.companyDetails || {};
    const buyer = d.buyer || {};
    const cons = d.consignee || {};
    setFormData((prev) => ({
      ...prev,
      companyName: comp.companyName || d.companyName || prev.companyName || '',
      companyAddress: comp.companyAddress || d.companyAddress || prev.companyAddress || '',
      companyGstin: comp.companyGstin || d.companyGstin || prev.companyGstin || '',
      bankName: comp.bankName || d.bankName || prev.bankName || '',
      accountNumber: comp.accountNumber || d.accountNumber || prev.accountNumber || '',
      ifscCode: comp.ifscCode || d.ifscCode || prev.ifscCode || '',
      branchName: comp.branchName || d.branchName || prev.branchName || '',
      buyerName: buyer.buyerName || d.buyerName || prev.buyerName || '',
      buyerAddress: buyer.buyerAddress || d.buyerAddress || prev.buyerAddress || '',
      buyerGstin: buyer.buyerGstin || d.buyerGstin || prev.buyerGstin || '',
      consigneeName: cons.consigneeName || d.consigneeName || prev.consigneeName || '',
    }));
    if (Array.isArray(d.items) && d.items.length > 0) {
      setItems(
        d.items.map((it: any, idx: number) => ({
          sn: idx + 1,
          description: it.description || '',
          hsnCode: it.hsnCode || '996713',
          qty: Number(it.qty) || 1,
          unit: it.unit || 'Pcs',
          price: Number(it.price) || 0,
          gstRate: Number(it.gstRate ?? 18),
        }))
      );
    }
    setAppliedTplName(tpl.name);
    setTplPickerOpen(false);
  };

  const handleWhatsAppShare = () => {
    const party = isPurchase
      ? formData.vendorName || 'Supplier'
      : formData.buyerName || formData.consigneeName || '';
    const refNo = formData.airwayBillNo || formData.awbNumber || formData.billOfLadingNo || '';
    const lines = [
      `*CargoHub — ${DOCUMENT_TYPES[documentType]?.name || documentType}*`,
      `Doc #: ${documentNumber || title || 'DRAFT'}`,
      `Status: ${status.replace(/_/g, ' ')}`,
      party ? `Party: ${party}` : '',
      refNo ? `AWB / B/L: ${refNo}` : '',
      isTaxInvoice ? `Total: ${formatCurrency(totals.grandTotal)}` : '',
      formData.lutNumber ? `LUT: ${formData.lutNumber}` : '',
      formData.shippingBillNo ? `SB: ${formData.shippingBillNo}` : '',
      formData.containerNo ? `Container: ${formData.containerNo}` : '',
    ].filter(Boolean);
    const url = `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
    Linking.openURL(url).catch(() =>
      Alert.alert('WhatsApp Unavailable', 'Unable to open WhatsApp on this device.')
    );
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
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          bounces
          alwaysBounceVertical
          overScrollMode="always"
          refreshControl={
            !isEditing && docId ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
                colors={[colors.primary, colors.accent]}
                progressBackgroundColor={colors.card}
              />
            ) : undefined
          }
        >
          <ResponsiveContainer>
          {!isEditing ? (
            /* ─── READ-ONLY ACTUAL TEMPLATE VIEWER ─── */
            <FadeInView>
              <View style={styles.modeBar}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="eye-outline" size={16} color={colors.primaryText} />
                  <Text style={[styles.modeBarText, { color: colors.text }]}>
                    Document Preview
                  </Text>
                </View>
                <StatusPill status={status} />
              </View>

              <View style={styles.viewerActions}>
                <Button
                  title="Edit"
                  icon="create-outline"
                  compact
                  onPress={() => setIsEditing(true)}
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
                <Button
                  title="PDF"
                  icon="share-outline"
                  variant="secondary"
                  compact
                  loading={pdfBusy}
                  onPress={handleSharePdf}
                  style={{ flex: 1 }}
                />
                <TouchableOpacity
                  onPress={handleWhatsAppShare}
                  activeOpacity={0.78}
                  style={{
                    width: 40,
                    borderRadius: 4,
                    backgroundColor: '#16a34a',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  accessibilityLabel="Share on WhatsApp"
                >
                  <Ionicons name="logo-whatsapp" size={18} color="#ffffff" />
                </TouchableOpacity>
              </View>

              <DocumentSheetViewer
                documentType={documentType}
                category={category}
                documentNumber={documentNumber}
                title={title}
                status={status}
                data={formData}
                items={items}
                totals={totals}
              />

              {/* Status Workflow + Undo */}
              {(nextStatuses.length > 0 || previousStatus || status !== 'DRAFT') ? (
                <Card style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 0 }]}>
                      Update Status
                    </Text>
                    {(previousStatus || status !== 'DRAFT') ? (
                      <TouchableOpacity
                        onPress={handleUndoStatus}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 4,
                          borderWidth: 1,
                          borderColor: colors.warning + '66',
                          backgroundColor: colors.warningSoft,
                        }}
                      >
                        <Ionicons name="arrow-undo-outline" size={13} color={colors.warning} />
                        <Text style={{ color: colors.warning, fontSize: 11, fontFamily: FONTS.bold }}>
                          Undo{previousStatus ? ` (${previousStatus.replace(/_/g, ' ')})` : ''}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <View style={styles.statusChips}>
                    {nextStatuses.map((s) => (
                      <TouchableOpacity
                        key={s}
                        onPress={() => requestStatusChange(s)}
                        style={[
                          styles.statusChip,
                          {
                            backgroundColor: s === 'CANCELLED' ? colors.dangerSoft : colors.primarySoft,
                            borderColor: s === 'CANCELLED' ? colors.danger : colors.primary,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: s === 'CANCELLED' ? colors.danger : colors.primaryText,
                            fontSize: 11.5,
                            fontFamily: FONTS.bold,
                          }}
                        >
                          Mark {s.replace(/_/g, ' ')}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </Card>
              ) : null}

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

              {history.length > 0 ? (
                <Card>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>Status History</Text>
                  {history.map((h) => (
                    <View key={h.id} style={[styles.histRow, { borderBottomColor: colors.border }]}>
                      <StatusPill status={h.status} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 12, fontFamily: FONTS.semibold, lineHeight: 17 }}>
                          {h.note || 'Status updated'}
                        </Text>
                        <Text style={{ color: colors.textMuted, fontSize: 10.5, fontFamily: FONTS.regular, marginTop: 2 }}>
                          {h.changedBy || 'Operator'} •{' '}
                          {h.changedAt
                            ? new Date(h.changedAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : formatShortDate(h.changedAt)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </Card>
              ) : null}
            </FadeInView>
          ) : (
            /* ─── SEPARATE EDIT / INPUT FORM SECTION ─── */
            <FadeInView>
              <View style={[styles.editBanner, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
                <TouchableOpacity
                  onPress={() => setIsEditing(false)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <Ionicons name="arrow-back" size={16} color={colors.primaryText} />
                  <Text style={{ color: colors.primaryText, fontSize: 12.5, fontFamily: FONTS.bold }}>
                    {initialMode === 'create' ? 'Preview Sheet' : 'Back to Viewer'}
                  </Text>
                </TouchableOpacity>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {isTaxInvoice ? (
                    <TouchableOpacity
                      onPress={openTemplatePicker}
                      activeOpacity={0.78}
                      style={[
                        styles.useTplBtn,
                        { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                    >
                      <Ionicons name="bookmarks-outline" size={12} color={colors.primaryFg} />
                      <Text style={[styles.useTplBtnText, { color: colors.primaryFg }]}>
                        {appliedTplName ? 'Change Template' : 'Use Template'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <Badge label={initialMode === 'create' ? 'New' : 'Editing'} tone="primary" />
                  )}
                </View>
              </View>

              {appliedTplName ? (
                <View
                  style={[
                    styles.appliedTplBar,
                    { backgroundColor: colors.successSoft, borderColor: colors.success + '55' },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                  <Text style={[styles.appliedTplText, { color: colors.success }]} numberOfLines={1}>
                    Template applied: {appliedTplName}
                  </Text>
                  <TouchableOpacity onPress={openTemplatePicker}>
                    <Text style={[styles.appliedTplChange, { color: colors.primaryText }]}>Change</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {/* Switch between direct Template Sheet Form and classic Stacked Input Form */}
              <View style={[styles.styleSwitch, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <TouchableOpacity
                  onPress={() => setEditorStyle('template')}
                  style={[styles.styleSwitchBtn, editorStyle === 'template' && { backgroundColor: colors.primary }]}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={13}
                    color={editorStyle === 'template' ? colors.primaryFg : colors.textMuted}
                  />
                  <Text
                    style={{
                      fontFamily: FONTS.bold,
                      fontSize: 11.5,
                      color: editorStyle === 'template' ? colors.primaryFg : colors.textMuted,
                    }}
                  >
                    Template Form
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setEditorStyle('form')}
                  style={[styles.styleSwitchBtn, editorStyle === 'form' && { backgroundColor: colors.primary }]}
                >
                  <Ionicons
                    name="list-outline"
                    size={13}
                    color={editorStyle === 'form' ? colors.primaryFg : colors.textMuted}
                  />
                  <Text
                    style={{
                      fontFamily: FONTS.bold,
                      fontSize: 11.5,
                      color: editorStyle === 'form' ? colors.primaryFg : colors.textMuted,
                    }}
                  >
                    Standard Form
                  </Text>
                </TouchableOpacity>
              </View>

              {editorStyle === 'template' ? (
                <DocumentSheetViewer
                  documentType={documentType}
                  category={category}
                  documentNumber={documentNumber}
                  title={title}
                  status={status}
                  data={formData}
                  items={items}
                  totals={totals}
                  editable
                  onChangeNumber={setDocumentNumber}
                  onChangeTitle={setTitle}
                  onChangeField={setField}
                  onUpdateItem={updateItem}
                  onAddItem={addItem}
                  onRemoveItem={removeItem}
                />
              ) : (
                <>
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
              </Card>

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
                        <Text style={{ color: active ? colors.primaryFg : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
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
                        containerStyle={{ flex: 1.35 }}
                        rightElement={
                          <TouchableOpacity
                            onPress={() => setHsnPickerIndex(idx)}
                            style={{ padding: 4 }}
                            accessibilityLabel="Search HSN or SAC code"
                          >
                            <Ionicons name="search-outline" size={15} color={colors.primaryText} />
                          </TouchableOpacity>
                        }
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
                            <Text style={{ color: active ? colors.primaryFg : colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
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

              {/* Optional Indian Export / GST Compliance Fields (hidden unless expanded) */}
              <Card style={{ marginBottom: 12 }}>
                <TouchableOpacity
                  onPress={() => setShowIndiaExtras((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Ionicons name="globe-outline" size={16} color={colors.primaryText} />
                    <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 0, fontSize: 13.5 }]}>
                      Export / GST Extras (Optional)
                    </Text>
                  </View>
                  <Ionicons
                    name={showIndiaExtras ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>

                {showIndiaExtras ? (
                  <View style={{ marginTop: 12, gap: 6 }}>
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Currency</Text>
                    <View style={styles.gstRow}>
                      {SUPPORTED_CURRENCIES.map((cur) => {
                        const active = (formData.currency || 'INR') === cur.code;
                        return (
                          <TouchableOpacity
                            key={cur.code}
                            onPress={() => {
                              setField('currency', cur.code);
                              if (!formData.exchangeRate || formData.currency === 'INR') {
                                setField('exchangeRate', String(cur.defaultRate));
                              }
                            }}
                            style={[
                              styles.gstChip,
                              {
                                backgroundColor: active ? colors.primary : colors.bgSecondary,
                                borderColor: active ? colors.primary : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontFamily: FONTS.bold, color: active ? colors.primaryFg : colors.textSecondary }}>
                              {cur.code}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {formData.currency && formData.currency !== 'INR' ? (
                      <Input
                        label={`Exchange Rate (₹ per ${formData.currency})`}
                        keyboardType="numeric"
                        placeholder="84.00"
                        value={String(formData.exchangeRate || '')}
                        onChangeText={(v) => setField('exchangeRate', v)}
                      />
                    ) : null}

                    {!isPurchase ? (
                      <View style={styles.row2}>
                        <Input
                          label="LUT Number (0% Export)"
                          placeholder="AD270326..."
                          autoCapitalize="characters"
                          value={formData.lutNumber || ''}
                          onChangeText={(v) => setField('lutNumber', v)}
                          containerStyle={{ flex: 1.3 }}
                        />
                        <Input
                          label="Valid Till"
                          placeholder="31/03/2027"
                          value={formData.lutValidTill || ''}
                          onChangeText={(v) => setField('lutValidTill', v)}
                          containerStyle={{ flex: 0.9 }}
                          rightElement={
                            <TouchableOpacity
                              onPress={() =>
                                setDatePickerState({ field: 'lutValidTill', title: 'LUT Valid Till' })
                              }
                              style={{ padding: 4 }}
                              accessibilityLabel="Open calendar"
                            >
                              <Ionicons name="calendar-outline" size={15} color={colors.primaryText} />
                            </TouchableOpacity>
                          }
                        />
                      </View>
                    ) : null}

                    <View style={styles.row2}>
                      <View style={{ flex: 1.15, minWidth: 0, marginBottom: 12 }}>
                        <Text style={[styles.subLabel, { color: colors.textSecondary, marginBottom: 5, fontFamily: FONTS.semibold, fontSize: 11.5 }]}>
                          Reverse Charge (RCM)
                        </Text>
                        <TouchableOpacity
                          onPress={() => setField('rcmApplied', !formData.rcmApplied)}
                          style={[
                            styles.taxToggle,
                            {
                              height: 41,
                              justifyContent: 'center',
                              flex: 0,
                              borderRadius: 3,
                              backgroundColor: formData.rcmApplied ? colors.warningSoft : colors.bgSecondary,
                              borderColor: formData.rcmApplied ? colors.warning : colors.borderStrong,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 11.5, fontFamily: FONTS.bold, color: formData.rcmApplied ? colors.warning : colors.textSecondary }}>
                            {formData.rcmApplied ? 'RCM: Applies (ON)' : 'Not Applicable'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <Input
                        label="TDS % (Optional)"
                        keyboardType="numeric"
                        placeholder="0 / 1 / 2"
                        value={String(formData.tdsRate || '')}
                        onChangeText={(v) => setField('tdsRate', v)}
                        containerStyle={{ flex: 0.85 }}
                      />
                    </View>
                  </View>
                ) : null}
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
                  rightElement={
                    <TouchableOpacity
                      onPress={() => setPortPickerField(isSea ? 'portOfLoading' : 'originAirport')}
                      style={{ padding: 4 }}
                      accessibilityLabel="Pick Indian port or airport"
                    >
                      <Ionicons name="search-outline" size={15} color={colors.primaryText} />
                    </TouchableOpacity>
                  }
                />
                <Input
                  label={isSea ? 'Port of Discharge' : 'Destination'}
                  placeholder={isSea ? 'AEJEA' : 'DXB'}
                  autoCapitalize="characters"
                  value={isSea ? formData.portOfDischarge || '' : formData.destinationAirport || ''}
                  onChangeText={(v) => setField(isSea ? 'portOfDischarge' : 'destinationAirport', v)}
                  containerStyle={{ flex: 1 }}
                  rightElement={
                    <TouchableOpacity
                      onPress={() => setPortPickerField(isSea ? 'portOfDischarge' : 'destinationAirport')}
                      style={{ padding: 4 }}
                      accessibilityLabel="Pick Indian port or airport"
                    >
                      <Ionicons name="search-outline" size={15} color={colors.primaryText} />
                    </TouchableOpacity>
                  }
                />
              </View>

              {/* Optional ICEGATE / Customs & Container Tracking */}
              <TouchableOpacity
                onPress={() => setShowCustomsExtras((v) => !v)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 9,
                  paddingHorizontal: 10,
                  borderRadius: 4,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.bgSecondary,
                  marginBottom: showCustomsExtras ? 10 : 6,
                }}
              >
                <Text style={{ fontSize: 12, fontFamily: FONTS.bold, color: colors.textSecondary }}>
                  Customs & Container Details (Optional)
                </Text>
                <Ionicons
                  name={showCustomsExtras ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={colors.textMuted}
                />
              </TouchableOpacity>

              {showCustomsExtras ? (
                <View style={{ marginBottom: 8 }}>
                  <View style={styles.row2}>
                    <Input
                      label="Shipping Bill (SB) #"
                      placeholder="SB1234567"
                      autoCapitalize="characters"
                      value={formData.shippingBillNo || ''}
                      onChangeText={(v) => setField('shippingBillNo', v)}
                      containerStyle={{ flex: 1 }}
                    />
                    <Input
                      label="Bill of Entry (BE) #"
                      placeholder="BE1234567"
                      autoCapitalize="characters"
                      value={formData.billOfEntryNo || ''}
                      onChangeText={(v) => setField('billOfEntryNo', v)}
                      containerStyle={{ flex: 1 }}
                    />
                  </View>
                  <View style={styles.row2}>
                    <Input
                      label="LEO Date"
                      placeholder="DD/MM/YYYY"
                      value={formData.leoDate || ''}
                      onChangeText={(v) => setField('leoDate', v)}
                      containerStyle={{ flex: 1 }}
                      rightElement={
                        <TouchableOpacity
                          onPress={() =>
                            setDatePickerState({ field: 'leoDate', title: 'LEO Date' })
                          }
                          style={{ padding: 4 }}
                          accessibilityLabel="Open calendar"
                        >
                          <Ionicons name="calendar-outline" size={15} color={colors.primaryText} />
                        </TouchableOpacity>
                      }
                    />
                    <Input
                      label="CHA Job Sheet #"
                      placeholder="JOB/2026/001"
                      value={formData.chaJobNo || ''}
                      onChangeText={(v) => setField('chaJobNo', v)}
                      containerStyle={{ flex: 1 }}
                    />
                  </View>
                  <Input
                    label="IGM / EGM Number"
                    placeholder="Optional manifest reference"
                    value={formData.igmEgmNo || ''}
                    onChangeText={(v) => setField('igmEgmNo', v)}
                  />
                  {isSea ? (
                    <>
                      <View style={styles.row2}>
                        <Input
                          label="Container #"
                          placeholder="MSCU1234567"
                          autoCapitalize="characters"
                          value={formData.containerNo || ''}
                          onChangeText={(v) => setField('containerNo', v)}
                          containerStyle={{ flex: 1.2 }}
                        />
                        <Input
                          label="Seal #"
                          placeholder="SL998811"
                          autoCapitalize="characters"
                          value={formData.sealNo || ''}
                          onChangeText={(v) => setField('sealNo', v)}
                          containerStyle={{ flex: 1 }}
                        />
                      </View>
                      <View style={styles.row2}>
                        <Input
                          label="Free Days"
                          keyboardType="numeric"
                          placeholder="7 / 14"
                          value={String(formData.freeDays || '')}
                          onChangeText={(v) => setField('freeDays', v)}
                          containerStyle={{ flex: 0.7 }}
                        />
                        <View style={{ flex: 1.5 }}>
                          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Size</Text>
                          <View style={styles.gstRow}>
                            {CONTAINER_SIZES.slice(0, 4).map((sz) => {
                              const active = formData.containerSize === sz;
                              return (
                                <TouchableOpacity
                                  key={sz}
                                  onPress={() => setField('containerSize', sz)}
                                  style={[
                                    styles.gstChip,
                                    {
                                      backgroundColor: active ? colors.primary : colors.bgSecondary,
                                      borderColor: active ? colors.primary : colors.border,
                                    },
                                  ]}
                                >
                                  <Text style={{ fontSize: 10.5, fontFamily: FONTS.bold, color: active ? colors.primaryFg : colors.textSecondary }}>
                                    {sz}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                    </>
                  ) : null}
                </View>
              ) : null}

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
                </>
              )}

          {/* Save & Action Buttons */}
          <Button
            title={saving ? 'Saving...' : initialMode === 'create' ? 'Save Document' : 'Save Changes'}
            icon="save-outline"
            loading={saving}
            onPress={() =>
              setConfirmState({
                title: initialMode === 'create' ? 'Save New Document?' : 'Save Changes?',
                message: `Save ${documentNumber || 'this document'} to your account?`,
                confirmLabel: 'Save',
                tone: 'success',
                icon: 'save-outline',
                action: async () => {
                  setConfirmState(null);
                  await handleSave();
                },
              })
            }
            style={{ marginBottom: 10 }}
          />
          <Button
            title="Cancel"
            variant="secondary"
            compact
            onPress={() => setIsEditing(false)}
            style={{ marginBottom: 14 }}
          />
            </FadeInView>
          )}
          </ResponsiveContainer>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={tplPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTplPickerOpen(false)}
      >
        <View style={styles.tplBackdrop}>
          <View
            style={[
              styles.tplModal,
              { backgroundColor: colors.card, borderColor: colors.borderStrong },
            ]}
          >
            <View style={[styles.tplHeader, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tplTitle, { color: colors.text }]}>Select Billing Template</Text>
                <Text style={[styles.tplSub, { color: colors.textMuted }]}>
                  Auto-fills issuer, buyer, bank & line items
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setTplPickerOpen(false)}
                style={[styles.tplClose, { borderColor: colors.border }]}
              >
                <Ionicons name="close" size={17} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.tplScroll} contentContainerStyle={{ padding: 14, gap: 8 }}>
              {tplLoading ? (
                <Text style={{ color: colors.textMuted, fontFamily: FONTS.medium, fontSize: 12.5, textAlign: 'center', paddingVertical: 20 }}>
                  Loading saved templates...
                </Text>
              ) : templates.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: 22, gap: 8 }}>
                  <Ionicons name="bookmarks-outline" size={28} color={colors.textMuted} />
                  <Text style={{ color: colors.text, fontFamily: FONTS.bold, fontSize: 13 }}>
                    No Saved Templates Yet
                  </Text>
                  <Text style={{ color: colors.textMuted, fontFamily: FONTS.regular, fontSize: 12, textAlign: 'center' }}>
                    Create reusable invoice templates under Billing → Templates & Parties.
                  </Text>
                  <Button
                    title="Manage Templates"
                    variant="secondary"
                    compact
                    onPress={() => {
                      setTplPickerOpen(false);
                      navigation.navigate('TemplatesParties');
                    }}
                    style={{ marginTop: 6, borderRadius: 3 }}
                  />
                </View>
              ) : (
                templates.map((tpl) => {
                  const d = tpl.data || {};
                  const compName = d.companyDetails?.companyName || d.companyName || '—';
                  const buyerName = d.buyer?.buyerName || d.buyerName || '—';
                  const itemCount = Array.isArray(d.items) ? d.items.length : 0;
                  const isActive = appliedTplName === tpl.name;
                  return (
                    <TouchableOpacity
                      key={tpl.id}
                      activeOpacity={0.78}
                      onPress={() => applyTemplate(tpl)}
                      style={[
                        styles.tplRow,
                        {
                          backgroundColor: isActive ? colors.primarySoft : colors.bgSecondary,
                          borderColor: isActive ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.tplRowTitle, { color: colors.text }]}>{tpl.name}</Text>
                        <Text style={[styles.tplRowMeta, { color: colors.textMuted }]} numberOfLines={1}>
                          Issuer: {compName} · Buyer: {buyerName}
                        </Text>
                        <Text style={[styles.tplRowMeta, { color: colors.primaryText, marginTop: 2 }]}>
                          {itemCount} line item(s)
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.tplApplyBadge,
                          { backgroundColor: isActive ? colors.success : colors.primary },
                        ]}
                      >
                        <Text style={{ color: '#fff', fontFamily: FONTS.bold, fontSize: 10.5 }}>
                          {isActive ? 'Applied' : 'Apply'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <HsnPickerModal
        visible={hsnPickerIndex !== null}
        onClose={() => setHsnPickerIndex(null)}
        onSelect={(item) => {
          if (hsnPickerIndex === null) return;
          const current = items[hsnPickerIndex];
          updateItem(hsnPickerIndex, {
            hsnCode: item.code,
            gstRate: item.gstRate,
            description: current?.description?.trim() ? current.description : item.description,
          });
        }}
      />

      <PortPickerModal
        visible={portPickerField !== null}
        defaultFilter={isSea ? 'SEAPORT' : 'AIRPORT'}
        onClose={() => setPortPickerField(null)}
        onSelect={(item) => {
          if (portPickerField) {
            setField(portPickerField, item.code);
          }
        }}
      />

      <DatePickerModal
        visible={datePickerState !== null}
        title={datePickerState?.title || 'Select Date'}
        value={datePickerState ? formData[datePickerState.field] : ''}
        onClose={() => setDatePickerState(null)}
        onSelect={(formatted) => {
          if (datePickerState) {
            setField(datePickerState.field, formatted);
          }
        }}
      />

      <ConfirmModal
        visible={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        tone={confirmState?.tone}
        icon={confirmState?.icon}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          confirmState?.action();
        }}
      />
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
  modeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modeBarText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  viewerActions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  editBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderRadius: 4,
    marginBottom: 8,
  },
  styleSwitch: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 4,
    padding: 3,
    marginBottom: 12,
    gap: 4,
  },
  styleSwitchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    borderRadius: 3,
  },
  topMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 10 },
  subLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  pdfRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  statusChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4, borderWidth: 1 },
  row2: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  row3: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  taxToggle: { flex: 1, paddingVertical: 8, borderRadius: 3, borderWidth: 1, alignItems: 'center' },
  itemsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  addItemBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lineItemBox: { borderWidth: 1, borderRadius: 4, padding: 10, marginBottom: 8 },
  lineItemTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  gstRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  gstChip: { flex: 1, minWidth: 44, paddingVertical: 6, borderRadius: 3, borderWidth: 1, alignItems: 'center' },
  totalsBox: { borderTopWidth: 1, paddingTop: 10, marginTop: 4, gap: 6 },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1 },
  useTplBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 3,
    borderWidth: 1,
  },
  useTplBtnText: { fontFamily: FONTS.bold, fontSize: 11 },
  appliedTplBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderRadius: 3,
    marginBottom: 8,
  },
  appliedTplText: { fontFamily: FONTS.semibold, fontSize: 11.5, flex: 1 },
  appliedTplChange: { fontFamily: FONTS.bold, fontSize: 11.5 },
  tplBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 12, 20, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  tplModal: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '78%',
    borderRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tplHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  tplTitle: { fontFamily: FONTS.extrabold, fontSize: 14.5 },
  tplSub: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 1 },
  tplClose: {
    width: 30,
    height: 30,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tplScroll: { flexShrink: 1 },
  tplRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 3,
    borderWidth: 1,
  },
  tplRowTitle: { fontFamily: FONTS.bold, fontSize: 13 },
  tplRowMeta: { fontFamily: FONTS.regular, fontSize: 11 },
  tplApplyBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 3,
  },
});
