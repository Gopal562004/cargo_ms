export type UserRole = 'ADMIN' | 'OPERATOR' | 'VIEWER';

export type DocumentCategory = 'AIR_FREIGHT' | 'SEA_FREIGHT' | 'EDI' | 'OTHER';

export type DocumentStatus =
  | 'DRAFT'
  | 'VALIDATED'
  | 'ISSUED'
  | 'BOOKED'
  | 'DEPARTED'
  | 'IN_TRANSIT'
  | 'ARRIVED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'COMPLETED';

export type ContactType =
  | 'SHIPPER'
  | 'CONSIGNEE'
  | 'AGENT'
  | 'CARRIER'
  | 'BROKER'
  | 'NOTIFY_PARTY'
  | 'WAREHOUSE'
  | 'OTHER';

export interface User {
  id: string;
  username?: string | null;
  email?: string | null;
  name: string;
  company?: string | null;
  role: UserRole;
  isActive: boolean;
  allowedServices: string[];
  phone?: string | null;
  department?: string | null;
  licenseKey?: string | null;
  subscriptionPlan?: string | null;
  subscriptionDuration?: string | null;
  subscriptionStartDate?: string | null;
  subscriptionExpiresAt?: string | null;
  subscriptionStatus?: string | null;
  maxSeats?: number | null;
  notes?: string | null;
  lastLoginAt?: string | null;
  loginCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface InvoiceLineItem {
  sn: number;
  description: string;
  subText?: string;
  hsnCode?: string;
  qty: number;
  unit: string;
  price: number;
  gstRate: number;
  cgstRate?: number;
  sgstRate?: number;
  igstRate?: number;
}

export interface DocumentRecord {
  id: string;
  documentNumber?: string | null;
  documentType: string;
  category: DocumentCategory;
  status: DocumentStatus;
  version?: number;
  title?: string | null;
  data: Record<string, any>;
  createdById?: string;
  createdBy?: { id?: string; name?: string; email?: string };
  createdAt: string;
  updatedAt: string;
  statusHistory?: StatusHistoryEntry[];
  _offlinePending?: boolean;
}

export interface StatusHistoryEntry {
  id: string;
  documentId: string;
  status: DocumentStatus;
  note?: string | null;
  changedBy?: string | null;
  changedAt: string;
}

export interface ContactRecord {
  id: string;
  type: ContactType;
  name: string;
  company?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  phone?: string | null;
  email?: string | null;
  fax?: string | null;
  iataCode?: string | null;
  accountNumber?: string | null;
  taxId?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TemplateRecord {
  id: string;
  name: string;
  description?: string | null;
  documentType: string;
  data: Record<string, any>;
  isDefault?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LedgerRecord {
  id: string;
  name: string;
  alias?: string;
  parentGroup: string;
  openingBalance: number;
  openingDrCr: 'Dr' | 'Cr';
  gstin?: string;
  state?: string;
  phone?: string;
  email?: string;
  address?: string;
  hsnSac?: string;
  taxType?: 'CGST' | 'SGST' | 'IGST';
  isSystem?: boolean;
  description?: string;
}

export interface PortalPreset {
  id: string;
  label: string;
  url: string;
  description: string;
}

export interface SyncQueueItem {
  id: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  endpoint: string;
  payload?: any;
  description: string;
  createdAt: string;
  localTempId?: string;
}
