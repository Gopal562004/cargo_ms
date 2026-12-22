import { DocumentCategory, DocumentStatus, LedgerRecord, PortalPreset } from '../types';

export const PORTAL_PRESETS: PortalPreset[] = [
  {
    id: 'cloud',
    label: 'Cloud Portal (Production)',
    url: 'https://cargohub-api.onrender.com/api',
    description: 'Syncs live with CargoMS Web Portal & Neon PostgreSQL',
  },
  {
    id: 'local_lan',
    label: 'Local Server / Office Wi-Fi',
    url: 'http://192.168.1.100:5000/api',
    description: 'Connect to local Express backend on your LAN',
  },
  {
    id: 'desktop_sync',
    label: 'Desktop Embedded Server',
    url: 'http://192.168.1.100:3456/api',
    description: 'Direct sync with CargoMS Desktop Electron instance',
  },
];

export const DEFAULT_API_URL = PORTAL_PRESETS[0].url;

export const DOCUMENT_TYPES: Record<
  string,
  { name: string; shortName: string; description: string; category: DocumentCategory; icon: string }
> = {
  // Air Freight
  MAWB: { name: 'Master Air Waybill', shortName: 'MAWB', description: 'Master or direct air waybill', category: 'AIR_FREIGHT', icon: 'airplane' },
  HAWB: { name: 'House Air Waybill', shortName: 'HAWB', description: 'House air waybill', category: 'AIR_FREIGHT', icon: 'document-text' },
  MANIFEST: { name: 'Cargo Manifest', shortName: 'Manifest', description: 'Air cargo manifest', category: 'AIR_FREIGHT', icon: 'list' },
  DGD: { name: 'Dangerous Goods Decl.', shortName: 'DGD', description: 'IATA dangerous goods declaration', category: 'AIR_FREIGHT', icon: 'warning' },
  LABEL: { name: 'Cargo Label', shortName: 'Label', description: "IATA's barcoded cargo label", category: 'AIR_FREIGHT', icon: 'pricetag' },
  CARGO_POUCH_LABEL: { name: 'Cargo Pouch Label', shortName: 'Pouch', description: 'Cargo pouch label', category: 'AIR_FREIGHT', icon: 'pricetag' },
  CSD: { name: 'Consignment Security Decl.', shortName: 'CSD', description: 'Security declaration', category: 'AIR_FREIGHT', icon: 'shield-checkmark' },

  // eAWB / Cargo-IMP
  FWB: { name: 'FWB - Air Waybill (eAWB)', shortName: 'FWB', description: 'Master electronic air waybill', category: 'EDI', icon: 'flash' },
  FHL: { name: 'FHL - House Air Waybill', shortName: 'FHL', description: 'Electronic house AWB details', category: 'EDI', icon: 'flash' },
  XFWB: { name: 'XFWB - Master AWB (XML)', shortName: 'XFWB', description: 'Electronic AWB XML message', category: 'EDI', icon: 'code-slash' },
  XFZB: { name: 'XFZB - House AWB (XML)', shortName: 'XFZB', description: 'Electronic house AWB XML', category: 'EDI', icon: 'code-slash' },
  FFR: { name: 'FFR - Booking Request', shortName: 'FFR', description: 'AWB space allocation request', category: 'EDI', icon: 'calendar' },
  HAWB_FHL: { name: 'House AWB + FHL Hybrid', shortName: 'HAWB+FHL', description: 'Hybrid paper + electronic FHL', category: 'EDI', icon: 'layers' },

  // Sea Freight
  BILL_OF_LADING: { name: 'Bill of Lading', shortName: 'B/L', description: 'Ocean / House B/L & Sea Waybill', category: 'SEA_FREIGHT', icon: 'boat' },
  BOL_MANIFEST: { name: 'B/L Manifest', shortName: 'B/L Man.', description: 'Bill of Lading manifest', category: 'SEA_FREIGHT', icon: 'list' },
  IMO_DGD: { name: 'IMO Dangerous Goods', shortName: 'IMO DGD', description: 'Sea freight dangerous goods', category: 'SEA_FREIGHT', icon: 'warning' },
  SOLAS_VGM: { name: 'SOLAS VGM', shortName: 'VGM', description: 'Verified Gross Mass declaration', category: 'SEA_FREIGHT', icon: 'scale' },

  // Commercial & Billing
  TAX_INVOICE: { name: 'Tax Invoice / Billing', shortName: 'Invoice', description: 'GST Tax Invoice & Billing sheet', category: 'OTHER', icon: 'receipt' },
  PROFORMA_INVOICE: { name: 'Proforma Invoice', shortName: 'Proforma', description: 'Proforma, credit & debit notes', category: 'OTHER', icon: 'document' },
  BOOKING: { name: 'Booking Confirmation', shortName: 'Booking', description: 'Booking request & confirmation', category: 'OTHER', icon: 'calendar' },
  WAREHOUSE_RECEIPT: { name: 'Warehouse Receipt', shortName: 'WH Rcpt', description: 'Warehouse receipt', category: 'OTHER', icon: 'cube' },
  DOCK_RECEIPT: { name: 'Dock Receipt', shortName: 'Dock', description: 'Dock receipt', category: 'OTHER', icon: 'cube' },
  CERTIFICATE_OF_ORIGIN: { name: 'Certificate of Origin', shortName: 'COO', description: 'Certificate of origin & Form A', category: 'OTHER', icon: 'ribbon' },
  DELIVERY_ORDER: { name: 'Delivery Order', shortName: 'DO', description: 'Cargo delivery order', category: 'OTHER', icon: 'car' },
  DELIVERY_NOTE: { name: 'Delivery Note', shortName: 'DN', description: 'Delivery & collection note', category: 'OTHER', icon: 'clipboard' },
  FCR: { name: 'FCR', shortName: 'FCR', description: 'Forwarders Certificate of Receipt', category: 'OTHER', icon: 'checkmark-circle' },
  CMR: { name: 'CMR Consignment Note', shortName: 'CMR', description: 'Road freight consignment note', category: 'OTHER', icon: 'car' },
  ARRIVAL_NOTICE: { name: 'Arrival Notice', shortName: 'Arrival', description: 'Sea shipment arrival notice', category: 'OTHER', icon: 'notifications' },
  SECURITY_DECLARATION: { name: 'Security Declaration', shortName: 'Sec Decl', description: 'Cargo security declaration', category: 'OTHER', icon: 'shield' },
  LETTER: { name: 'Business Letter', shortName: 'Letter', description: 'Miscellaneous cargo letters', category: 'OTHER', icon: 'mail' },
};

export const DOCUMENT_CATEGORIES: Record<
  DocumentCategory,
  { id: DocumentCategory; name: string; shortName: string; icon: string }
> = {
  AIR_FREIGHT: { id: 'AIR_FREIGHT', name: 'Air Freight', shortName: 'Air', icon: 'airplane' },
  EDI: { id: 'EDI', name: 'eAWB / EDI', shortName: 'EDI', icon: 'flash' },
  SEA_FREIGHT: { id: 'SEA_FREIGHT', name: 'Sea Freight', shortName: 'Sea', icon: 'boat' },
  OTHER: { id: 'OTHER', name: 'Billing & Commercial', shortName: 'Billing/Other', icon: 'folder' },
};

export const STATUS_TRANSITIONS: Record<DocumentStatus, DocumentStatus[]> = {
  DRAFT: ['VALIDATED', 'ISSUED', 'CANCELLED'],
  VALIDATED: ['ISSUED', 'DRAFT', 'CANCELLED'],
  ISSUED: ['BOOKED', 'COMPLETED', 'CANCELLED'],
  BOOKED: ['DEPARTED', 'CANCELLED'],
  DEPARTED: ['IN_TRANSIT', 'ARRIVED'],
  IN_TRANSIT: ['ARRIVED'],
  ARRIVED: ['DELIVERED'],
  DELIVERED: ['COMPLETED'],
  CANCELLED: [],
  COMPLETED: [],
};

export const SYSTEM_SERVICES = [
  { id: 'AIR_FREIGHT', label: 'Air Freight & AWBs', category: 'Operations' },
  { id: 'EDI_CARGO', label: 'eAWB / EDI Messaging', category: 'Operations' },
  { id: 'SEA_FREIGHT', label: 'Ocean Freight & B/L', category: 'Operations' },
  { id: 'SALES_BILLING', label: 'Sales Invoices & Revenue', category: 'Billing' },
  { id: 'PURCHASE_BILLS', label: 'Purchase Bills & Expenses', category: 'Billing' },
  { id: 'BILLING_TEMPLATES', label: 'Invoice Templates & Presets', category: 'Billing' },
  { id: 'CONTACTS_DIRECTORY', label: 'Customer & Party Directory', category: 'Billing' },
  { id: 'TEMPLATES_MANAGEMENT', label: 'Document Templates', category: 'Management' },
  { id: 'MASTER_ADMIN', label: 'Master Administration', category: 'Admin' },
];

export const SUBSCRIPTION_PLANS = [
  { id: 'FREE_TRIAL', label: 'Free Trial (7 Days)' },
  { id: 'STARTER', label: 'Starter Plan' },
  { id: 'PROFESSIONAL', label: 'Professional Plan' },
  { id: 'ENTERPRISE', label: 'Enterprise Contract' },
  { id: 'CUSTOM', label: 'Custom Period' },
];

export const DURATION_PRESETS = [
  { id: '7_DAYS', label: '7 Days' },
  { id: '1_MONTH', label: '1 Month' },
  { id: '3_MONTHS', label: '3 Months' },
  { id: '6_MONTHS', label: '6 Months' },
  { id: '1_YEAR', label: '1 Year' },
];

export const TALLY_GROUPS = [
  { id: 'SUNDRY_DEBTORS', name: 'Sundry Debtors', category: 'ASSETS', defaultDrCr: 'Dr' as const },
  { id: 'SUNDRY_CREDITORS', name: 'Sundry Creditors', category: 'LIABILITIES', defaultDrCr: 'Cr' as const },
  { id: 'BANK_ACCOUNTS', name: 'Bank Accounts', category: 'ASSETS', defaultDrCr: 'Dr' as const },
  { id: 'CASH_IN_HAND', name: 'Cash-in-Hand', category: 'ASSETS', defaultDrCr: 'Dr' as const },
  { id: 'SALES_ACCOUNTS', name: 'Sales Accounts', category: 'INCOME', defaultDrCr: 'Cr' as const },
  { id: 'PURCHASE_ACCOUNTS', name: 'Purchase Accounts', category: 'EXPENSE', defaultDrCr: 'Dr' as const },
  { id: 'DUTIES_TAXES', name: 'Duties & Taxes', category: 'LIABILITIES', defaultDrCr: 'Cr' as const },
  { id: 'DIRECT_EXPENSES', name: 'Direct Expenses', category: 'EXPENSE', defaultDrCr: 'Dr' as const },
  { id: 'INDIRECT_EXPENSES', name: 'Indirect Expenses', category: 'EXPENSE', defaultDrCr: 'Dr' as const },
];

export const DEFAULT_CORE_LEDGERS: LedgerRecord[] = [
  { id: 'led_cash', name: 'Cash-in-Hand A/c', alias: 'CASH', parentGroup: 'CASH_IN_HAND', openingBalance: 0, openingDrCr: 'Dr', isSystem: true, description: 'Primary Petty Cash Account' },
  { id: 'led_bank_main', name: 'Bank Current A/c', alias: 'BANK_CA', parentGroup: 'BANK_ACCOUNTS', openingBalance: 0, openingDrCr: 'Dr', description: 'Operational Current Account' },
  { id: 'led_sales_gst18', name: 'Sales - Air & Cargo Freight', alias: 'FREIGHT_SALES', parentGroup: 'SALES_ACCOUNTS', openingBalance: 0, openingDrCr: 'Cr', hsnSac: '9965', isSystem: true, description: 'Outward Freight Revenue' },
  { id: 'led_exp_freight', name: 'Airline Freight Expense A/c', alias: 'FREIGHT_EXP', parentGroup: 'DIRECT_EXPENSES', openingBalance: 0, openingDrCr: 'Dr', hsnSac: '9965', isSystem: true, description: 'MAWB Airline Freight Costs' },
  { id: 'led_exp_packaging', name: 'UN 4G Packaging Material A/c', alias: 'PKG_EXP', parentGroup: 'DIRECT_EXPENSES', openingBalance: 0, openingDrCr: 'Dr', hsnSac: '4819', isSystem: true, description: 'Boxes, tape, pallets & labels' },
  { id: 'led_gst_output_cgst', name: 'Output CGST A/c', alias: 'O_CGST', parentGroup: 'DUTIES_TAXES', openingBalance: 0, openingDrCr: 'Cr', taxType: 'CGST', isSystem: true },
  { id: 'led_gst_output_sgst', name: 'Output SGST A/c', alias: 'O_SGST', parentGroup: 'DUTIES_TAXES', openingBalance: 0, openingDrCr: 'Cr', taxType: 'SGST', isSystem: true },
  { id: 'led_gst_output_igst', name: 'Output IGST A/c', alias: 'O_IGST', parentGroup: 'DUTIES_TAXES', openingBalance: 0, openingDrCr: 'Cr', taxType: 'IGST', isSystem: true },
  { id: 'led_gst_input_cgst', name: 'Input CGST A/c', alias: 'I_CGST', parentGroup: 'DUTIES_TAXES', openingBalance: 0, openingDrCr: 'Dr', taxType: 'CGST', isSystem: true },
  { id: 'led_gst_input_sgst', name: 'Input SGST A/c', alias: 'I_SGST', parentGroup: 'DUTIES_TAXES', openingBalance: 0, openingDrCr: 'Dr', taxType: 'SGST', isSystem: true },
  { id: 'led_gst_input_igst', name: 'Input IGST A/c', alias: 'I_IGST', parentGroup: 'DUTIES_TAXES', openingBalance: 0, openingDrCr: 'Dr', taxType: 'IGST', isSystem: true },
];

export const COMMON_AIRPORTS = [
  'BOM', 'DEL', 'MAA', 'BLR', 'HYD', 'CCU', 'DXB', 'AUH', 'SHJ', 'DOH', 'SIN', 'HKG',
  'LHR', 'CDG', 'FRA', 'AMS', 'JFK', 'LAX', 'ORD', 'MIA', 'SYD', 'NRT', 'ICN', 'PVG',
];

export const GST_RATES = [0, 5, 12, 18, 28];

export function formatCurrency(amount: number | string | undefined, currency = '₹'): string {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return `${currency}0.00`;
  return `${currency}${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function getStatusColorKey(status?: string): 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'primary' {
  switch (status) {
    case 'COMPLETED':
    case 'DELIVERED':
    case 'PAID':
      return 'success';
    case 'ISSUED':
    case 'VALIDATED':
    case 'BOOKED':
      return 'primary';
    case 'DEPARTED':
    case 'IN_TRANSIT':
    case 'ARRIVED':
      return 'info';
    case 'CANCELLED':
      return 'danger';
    case 'DRAFT':
    default:
      return 'warning';
  }
}
