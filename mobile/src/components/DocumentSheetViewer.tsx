import React, { useMemo } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DocumentCategory, DocumentStatus, InvoiceLineItem } from '../types';
import { DOCUMENT_TYPES, GST_RATES, formatCurrency } from '../constants/cargo';
import { usePrivacyStore } from '../store/privacyStore';
import { useThemeStore } from '../store/themeStore';
import { maskBankAccount, maskGstin } from '../utils/masking';
import { RADII, ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/typography';

interface DocumentSheetViewerProps {
  documentType: string;
  category: DocumentCategory;
  documentNumber?: string;
  title?: string;
  status: DocumentStatus;
  data: Record<string, any>;
  items: InvoiceLineItem[];
  totals: {
    subTotal: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalGst: number;
    grandTotal: number;
  };
  editable?: boolean;
  onChangeNumber?: (v: string) => void;
  onChangeTitle?: (v: string) => void;
  onChangeField?: (key: string, v: any) => void;
  onUpdateItem?: (index: number, patch: Partial<InvoiceLineItem>) => void;
  onAddItem?: () => void;
  onRemoveItem?: (index: number) => void;
}

/**
 * Crisp printable paper-style document/template sheet.
 * - editable={false}: Read-only actual template viewer.
 * - editable={true}:  WYSIWYG inline editable template form directly inside the sheet.
 */
export function DocumentSheetViewer({
  documentType,
  category,
  documentNumber,
  title,
  status,
  data,
  items,
  totals,
  editable = false,
  onChangeNumber,
  onChangeTitle,
  onChangeField,
  onUpdateItem,
  onAddItem,
  onRemoveItem,
}: DocumentSheetViewerProps) {
  const meta = DOCUMENT_TYPES[documentType];
  const { maskEnabled } = usePrivacyStore();
  const { colors, mode } = useThemeStore();
  const isDark = mode === 'dark';
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const placeholderColor = colors.textMuted;
  const altRowBg = isDark ? colors.cardElevated : '#f8fafc';
  const isTaxInvoice = documentType === 'TAX_INVOICE';
  const isPurchase = isTaxInvoice && data.invoiceKind === 'PURCHASE';
  const isSea = category === 'SEA_FREIGHT';
  const isAir = category === 'AIR_FREIGHT' || category === 'EDI';

  const setField = (k: string, v: any) => onChangeField?.(k, v);

  if (isTaxInvoice) {
    return (
      <View style={styles.paper}>
        {/* Top Title Strip */}
        <View style={styles.invoiceHeader}>
          <View style={styles.invHeaderLeft}>
            {editable ? (
              <>
                <TextInput
                  style={[styles.companyName, styles.editInput, styles.fullInput]}
                  placeholder="COMPANY NAME"
                  placeholderTextColor={placeholderColor}
                  value={data.companyName || ''}
                  onChangeText={(v) => setField('companyName', v)}
                />
                <TextInput
                  style={[styles.smallText, styles.editInput, styles.fullInput]}
                  placeholder="Company Address"
                  placeholderTextColor={placeholderColor}
                  multiline
                  value={data.companyAddress || ''}
                  onChangeText={(v) => setField('companyAddress', v)}
                />
                <TextInput
                  style={[styles.smallBold, styles.editInput, styles.fullInput]}
                  placeholder="Company GSTIN"
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="characters"
                  value={data.companyGstin || ''}
                  onChangeText={(v) => setField('companyGstin', v)}
                />
              </>
            ) : (
              <>
                <Text style={styles.companyName}>
                  {data.companyName || 'CARGOMS LOGISTICS'}
                </Text>
                {data.companyAddress ? (
                  <Text style={styles.smallText}>{data.companyAddress}</Text>
                ) : null}
                {data.companyGstin ? (
                  <Text style={styles.smallBold}>
                    GSTIN: {maskEnabled ? maskGstin(data.companyGstin) : data.companyGstin}
                  </Text>
                ) : null}
              </>
            )}
          </View>

          <View style={styles.invHeaderRight}>
            <View style={[styles.docTag, { alignSelf: 'flex-end' }]}>
              <Text style={styles.docTagText}>
                {isPurchase ? 'PURCHASE BILL' : data.docTitle || 'TAX INVOICE'}
              </Text>
            </View>
            {editable ? (
              <>
                <TextInput
                  style={[styles.invNoText, styles.editInput, styles.fullInput, { textAlign: 'right' }]}
                  placeholder="INV/001/26-27"
                  placeholderTextColor={placeholderColor}
                  value={documentNumber || ''}
                  onChangeText={onChangeNumber}
                />
                <TextInput
                  style={[styles.smallText, styles.editInput, styles.fullInput, { textAlign: 'right' }]}
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor={placeholderColor}
                  value={data.invoiceDate || data.billDate || ''}
                  onChangeText={(v) => setField(isPurchase ? 'billDate' : 'invoiceDate', v)}
                />
              </>
            ) : (
              <>
                <Text style={[styles.invNoText, { textAlign: 'right' }]}>
                  {documentNumber || data.invoiceNumber || data.billNumber || 'DRAFT'}
                </Text>
                <Text style={[styles.smallText, { textAlign: 'right' }]}>
                  Date: {data.invoiceDate || data.billDate || '—'}
                </Text>
              </>
            )}
          </View>
        </View>

        {/* Meta Grid */}
        <View style={styles.gridRow}>
          <View style={[styles.gridCell, styles.borderRight]}>
            <Text style={styles.cellLabel}>
              {isPurchase ? 'VENDOR / SUPPLIER' : 'BUYER (BILL TO)'}
            </Text>
            {editable ? (
              <>
                <TextInput
                  style={[styles.cellTitle, styles.editInput]}
                  placeholder={isPurchase ? 'Vendor Name' : 'Buyer Name'}
                  placeholderTextColor={placeholderColor}
                  value={isPurchase ? data.vendorName || '' : data.buyerName || ''}
                  onChangeText={(v) => setField(isPurchase ? 'vendorName' : 'buyerName', v)}
                />
                <TextInput
                  style={[styles.smallText, styles.editInput]}
                  placeholder="Billing Address"
                  placeholderTextColor={placeholderColor}
                  multiline
                  value={isPurchase ? data.vendorAddress || '' : data.buyerAddress || ''}
                  onChangeText={(v) => setField(isPurchase ? 'vendorAddress' : 'buyerAddress', v)}
                />
                <TextInput
                  style={[styles.smallBold, styles.editInput]}
                  placeholder="GSTIN"
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="characters"
                  value={isPurchase ? data.vendorGstin || '' : data.buyerGstin || ''}
                  onChangeText={(v) => setField(isPurchase ? 'vendorGstin' : 'buyerGstin', v)}
                />
              </>
            ) : (
              <>
                <Text style={styles.cellTitle}>
                  {isPurchase ? data.vendorName || '—' : data.buyerName || '—'}
                </Text>
                <Text style={styles.smallText}>
                  {isPurchase
                    ? data.vendorAddress || 'No address provided'
                    : data.buyerAddress || 'No address provided'}
                </Text>
                {(isPurchase ? data.vendorGstin : data.buyerGstin) ? (
                  <Text style={styles.smallBold}>
                    GSTIN:{' '}
                    {maskEnabled
                      ? maskGstin(isPurchase ? data.vendorGstin : data.buyerGstin)
                      : isPurchase
                      ? data.vendorGstin
                      : data.buyerGstin}
                  </Text>
                ) : null}
              </>
            )}
          </View>

          <View style={styles.gridCell}>
            <Text style={styles.cellLabel}>SHIPMENT / TAX INFO</Text>
            {editable ? (
              <>
                <TextInput
                  style={[styles.kvLine, styles.editInput]}
                  placeholder="AWB / Ref No."
                  placeholderTextColor={placeholderColor}
                  value={data.airwayBillNo || ''}
                  onChangeText={(v) => setField('airwayBillNo', v)}
                />
                <TextInput
                  style={[styles.kvLine, styles.editInput]}
                  placeholder="Place of Supply"
                  placeholderTextColor={placeholderColor}
                  value={data.placeOfSupply || ''}
                  onChangeText={(v) => setField('placeOfSupply', v)}
                />
                <View style={styles.inlineToggleRow}>
                  {(['INTRA_STATE', 'INTER_STATE'] as const).map((tt) => {
                    const active = (data.taxType || 'INTRA_STATE') === tt;
                    return (
                      <TouchableOpacity
                        key={tt}
                        onPress={() => setField('taxType', tt)}
                        style={[
                          styles.inlineChip,
                          active && { backgroundColor: colors.primary, borderColor: colors.primary },
                        ]}
                      >
                        <Text
                          style={[
                            styles.inlineChipText,
                            active && { color: colors.primaryFg },
                          ]}
                        >
                          {tt === 'INTRA_STATE' ? 'CGST+SGST' : 'IGST'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : (
              <>
                <Text style={styles.kvLine}>
                  <Text style={styles.kvKey}>AWB/Ref: </Text>
                  {data.airwayBillNo || '—'}
                </Text>
                <Text style={styles.kvLine}>
                  <Text style={styles.kvKey}>Place: </Text>
                  {data.placeOfSupply || data.buyerState || '—'}
                </Text>
                <Text style={styles.kvLine}>
                  <Text style={styles.kvKey}>Regime: </Text>
                  {(data.taxType || 'INTRA_STATE') === 'INTRA_STATE' ? 'CGST + SGST' : 'IGST'}
                </Text>
                <Text style={styles.kvLine}>
                  <Text style={styles.kvKey}>Status: </Text>
                  {status.replace(/_/g, ' ')}
                </Text>
              </>
            )}
          </View>
        </View>

        {/* Line Items Table */}
        {editable ? (
          <View style={styles.tableHeader}>
            <Text style={styles.th}>Line Items ({items.length})</Text>
          </View>
        ) : (
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: 20 }]}>#</Text>
            <Text style={[styles.th, { flex: 1, minWidth: 0 }]}>Description / HSN</Text>
            <Text style={[styles.th, { width: 38, textAlign: 'right' }]}>Qty</Text>
            <Text style={[styles.th, { width: 58, textAlign: 'right' }]}>Rate</Text>
            <Text style={[styles.th, { width: 66, textAlign: 'right' }]}>Amt</Text>
          </View>
        )}

        {items.map((it, idx) => {
          const lineAmt = (Number(it.qty) || 0) * (Number(it.price) || 0);
          if (editable) {
            return (
              <View
                key={idx}
                style={[
                  styles.editItemCard,
                  idx % 2 === 1 && { backgroundColor: altRowBg },
                ]}
              >
                {/* Row 1: index + full-width description + delete */}
                <View style={styles.editItemTopRow}>
                  <View style={styles.editItemIndex}>
                    <Text style={styles.editItemIndexText}>{idx + 1}</Text>
                  </View>
                  <TextInput
                    style={[styles.tdBold, styles.editInput, { flex: 1, minWidth: 0, marginTop: 0 }]}
                    placeholder="Item description..."
                    placeholderTextColor={placeholderColor}
                    value={it.description}
                    onChangeText={(v) => onUpdateItem?.(idx, { description: v })}
                  />
                  {items.length > 1 ? (
                    <TouchableOpacity
                      onPress={() => onRemoveItem?.(idx)}
                      style={styles.deleteItemBtn}
                    >
                      <Ionicons name="trash-outline" size={14} color={colors.danger} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Row 2: HSN | QTY | RATE | AMT (no overlap) */}
                <View style={styles.editItemMetaRow}>
                  <View style={{ flex: 1.15, minWidth: 0 }}>
                    <Text style={styles.miniLabel}>HSN / SAC</Text>
                    <TextInput
                      style={[styles.td, styles.editInput, styles.fullInput]}
                      placeholder="996713"
                      placeholderTextColor={placeholderColor}
                      value={it.hsnCode || ''}
                      onChangeText={(v) => onUpdateItem?.(idx, { hsnCode: v })}
                    />
                  </View>
                  <View style={{ flex: 0.7, minWidth: 0 }}>
                    <Text style={styles.miniLabel}>QTY</Text>
                    <TextInput
                      style={[styles.td, styles.editInput, styles.fullInput, { textAlign: 'right' }]}
                      keyboardType="numeric"
                      value={String(it.qty)}
                      onChangeText={(v) => onUpdateItem?.(idx, { qty: Number(v) || 0 })}
                    />
                  </View>
                  <View style={{ flex: 1.1, minWidth: 0 }}>
                    <Text style={styles.miniLabel}>RATE</Text>
                    <TextInput
                      style={[styles.td, styles.editInput, styles.fullInput, { textAlign: 'right' }]}
                      keyboardType="numeric"
                      value={String(it.price)}
                      onChangeText={(v) => onUpdateItem?.(idx, { price: Number(v) || 0 })}
                    />
                  </View>
                  <View style={styles.editAmtBox}>
                    <Text style={styles.miniLabel}>AMT</Text>
                    <Text style={styles.editAmtText} numberOfLines={1}>
                      {lineAmt.toFixed(2)}
                    </Text>
                  </View>
                </View>

                {/* Row 3: GST rate pills across full width */}
                <View style={styles.editGstRow}>
                  <Text style={styles.editGstLabel}>GST</Text>
                  <View style={styles.editGstPills}>
                    {GST_RATES.map((r) => {
                      const act = Number(it.gstRate) === r;
                      return (
                        <TouchableOpacity
                          key={r}
                          onPress={() => onUpdateItem?.(idx, { gstRate: r })}
                          style={[
                            styles.gstMini,
                            act && { backgroundColor: colors.primary, borderColor: colors.primary },
                          ]}
                        >
                          <Text style={[styles.gstMiniText, act && { color: colors.primaryFg }]}>
                            {r}%
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            );
          }

          return (
            <View
              key={idx}
              style={[
                styles.tableRow,
                idx % 2 === 1 && { backgroundColor: altRowBg },
              ]}
            >
              <Text style={[styles.td, { width: 20 }]}>{idx + 1}</Text>
              <View style={{ flex: 1, minWidth: 0, paddingRight: 4 }}>
                <Text style={styles.tdBold}>{it.description || 'Cargo Service Item'}</Text>
                <Text style={styles.tdSub}>
                  HSN: {it.hsnCode || '—'} · GST {Number(it.gstRate) || 0}%
                </Text>
              </View>
              <Text style={[styles.td, { width: 38, textAlign: 'right', flexShrink: 0 }]}>
                {it.qty}
              </Text>
              <Text style={[styles.td, { width: 58, textAlign: 'right', flexShrink: 0 }]}>
                {Number(it.price || 0).toFixed(2)}
              </Text>
              <View style={{ width: 66, alignItems: 'flex-end', flexShrink: 0 }}>
                <Text style={styles.tdBold} numberOfLines={1}>{lineAmt.toFixed(2)}</Text>
              </View>
            </View>
          );
        })}

        {editable && onAddItem ? (
          <TouchableOpacity onPress={onAddItem} style={styles.addRowBtn}>
            <Ionicons name="add-circle-outline" size={15} color={colors.primaryText} />
            <Text style={styles.addRowText}>Add Line Item</Text>
          </TouchableOpacity>
        ) : null}

        {/* Totals Block */}
        <View style={styles.totalsWrap}>
          <View style={styles.totalsTable}>
            <View style={styles.totLine}>
              <Text style={styles.totKey}>Taxable Subtotal</Text>
              <Text style={styles.totVal}>{formatCurrency(totals.subTotal)}</Text>
            </View>
            {totals.cgstAmount > 0 ? (
              <>
                <View style={styles.totLine}>
                  <Text style={styles.totKey}>CGST</Text>
                  <Text style={styles.totVal}>{formatCurrency(totals.cgstAmount)}</Text>
                </View>
                <View style={styles.totLine}>
                  <Text style={styles.totKey}>SGST</Text>
                  <Text style={styles.totVal}>{formatCurrency(totals.sgstAmount)}</Text>
                </View>
              </>
            ) : (
              <View style={styles.totLine}>
                <Text style={styles.totKey}>IGST</Text>
                <Text style={styles.totVal}>{formatCurrency(totals.igstAmount)}</Text>
              </View>
            )}
            <View style={[styles.totLine, styles.grandLine]}>
              <Text style={styles.grandKey}>GRAND TOTAL</Text>
              <Text style={styles.grandVal}>{formatCurrency(totals.grandTotal)}</Text>
            </View>
          </View>
        </View>

        {/* Bank / Footer */}
        {(editable || data.bankName || data.accountNumber) ? (
          <View style={styles.bankBox}>
            <Text style={styles.cellLabel}>BANK DETAILS</Text>
            {editable ? (
              <View style={{ gap: 4 }}>
                <TextInput
                  style={[styles.smallText, styles.editInput]}
                  placeholder="Bank Name"
                  placeholderTextColor={placeholderColor}
                  value={data.bankName || ''}
                  onChangeText={(v) => setField('bankName', v)}
                />
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TextInput
                    style={[styles.smallText, styles.editInput, { flex: 1, minWidth: 0 }]}
                    placeholder="Account Number"
                    placeholderTextColor={placeholderColor}
                    value={data.accountNumber || ''}
                    onChangeText={(v) => setField('accountNumber', v)}
                  />
                  <TextInput
                    style={[styles.smallText, styles.editInput, { flex: 1, minWidth: 0 }]}
                    placeholder="IFSC Code"
                    placeholderTextColor={placeholderColor}
                    autoCapitalize="characters"
                    value={data.ifscCode || ''}
                    onChangeText={(v) => setField('ifscCode', v)}
                  />
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.smallText}>
                  {data.bankName || ''} {data.branchName ? `· ${data.branchName}` : ''}
                </Text>
                <Text style={styles.smallText}>
                  A/c: {maskEnabled ? maskBankAccount(data.accountNumber) : data.accountNumber || '—'} · IFSC: {data.ifscCode || '—'}
                </Text>
              </>
            )}
          </View>
        ) : null}

        {/* Optional Indian Export / GST Compliance Summary (only shown when filled) */}
        {(data.lutNumber || (data.currency && data.currency !== 'INR') || data.rcmApplied || Number(data.tdsRate || 0) > 0) ? (
          <View style={styles.bankBox}>
            <Text style={styles.cellLabel}>EXPORT & GST COMPLIANCE</Text>
            {data.lutNumber ? (
              <Text style={styles.smallText}>
                LUT No.: {data.lutNumber}
                {data.lutValidTill ? ` (Valid till ${data.lutValidTill})` : ''} · Zero-rated export
              </Text>
            ) : null}
            {data.currency && data.currency !== 'INR' ? (
              <Text style={styles.smallText}>
                Currency: {data.currency} · Ex-Rate: ₹{Number(data.exchangeRate || 1).toFixed(2)}/{data.currency}
              </Text>
            ) : null}
            {data.rcmApplied ? (
              <Text style={styles.smallBold}>Tax payable under Reverse Charge Mechanism (RCM)</Text>
            ) : null}
            {Number(data.tdsRate || 0) > 0 ? (
              <Text style={styles.smallText}>
                TDS Applicable: {data.tdsRate}% (Est. Net Receivable:{' '}
                {formatCurrency(Math.max(0, totals.grandTotal * (1 - Number(data.tdsRate) / 100)))})
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.sheetFooter}>
          <Text style={styles.footerTiny}>
            {editable ? 'Fill directly inside the invoice sheet' : 'Computer-generated CargoMS document preview'}
          </Text>
          <Text style={styles.footerTiny}>Authorized Signatory</Text>
        </View>
      </View>
    );
  }

  // AIR WAYBILL / SEA BILL OF LADING / EDI / COMMERCIAL SHEET
  const originKey = isSea ? 'portOfLoading' : 'originAirport';
  const destKey = isSea ? 'portOfDischarge' : 'destinationAirport';
  const vesselKey = isSea ? 'vesselName' : 'flightNumber';
  const origin = data[originKey] || (isSea ? 'POL' : 'ORG');
  const dest = data[destKey] || (isSea ? 'POD' : 'DST');

  return (
    <View style={styles.paper}>
      <View style={[styles.invoiceHeader, { flexWrap: 'wrap' }]}>
        <View style={{ flex: 1, minWidth: 150 }}>
          <View style={styles.docTag}>
            <Text style={styles.docTagText}>{meta?.name || documentType}</Text>
          </View>
          {editable ? (
            <>
              <TextInput
                style={[styles.invNoText, styles.editInput, styles.fullInput]}
                placeholder={isAir ? '176-12345678' : 'DOC-2026-001'}
                placeholderTextColor={placeholderColor}
                value={documentNumber || ''}
                onChangeText={onChangeNumber}
              />
              <TextInput
                style={[styles.smallText, styles.editInput, styles.fullInput]}
                placeholder="Reference title (optional)"
                placeholderTextColor={placeholderColor}
                value={title || ''}
                onChangeText={onChangeTitle}
              />
            </>
          ) : (
            <>
              <Text style={styles.invNoText}>
                {documentNumber || title || 'DRAFT DOCUMENT'}
              </Text>
              {title ? <Text style={styles.smallText}>{title}</Text> : null}
            </>
          )}
        </View>

        <View style={[styles.routePill, { flexShrink: 0 }]}>
          <Ionicons
            name={isSea ? 'boat' : isAir ? 'airplane' : 'cube'}
            size={14}
            color={colors.primaryText}
          />
          {editable ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <TextInput
                style={[styles.routeText, styles.editInput, { width: 44, textAlign: 'center', paddingVertical: 1, marginTop: 0 }]}
                placeholder={isSea ? 'POL' : 'BOM'}
                placeholderTextColor={placeholderColor}
                autoCapitalize="characters"
                value={data[originKey] || ''}
                onChangeText={(v) => setField(originKey, v)}
              />
              <Text style={styles.routeText}>→</Text>
              <TextInput
                style={[styles.routeText, styles.editInput, { width: 44, textAlign: 'center', paddingVertical: 1, marginTop: 0 }]}
                placeholder={isSea ? 'POD' : 'DXB'}
                placeholderTextColor={placeholderColor}
                autoCapitalize="characters"
                value={data[destKey] || ''}
                onChangeText={(v) => setField(destKey, v)}
              />
            </View>
          ) : (
            <Text style={styles.routeText}>
              {origin} → {dest}
            </Text>
          )}
        </View>
      </View>

      {/* Shipper & Consignee */}
      <View style={styles.gridRow}>
        <View style={[styles.gridCell, styles.borderRight]}>
          <Text style={styles.cellLabel}>SHIPPER</Text>
          {editable ? (
            <TextInput
              style={[styles.cellTitle, styles.editInput, { minHeight: 46 }]}
              placeholder="Shipper name & address..."
              placeholderTextColor={placeholderColor}
              multiline
              value={data.shipperName || ''}
              onChangeText={(v) => setField('shipperName', v)}
            />
          ) : (
            <Text style={styles.cellTitle}>{data.shipperName || 'Not specified'}</Text>
          )}
        </View>
        <View style={styles.gridCell}>
          <Text style={styles.cellLabel}>CONSIGNEE</Text>
          {editable ? (
            <TextInput
              style={[styles.cellTitle, styles.editInput, { minHeight: 46 }]}
              placeholder="Consignee name & address..."
              placeholderTextColor={placeholderColor}
              multiline
              value={data.consigneeName || ''}
              onChangeText={(v) => setField('consigneeName', v)}
            />
          ) : (
            <Text style={styles.cellTitle}>{data.consigneeName || 'Not specified'}</Text>
          )}
        </View>
      </View>

      {/* Routing & Transport Metrics */}
      <View style={styles.metricsStrip}>
        <View style={[styles.metricBox, styles.borderRight]}>
          <Text style={styles.cellLabel}>{isSea ? 'VESSEL' : 'FLIGHT'}</Text>
          {editable ? (
            <TextInput
              style={[styles.metricVal, styles.editInput]}
              placeholder={isSea ? 'MSC' : 'EK 501'}
              placeholderTextColor={placeholderColor}
              value={data[vesselKey] || ''}
              onChangeText={(v) => setField(vesselKey, v)}
            />
          ) : (
            <Text style={styles.metricVal}>{data[vesselKey] || '—'}</Text>
          )}
        </View>
        <View style={[styles.metricBox, styles.borderRight]}>
          <Text style={styles.cellLabel}>PIECES</Text>
          {editable ? (
            <TextInput
              style={[styles.metricVal, styles.editInput]}
              placeholder="0"
              placeholderTextColor={placeholderColor}
              keyboardType="numeric"
              value={String(data.pieces || '')}
              onChangeText={(v) => setField('pieces', v)}
            />
          ) : (
            <Text style={styles.metricVal}>{data.pieces || '—'}</Text>
          )}
        </View>
        <View style={[styles.metricBox, styles.borderRight]}>
          <Text style={styles.cellLabel}>GROSS WT</Text>
          {editable ? (
            <TextInput
              style={[styles.metricVal, styles.editInput]}
              placeholder="KG"
              placeholderTextColor={placeholderColor}
              keyboardType="numeric"
              value={String(data.grossWeight || '')}
              onChangeText={(v) => setField('grossWeight', v)}
            />
          ) : (
            <Text style={styles.metricVal}>
              {data.grossWeight ? `${data.grossWeight} KG` : '—'}
            </Text>
          )}
        </View>
        <View style={styles.metricBox}>
          <Text style={styles.cellLabel}>SHC</Text>
          {editable ? (
            <TextInput
              style={[styles.metricVal, styles.editInput]}
              placeholder="GEN"
              placeholderTextColor={placeholderColor}
              autoCapitalize="characters"
              value={data.handlingInfo || ''}
              onChangeText={(v) => setField('handlingInfo', v)}
            />
          ) : (
            <Text style={styles.metricVal}>{data.handlingInfo || 'GEN'}</Text>
          )}
        </View>
      </View>

      {/* Nature of Goods */}
      <View style={styles.goodsBox}>
        <Text style={styles.cellLabel}>NATURE & QUANTITY OF GOODS</Text>
        {editable ? (
          <TextInput
            style={[styles.goodsText, styles.editInput, { minHeight: 62 }]}
            placeholder="Describe cargo contents, UN numbers, dimensions..."
            placeholderTextColor={placeholderColor}
            multiline
            value={data.goodsDescription || ''}
            onChangeText={(v) => setField('goodsDescription', v)}
          />
        ) : (
          <Text style={styles.goodsText}>
            {data.goodsDescription || 'No cargo description added yet.'}
          </Text>
        )}
      </View>

      {/* Optional Indian Customs & Container Details (only shown when filled) */}
      {(data.shippingBillNo || data.billOfEntryNo || data.leoDate || data.chaJobNo || data.igmEgmNo || data.containerNo || data.sealNo) ? (
        <View style={styles.bankBox}>
          <Text style={styles.cellLabel}>CUSTOMS & CONTAINER DETAILS</Text>
          <Text style={styles.smallText}>
            {[
              data.shippingBillNo ? `SB: ${data.shippingBillNo}` : '',
              data.billOfEntryNo ? `BE: ${data.billOfEntryNo}` : '',
              data.leoDate ? `LEO: ${data.leoDate}` : '',
              data.chaJobNo ? `CHA Job: ${data.chaJobNo}` : '',
              data.igmEgmNo ? `IGM/EGM: ${data.igmEgmNo}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {(data.containerNo || data.sealNo) ? (
            <Text style={styles.smallText}>
              {[
                data.containerNo ? `Container: ${data.containerNo}` : '',
                data.containerSize ? `(${data.containerSize})` : '',
                data.sealNo ? `Seal: ${data.sealNo}` : '',
                data.freeDays ? `Free Days: ${data.freeDays}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.sheetFooter}>
        <Text style={styles.footerTiny}>Status: {status.replace(/_/g, ' ')}</Text>
        <Text style={styles.footerTiny}>
          {editable ? 'Template Form Mode' : 'CargoMS Template Viewer'}
        </Text>
      </View>
    </View>
  );
}

function makeStyles(colors: ThemeColors, isDark: boolean) {
  const accent = isDark ? colors.primaryText : '#0f4c75';
  const surface = isDark ? colors.card : '#ffffff';
  const subSurface = isDark ? colors.cardElevated : '#f8fafc';
  const inputBg = isDark ? colors.inputBg : '#f1f6fa';
  const headerStrip = isDark ? colors.primarySoft : '#e6f0f7';
  const lineBorder = isDark ? colors.border : '#cbd5e1';
  const rowBorder = isDark ? colors.border : '#e2e8f0';

  return StyleSheet.create({
  paper: {
    backgroundColor: surface,
    borderWidth: 1,
    borderColor: lineBorder,
    borderRadius: RADII.sm,
    overflow: 'hidden',
    marginBottom: 12,
  },
  editInput: {
    backgroundColor: inputBg,
    borderWidth: 1,
    borderColor: lineBorder,
    borderRadius: 3,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginTop: 2,
    color: colors.text,
  },
  fullInput: {
    width: '100%',
    minWidth: 0,
  },
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: accent,
    gap: 10,
  },
  invHeaderLeft: {
    flex: 1,
    minWidth: 0,
  },
  invHeaderRight: {
    width: 132,
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  companyName: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: colors.text,
    letterSpacing: -0.2,
  },
  docTag: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 2,
    marginBottom: 4,
    alignSelf: 'flex-start',
  },
  docTagText: {
    fontFamily: FONTS.bold,
    color: colors.primaryFg,
    fontSize: 9.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  invNoText: {
    fontFamily: FONTS.extrabold,
    fontSize: 13.5,
    color: colors.text,
    marginTop: 2,
  },
  smallText: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 14,
  },
  smallBold: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: colors.text,
    marginTop: 3,
  },
  gridRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: lineBorder,
  },
  gridCell: {
    flex: 1,
    minWidth: 0,
    padding: 10,
  },
  borderRight: {
    borderRightWidth: 1,
    borderRightColor: lineBorder,
  },
  cellLabel: {
    fontFamily: FONTS.bold,
    fontSize: 8.5,
    color: colors.textMuted,
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  cellTitle: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: colors.text,
  },
  kvLine: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: colors.text,
    marginTop: 2,
  },
  kvKey: {
    fontFamily: FONTS.bold,
    color: colors.textMuted,
  },
  inlineToggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 5,
  },
  inlineChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: lineBorder,
    backgroundColor: subSurface,
    borderRadius: 3,
    paddingVertical: 4,
    alignItems: 'center',
  },
  inlineChipText: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: colors.textSecondary,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: headerStrip,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: lineBorder,
  },
  th: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: accent,
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: rowBorder,
    alignItems: 'center',
    gap: 3,
  },
  td: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  tdBold: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: colors.text,
  },
  tdSub: {
    fontFamily: FONTS.regular,
    fontSize: 9.5,
    color: colors.textMuted,
  },
  editItemCard: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: rowBorder,
    gap: 8,
  },
  editItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editItemIndex: {
    width: 22,
    height: 22,
    borderRadius: 4,
    backgroundColor: headerStrip,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  editItemIndexText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: accent,
  },
  deleteItemBtn: {
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  editItemMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  miniLabel: {
    fontFamily: FONTS.bold,
    fontSize: 8.5,
    color: colors.textMuted,
    letterSpacing: 0.4,
    marginBottom: 1,
  },
  editAmtBox: {
    minWidth: 66,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingBottom: 5,
    flexShrink: 0,
  },
  editAmtText: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  editGstRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editGstLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    color: colors.textMuted,
    letterSpacing: 0.4,
    width: 24,
  },
  editGstPills: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  gstMini: {
    flex: 1,
    minWidth: 38,
    borderWidth: 1,
    borderColor: lineBorder,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 4,
    backgroundColor: surface,
    alignItems: 'center',
  },
  gstMiniText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: colors.textSecondary,
  },
  addRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: lineBorder,
    backgroundColor: subSurface,
  },
  addRowText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: accent,
  },
  totalsWrap: {
    alignItems: 'flex-end',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: rowBorder,
  },
  totalsTable: {
    width: '68%',
    minWidth: 185,
    gap: 4,
  },
  totLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totKey: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  totVal: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  grandLine: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1.5,
    borderTopColor: accent,
  },
  grandKey: {
    fontFamily: FONTS.extrabold,
    fontSize: 12,
    color: accent,
  },
  grandVal: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: accent,
    fontVariant: ['tabular-nums'],
  },
  bankBox: {
    padding: 10,
    backgroundColor: subSurface,
    borderBottomWidth: 1,
    borderBottomColor: rowBorder,
  },
  routePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: headerStrip,
    borderWidth: 1,
    borderColor: isDark ? colors.borderStrong : '#bdd6e8',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 3,
  },
  routeText: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: accent,
  },
  metricsStrip: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: lineBorder,
    backgroundColor: subSurface,
  },
  metricBox: {
    flex: 1,
    minWidth: 0,
    padding: 7,
  },
  metricVal: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: colors.text,
    width: '100%',
  },
  goodsBox: {
    padding: 12,
    minHeight: 72,
    borderBottomWidth: 1,
    borderBottomColor: rowBorder,
  },
  goodsText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
    marginTop: 3,
  },
  sheetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: subSurface,
  },
  footerTiny: {
    fontFamily: FONTS.medium,
    fontSize: 9.5,
    color: colors.textMuted,
  },
});
}
