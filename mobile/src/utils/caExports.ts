import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { DocumentRecord } from '../types';

function escapeXml(value: any): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toTallyDate(dateStr?: string): string {
  if (!dateStr) {
    const now = new Date();
    return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }
  const parts = String(dateStr).split('/');
  if (parts.length === 3 && parts[2].length === 4) {
    return `${parts[2]}${parts[1].padStart(2, '0')}${parts[0].padStart(2, '0')}`;
  }
  const parsed = new Date(dateStr);
  if (!isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}${String(parsed.getMonth() + 1).padStart(2, '0')}${String(
      parsed.getDate()
    ).padStart(2, '0')}`;
  }
  return toTallyDate();
}

/**
 * Generates a read-only GSTR-1 compatible JSON object (B2B, Exports, HSN summary)
 * directly from existing CargoHub TAX_INVOICE records.
 */
export function buildGstr1Json(
  salesDocs: DocumentRecord[],
  gstin = '',
  fp = ''
): string {
  const b2bMap: Record<string, any[]> = {};
  const exp: any[] = [];
  const hsnMap: Record<string, any> = {};

  for (const doc of salesDocs) {
    const d = doc.data || {};
    const invNo = doc.documentNumber || d.invoiceNumber || doc.id;
    const invDate = d.invoiceDate || new Date(doc.createdAt).toLocaleDateString('en-GB');
    const grandTotal = Number(d.grandTotal || d.totalAmount || 0);
    const buyerGstin = String(d.buyerGstin || '').trim().toUpperCase();
    const isExport = d.currency && d.currency !== 'INR';
    const items = Array.isArray(d.items) ? d.items : [];

    const itms = items.map((it: any, idx: number) => {
      const qty = Number(it.qty) || 1;
      const rate = Number(it.price) || 0;
      const txval = Number((qty * rate).toFixed(2));
      const gstRate = Number(it.gstRate ?? 18);
      const isIgst = d.taxType === 'INTER_STATE' || isExport;
      const taxAmt = Number(((txval * gstRate) / 100).toFixed(2));

      const hsnKey = `${it.hsnCode || '996713'}_${gstRate}`;
      if (!hsnMap[hsnKey]) {
        hsnMap[hsnKey] = {
          hsn_sc: it.hsnCode || '996713',
          desc: it.description || 'Cargo Service',
          uqc: (it.unit || 'PCS').toUpperCase(),
          qty: 0,
          val: 0,
          txval: 0,
          iamt: 0,
          camt: 0,
          samt: 0,
          rt: gstRate,
        };
      }
      hsnMap[hsnKey].qty += qty;
      hsnMap[hsnKey].txval = Number((hsnMap[hsnKey].txval + txval).toFixed(2));
      hsnMap[hsnKey].val = Number((hsnMap[hsnKey].val + txval + taxAmt).toFixed(2));
      if (isIgst) {
        hsnMap[hsnKey].iamt = Number((hsnMap[hsnKey].iamt + taxAmt).toFixed(2));
      } else {
        hsnMap[hsnKey].camt = Number((hsnMap[hsnKey].camt + taxAmt / 2).toFixed(2));
        hsnMap[hsnKey].samt = Number((hsnMap[hsnKey].samt + taxAmt / 2).toFixed(2));
      }

      return {
        num: idx + 1,
        itm_det: {
          txval,
          rt: gstRate,
          ...(isIgst
            ? { iamt: taxAmt }
            : { camt: Number((taxAmt / 2).toFixed(2)), samt: Number((taxAmt / 2).toFixed(2)) }),
        },
      };
    });

    if (isExport) {
      exp.push({
        inv_num: invNo,
        idt: invDate,
        val: grandTotal,
        sbpcode: d.portOfLoading || '',
        sbnum: d.shippingBillNo || '',
        lut_no: d.lutNumber || '',
        currency: d.currency,
        ex_rate: Number(d.exchangeRate || 1),
        itms,
      });
    } else if (buyerGstin.length >= 15) {
      if (!b2bMap[buyerGstin]) b2bMap[buyerGstin] = [];
      b2bMap[buyerGstin].push({
        inum: invNo,
        idt: invDate,
        val: grandTotal,
        pos: buyerGstin.slice(0, 2),
        rchrg: d.rcmApplied ? 'Y' : 'N',
        itms,
      });
    }
  }

  const now = new Date();
  const payload = {
    gstin: gstin || salesDocs[0]?.data?.companyGstin || '',
    fp: fp || `${String(now.getMonth() + 1).padStart(2, '0')}${now.getFullYear()}`,
    generatedBy: 'CargoHub',
    generatedAt: now.toISOString(),
    b2b: Object.entries(b2bMap).map(([ctin, inv]) => ({ ctin, inv })),
    exp,
    hsn: { data: Object.values(hsnMap) },
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a read-only Tally Prime XML voucher file for Sales Invoices & Purchase Bills.
 */
export function buildTallyXml(
  salesDocs: DocumentRecord[],
  purchaseDocs: DocumentRecord[]
): string {
  const buildVoucher = (doc: DocumentRecord, isPurchase: boolean) => {
    const d = doc.data || {};
    const vchType = isPurchase ? 'Purchase' : 'Sales';
    const invNo = doc.documentNumber || d.invoiceNumber || doc.id;
    const party = isPurchase
      ? d.vendorName || d.sellerName || d.buyerName || 'Supplier'
      : d.buyerName || 'Customer';
    const grandTotal = Number(d.grandTotal || d.totalAmount || 0);
    const tallyDate = toTallyDate(d.invoiceDate || doc.createdAt);
    const narration = [
      `${vchType} via CargoHub`,
      d.awbNumber ? `AWB: ${d.awbNumber}` : '',
      d.lutNumber ? `LUT: ${d.lutNumber}` : '',
      d.rcmApplied ? 'RCM Applicable' : '',
      d.tdsRate ? `TDS: ${d.tdsRate}%` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    return `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="${vchType}" ACTION="Create">
            <DATE>${tallyDate}</DATE>
            <VOUCHERTYPENAME>${vchType}</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${escapeXml(invNo)}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${escapeXml(party)}</PARTYLEDGERNAME>
            <NARRATION>${escapeXml(narration)}</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${escapeXml(party)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${isPurchase ? 'No' : 'Yes'}</ISDEEMEDPOSITIVE>
              <AMOUNT>${isPurchase ? grandTotal.toFixed(2) : (-grandTotal).toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${isPurchase ? 'Purchase Account' : 'Sales Account'}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${isPurchase ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
              <AMOUNT>${isPurchase ? (-grandTotal).toFixed(2) : grandTotal.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>`;
  };

  const vouchers = [
    ...salesDocs.map((d) => buildVoucher(d, false)),
    ...purchaseDocs.map((d) => buildVoucher(d, true)),
  ].join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
${vouchers}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export async function shareExportFile(
  content: string,
  filename: string,
  mimeType: string
): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  if (!FileSystem.cacheDirectory) {
    throw new Error('Local storage unavailable for export.');
  }
  const fileUri = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(fileUri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  await Sharing.shareAsync(fileUri, { mimeType, dialogTitle: `Export ${filename}` });
}
