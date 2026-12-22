import { User } from '../types';

export const DOCUMENT_TYPE_SERVICE_MAP: Record<string, string | string[]> = {
  MAWB: 'AIR_FREIGHT',
  HAWB: 'AIR_FREIGHT',
  MANIFEST: 'AIR_FREIGHT',
  DGD: 'AIR_FREIGHT',
  LABEL: 'AIR_FREIGHT',
  CARGO_POUCH_LABEL: 'AIR_FREIGHT',
  CSD: 'AIR_FREIGHT',
  FWB: 'EDI_CARGO',
  FHL: 'EDI_CARGO',
  XFWB: 'EDI_CARGO',
  XFZB: 'EDI_CARGO',
  FFR: 'EDI_CARGO',
  HAWB_FHL: 'EDI_CARGO',
  BILL_OF_LADING: 'SEA_FREIGHT',
  BOL_MANIFEST: 'SEA_FREIGHT',
  IMO_DGD: 'SEA_FREIGHT',
  SOLAS_VGM: 'SEA_FREIGHT',
  TAX_INVOICE: 'SALES_BILLING',
  PROFORMA_INVOICE: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  BOOKING: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  WAREHOUSE_RECEIPT: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  DOCK_RECEIPT: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  CERTIFICATE_OF_ORIGIN: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  DELIVERY_ORDER: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  DELIVERY_NOTE: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  FCR: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  CMR: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  ARRIVAL_NOTICE: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  SECURITY_DECLARATION: ['AIR_FREIGHT', 'SEA_FREIGHT'],
  LETTER: ['AIR_FREIGHT', 'SEA_FREIGHT'],
};

export function hasServiceAccess(
  user: User | null | undefined,
  serviceKey?: string | string[],
  adminOnly = false
): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (adminOnly || serviceKey === 'MASTER_ADMIN') return false;
  if (!serviceKey || serviceKey === 'ANY') return true;

  const allowed = Array.isArray(user.allowedServices) ? user.allowedServices : [];
  if (Array.isArray(serviceKey)) {
    return serviceKey.some((k) => allowed.includes(k));
  }
  return allowed.includes(serviceKey);
}

export function isDocumentTypeAllowed(user: User | null | undefined, docType: string): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  const required = DOCUMENT_TYPE_SERVICE_MAP[docType];
  if (!required) return true;
  return hasServiceAccess(user, required);
}

export function isSubscriptionExpired(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return false;
  if (user.subscriptionPlan === 'NO_ACTIVE_PLAN') return true;
  if (!user.subscriptionExpiresAt) return false;
  return new Date(user.subscriptionExpiresAt).getTime() < Date.now();
}

export function canCreateOrEditDocuments(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  return !isSubscriptionExpired(user);
}

export function getUserScopeSubtitle(user: User | null | undefined): string {
  if (!user) return "Here's your operations overview.";
  if (user.role === 'ADMIN') {
    return 'Full admin access across freight, billing & portal sync.';
  }
  const dept = (user.department || '').toLowerCase();
  if (dept.includes('account') || dept.includes('billing')) {
    return 'Sales revenue, purchase bills & ledgers synced live.';
  }
  if (dept.includes('freight') || dept.includes('operation')) {
    return 'Air/Sea waybills, EDI & live cargo operations.';
  }
  return 'All portals synchronized to your CargoMS workspace.';
}
