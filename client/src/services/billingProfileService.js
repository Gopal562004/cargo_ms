import { useAuthStore } from '../store/authStore';
import api from './api';

/**
 * Billing Profiles & Templates Service
 * Stores default and user-saved customer profiles, delivery destinations, and full invoice templates.
 * All user-created templates and directories are strictly scoped and persisted to online PostgreSQL (Neon DB).
 */

function getUserScopedKey(baseKey) {
  try {
    const user = useAuthStore.getState().user;
    const userKey = user?.id || user?.username || 'shared';
    return `${baseKey}_${userKey}`;
  } catch {
    return `${baseKey}_default`;
  }
}

const STORAGE_KEY_BASE = 'cargohub_billing_profiles';
const DELETED_TEMPLATES_KEY_BASE = 'cargohub_deleted_billing_profiles';
const PARTIES_STORAGE_KEY_BASE = 'cargohub_unified_parties_directory';
const ITEM_PRESETS_STORAGE_KEY_BASE = 'cargo_billing_item_presets_directory';

function getDeletedTemplateIds() {
  try {
    const raw = localStorage.getItem(getUserScopedKey(DELETED_TEMPLATES_KEY_BASE));
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function setDeletedTemplateIds(idSet) {
  try {
    localStorage.setItem(getUserScopedKey(DELETED_TEMPLATES_KEY_BASE), JSON.stringify(Array.from(idSet)));
  } catch {}
}

function stripInvoiceIdentity(profile) {
  if (!profile || typeof profile !== 'object') return profile;
  const { invoiceNumber, invoiceDate, ...rest } = profile;
  return rest;
}

// Built-in starter profiles & templates (matching Excel & PDF reference files)
export const DEFAULT_BILLING_PROFILES = [
  {
    id: 'tpl_standard_invoice',
    name: 'INV-001 (Standard Tax Invoice)',
    isBuiltIn: true,
    category: 'Full Invoice Template',
    companyLogo: null,
    companyDetails: {
      companyName: 'STANDARD PACKAGING CO',
      companyAddress: 'CARGO COMPLEX, GATE NO. XX, SAHAR ROAD, ANDHERI (E)',
      companyCityPin: 'MUMBAI - 400 099',
      companyPan: 'XXXXX1234X',
      companyGstin: '27XXXXX1234X1Z5',
      companyTel: '+91 22-XXXX 8800',
      companyEmail: 'billing@sample-logistics.test',
      bankName: 'HDFC BANK LTD',
      accountNumber: '9876XXXXX0012',
      ifscCode: 'HDFC0000XXX',
      swiftCode: 'HDFCINBBXXX',
      branchName: 'AIRPORT CARGO ROAD',
    },
    buyer: {
      buyerName: 'GLOBAL CARGO & LOGISTICS',
      buyerAddress: 'GROUND FLOOR, AIR CARGO TERMINAL COMPLEX, GATE NO. XX\nSAHAR ANDHERI EAST MUMBAI - 400099',
      buyerState: 'Maharashtra (27)',
      buyerGstin: '27XXXXX2222X1Z5',
    },
    consignee: {
      consigneeName: 'GLOBAL CARGO & LOGISTICS',
      consigneeAddress: 'GROUND FLOOR, AIR CARGO TERMINAL COMPLEX, GATE NO. XX\nSAHAR ANDHERI EAST MUMBAI - 400099',
      consigneeState: 'Maharashtra (27)',
      consigneeGstin: '27XXXXX2222X1Z5',
    },
    invoiceNumber: 'INV/001/26-27',
    invoiceDate: '27-06-2026',
    placeOfSupply: 'Maharashtra (27)',
    reverseCharge: 'N',
    transport: '',
    items: [
      { sn: 1, description: 'UN APPROVED BOX X3', subText: '', hsnCode: '48191010', qty: 1, unit: 'Pcs', price: 110, gstRate: 5, cgstRate: 2.5, sgstRate: 2.5, igstRate: 0 },
      { sn: 2, description: 'UN APPROVED BOX X6', subText: '', hsnCode: '48191010', qty: 1, unit: 'Pcs', price: 160, gstRate: 5, cgstRate: 2.5, sgstRate: 2.5, igstRate: 0 },
      { sn: 3, description: 'UN APPROVED BOX X22', subText: '', hsnCode: '48191010', qty: 3, unit: 'Pcs', price: 270, gstRate: 5, cgstRate: 2.5, sgstRate: 2.5, igstRate: 0 },
    ],
  },
  {
    id: 'tpl_acme_chem',
    name: 'Acme Chemicals (DG Doc)',
    isBuiltIn: true,
    category: 'Full Invoice Template',
    companyLogo: null,
    companyDetails: {
      companyName: 'GLOBAL CARGO & LOGISTICS',
      companyAddress: 'GROUND FLOOR, AIR CARGO TERMINAL COMPLEX, GATE NO. XX, SAHAR ROAD',
      companyCityPin: 'MUMBAI - 400 099, MAHARASHTRA, INDIA.',
      companyPan: 'XXXXX1234X',
      companyGstin: '27XXXXX1234X1Z5',
      companyTel: '+91 98XXX XXXXX',
      companyEmail: 'billing@sample-logistics.test',
      bankName: 'HDFC BANK LTD',
      accountNumber: '5020XXXX5568',
      ifscCode: 'HDFC0000XXX',
      swiftCode: 'HDFCINBBXXX',
      branchName: 'AIRPORT CARGO ROAD',
    },
    buyer: {
      buyerName: 'ACME CHEMICALS INTERNATIONAL PVT LTD',
      buyerAddress: 'UNIT NO. XXX, METRO TECH PARK, SAKI NAKA, ANDHERI EAST, MUMBAI - 400072',
      buyerState: 'Maharashtra (27)',
      buyerGstin: '27AAAAX0000X1Z5',
    },
    consignee: {
      consigneeName: 'ACME CHEMICALS INTERNATIONAL PVT LTD',
      consigneeAddress: 'UNIT NO. XXX, METRO TECH PARK, SAKI NAKA, ANDHERI EAST, MUMBAI - 400072',
      consigneeState: 'Maharashtra (27)',
      consigneeGstin: '27AAAAX0000X1Z5',
    },
    invoiceNumber: 'INV/007/2026-27',
    invoiceDate: '17/07/2026',
    airwayBillNo: '176-6268 0251',
    poNumberAndDate: 'INV NO-ACI/26-27/002',
    noOfPackages: '02 (01 BOX DG, 01 NON DG)',
    referenceName: 'ACME CHEMICALS INTERNATIONAL PVT LTD',
    contactNumber: '+91 98XXX XXXXX',
    items: [
      { sn: 1, description: 'DG Documentation Charges', subText: 'UN NUMBER: UN 3465/6.1/III', hsnCode: '996713', qty: 1, unit: 'Pcs', price: 1200, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 },
      { sn: 2, description: 'Packing Charges', subText: '01 Box X3 & 01 Non haz box', hsnCode: '996713', qty: 1, unit: 'Pcs', price: 800, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 },
    ],
  },
  {
    id: 'tpl_apex_freight',
    name: 'Apex Freight (Drums & Transport)',
    isBuiltIn: true,
    category: 'Full Invoice Template',
    companyLogo: null,
    companyDetails: {
      companyName: 'GLOBAL CARGO & LOGISTICS',
      companyAddress: 'GROUND FLOOR, AIR CARGO TERMINAL COMPLEX, GATE NO. XX, SAHAR ROAD',
      companyCityPin: 'MUMBAI - 400 099, MAHARASHTRA, INDIA.',
      companyPan: 'XXXXX1234X',
      companyGstin: '27XXXXX1234X1Z5',
      companyTel: '+91 98XXX XXXXX',
      companyEmail: 'billing@sample-logistics.test',
      bankName: 'HDFC BANK LTD',
      accountNumber: '5020XXXX5568',
      ifscCode: 'HDFC0000XXX',
      swiftCode: 'HDFCINBBXXX',
      branchName: 'AIRPORT CARGO ROAD',
    },
    buyer: {
      buyerName: 'APEX FREIGHT FORWARDERS PVT LTD',
      buyerAddress: 'SUITE NO. XXX, 2ND FLOOR, CORPORATE SQUARE, GHATKOPAR LINK ROAD, MUMBAI - 400077',
      buyerState: 'Maharashtra (27)',
      buyerGstin: '27BBBBX0000X1Z5',
    },
    consignee: {
      consigneeName: 'HORIZON WAREHOUSING & LOGISTICS',
      consigneeAddress: 'GALA NO. XX, INDUSTRIAL ESTATE, BHIWANDI, MAHARASHTRA - 421302',
      consigneeState: 'Maharashtra (27)',
      consigneeGstin: '27BBBBX0000X1Z5',
    },
    invoiceNumber: 'INV/013/2026-27',
    invoiceDate: '06/08/2026',
    transport: 'BY ROAD',
    noOfPackages: '50 DRUMS',
    transportName: 'HORIZON LOGISTICS',
    paidToPaid: 'PAID',
    referenceName: 'Logistics Desk',
    contactNumber: '+91 98XXX XXXXX',
    items: [
      { sn: 1, description: 'UN APP MC Y 30 KG OPEN TOP PLASTIC DRUMS', subText: '', hsnCode: '39233090', qty: 50, unit: 'Drum', price: 600, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 },
      { sn: 2, description: 'Transport Charges', subText: 'Delivery to Bhiwandi', hsnCode: '996791', qty: 1, unit: 'Trip', price: 2800, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 },
    ],
  },
  {
    id: 'tpl_metro_cargo',
    name: 'Metro Cargo (DGD Charges)',
    isBuiltIn: true,
    category: 'Full Invoice Template',
    companyLogo: null,
    companyDetails: {
      companyName: 'GLOBAL CARGO & LOGISTICS',
      companyAddress: 'GROUND FLOOR, AIR CARGO TERMINAL COMPLEX, GATE NO. XX, SAHAR ROAD',
      companyCityPin: 'MUMBAI - 400 099, MAHARASHTRA, INDIA.',
      companyPan: 'XXXXX1234X',
      companyGstin: '27XXXXX1234X1Z5',
      companyTel: '+91 98XXX XXXXX',
      companyEmail: 'billing@sample-logistics.test',
      bankName: 'HDFC BANK LTD',
      accountNumber: '5020XXXX5568',
      ifscCode: 'HDFC0000XXX',
      swiftCode: 'HDFCINBBXXX',
      branchName: 'AIRPORT CARGO ROAD',
    },
    buyer: {
      buyerName: 'METRO CARGO LOGISTICS LLP',
      buyerAddress: 'SUITE NO. XXX, AIRPORT INDUSTRIAL ESTATE, ANDHERI EAST, MUMBAI - 400072',
      buyerState: 'Maharashtra (27)',
      buyerGstin: '27CCCCX0000X1Z5',
    },
    consignee: {
      consigneeName: 'METRO CARGO LOGISTICS LLP',
      consigneeAddress: 'SUITE NO. XXX, AIRPORT INDUSTRIAL ESTATE, ANDHERI EAST, MUMBAI - 400072',
      consigneeState: 'Maharashtra (27)',
      consigneeGstin: '27CCCCX0000X1Z5',
    },
    invoiceNumber: 'INV/015/2026-27',
    invoiceDate: '07/08/2026',
    transport: 'AIR',
    airwayBillNo: '176-6507-5415',
    poNumberAndDate: 'EXP/26-27/075 DT. 30-JULY-2026',
    noOfPackages: '01 PKG',
    referenceName: 'EXPORT LOGISTICS DESK',
    contactNumber: '+91 98XXX XXXXX',
    items: [
      { sn: 1, description: 'DGD Charges', subText: 'UN 1549/6.1/III', hsnCode: '996713', qty: 1, unit: 'Pcs', price: 2000, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 },
      { sn: 2, description: 'Packing Charges', subText: '01 Box X3 Rs. 850/-', hsnCode: '996713', qty: 1, unit: 'Box', price: 850, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 },
    ],
  },
  {
    id: 'tpl_multi_gst',
    name: 'Multiple GST Slabs (5% & 18%)',
    isBuiltIn: true,
    category: 'Full Invoice Template',
    companyLogo: null,
    companyDetails: {
      companyName: 'GLOBAL CARGO & LOGISTICS',
      companyAddress: 'GROUND FLOOR, AIR CARGO TERMINAL COMPLEX, GATE NO. XX, SAHAR ROAD',
      companyCityPin: 'MUMBAI - 400 099, MAHARASHTRA, INDIA.',
      companyPan: 'XXXXX1234X',
      companyGstin: '27XXXXX1234X1Z5',
      companyTel: '+91 98XXX XXXXX',
      companyEmail: 'billing@sample-logistics.test',
      bankName: 'HDFC BANK LTD',
      accountNumber: '5020XXXX5568',
      ifscCode: 'HDFC0000XXX',
      swiftCode: 'HDFCINBBXXX',
      branchName: 'AIRPORT CARGO ROAD',
    },
    buyer: {
      buyerName: 'APEX FREIGHT FORWARDERS PVT LTD',
      buyerAddress: 'SUITE NO. XXX, 2ND FLOOR, CORPORATE SQUARE, GHATKOPAR LINK ROAD, MUMBAI - 400077',
      buyerState: 'Maharashtra (27)',
      buyerGstin: '27BBBBX0000X1Z5',
    },
    consignee: {
      consigneeName: 'PACIFIC INDUSTRIAL CHEMICALS LTD',
      consigneeAddress: 'PLOT NO. XX-XXX, INDUSTRIAL MIDC AREA, TARAPUR, MAHARASHTRA - 401506',
      consigneeState: 'Maharashtra (27)',
      consigneeGstin: '27BBBBX0000X1Z5',
    },
    invoiceNumber: 'INV/010/2026-27',
    invoiceDate: '25/07/2026',
    transport: 'BY ROAD',
    noOfPackages: '02 BOXES',
    transportName: 'COURIER',
    paidToPaid: 'PAID',
    referenceName: 'Dispatch Coordinator',
    contactNumber: '+91 98XXX XXXXX',
    items: [
      { sn: 1, description: 'UN APPROVED BOX X55', subText: '', hsnCode: '48191010', qty: 2, unit: 'Box', price: 630, gstRate: 5, cgstRate: 2.5, sgstRate: 2.5, igstRate: 0 },
      { sn: 2, description: 'COURIER CHARGES', subText: 'To Tarapur MIDC', hsnCode: '996713', qty: 1, unit: 'Trip', price: 500, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 },
    ],
  },
];

/**
 * Sync templates from DB while safely merging local-only/unsynced templates
 * and honoring pending deletions so deleted templates never reappear.
 */
export async function syncOnlineTemplates() {
  const key = getUserScopedKey(STORAGE_KEY_BASE);
  try {
    const deletedIds = getDeletedTemplateIds();

    // Retry deleting any templates that failed to delete while offline
    for (const delId of Array.from(deletedIds)) {
      try {
        await api.delete(`/templates/${delId}`);
        deletedIds.delete(delId);
      } catch (err) {
        if (err?.response?.status === 404) {
          deletedIds.delete(delId);
        }
      }
    }
    setDeletedTemplateIds(deletedIds);

    const res = await api.get('/templates?documentType=TAX_INVOICE');
    const dbTemplates = res?.data?.data?.templates || res?.data?.templates;
    if (Array.isArray(dbTemplates)) {
      const serverFormatted = dbTemplates
        .filter((t) => !deletedIds.has(t.id))
        .map((t) => ({
          ...stripInvoiceIdentity(t.data || {}),
          id: t.id,
          name: t.name,
          description: t.description || '',
          category: t.data?.category || 'Full Invoice Template',
          isDefault: t.isDefault,
        }));

      const serverIds = new Set(serverFormatted.map((t) => t.id));
      const localExisting = getSavedBillingProfiles();
      // Preserve unsynced local-only templates (unless explicitly deleted)
      const localOnly = localExisting.filter(
        (p) => p?.id && !serverIds.has(p.id) && !deletedIds.has(p.id)
      );

      const merged = [...serverFormatted, ...localOnly];
      localStorage.setItem(key, JSON.stringify(merged));
      return merged;
    }
  } catch (err) {
    console.warn('Could not sync online templates, using local cache:', err);
  }
  return getSavedBillingProfiles();
}

export function hasLegacySensitiveData(str) {
  if (!str) return false;
  const s = typeof str === 'string' ? str : JSON.stringify(str);
  const legacyRegex = /DGR PACKAGING|DGR GLOBAL|Takai Chemtech|Efficient Freight|Manifest Express|CBKPK7600K|27CBKPK|27NSAPK|06687630000070|HDFC0003126|MAHAD-4|NARANGI BAYPASS|VIRAR EAST/i;
  return legacyRegex.test(s);
}

/**
 * Load all billing profiles with automatic self-healing legacy data migration.
 * Preserves user-created custom templates while replacing legacy built-ins.
 */
export function getSavedBillingProfiles() {
  const key = getUserScopedKey(STORAGE_KEY_BASE);
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      localStorage.setItem(key, JSON.stringify(DEFAULT_BILLING_PROFILES));
      return DEFAULT_BILLING_PROFILES;
    }
    const profiles = JSON.parse(raw);
    if (!Array.isArray(profiles)) {
      localStorage.setItem(key, JSON.stringify(DEFAULT_BILLING_PROFILES));
      return DEFAULT_BILLING_PROFILES;
    }
    return profiles;
  } catch (err) {
    console.error('Error loading billing profiles:', err);
    return DEFAULT_BILLING_PROFILES;
  }
}

/**
 * Save a new or updated billing profile / template.
 * Always strips invoiceNumber/invoiceDate so templates stay reusable.
 */
export async function saveBillingProfile(profile) {
  const key = getUserScopedKey(STORAGE_KEY_BASE);
  const all = getSavedBillingProfiles();
  const id = profile.id || `custom_${Date.now()}`;
  const cleanProfile = stripInvoiceIdentity(profile);
  const newProfile = {
    ...cleanProfile,
    id,
    updatedAt: new Date().toISOString(),
  };

  // Clear from deleted tombstone if re-saving the same ID
  const deletedIds = getDeletedTemplateIds();
  if (deletedIds.has(id)) {
    deletedIds.delete(id);
    setDeletedTemplateIds(deletedIds);
  }

  const existingIndex = all.findIndex((p) => p.id === id);
  let updated;
  if (existingIndex >= 0) {
    updated = all.map((p, i) => (i === existingIndex ? newProfile : p));
  } else {
    updated = [...all, newProfile];
  }

  localStorage.setItem(key, JSON.stringify(updated));

  // Sync to DB and keep server ID in sync
  try {
    const res = await api.post('/templates', {
      id: newProfile.id,
      name: newProfile.name,
      description: newProfile.description || 'Full Invoice Template',
      documentType: 'TAX_INVOICE',
      isDefault: Boolean(newProfile.isDefault),
      data: newProfile,
    });
    const saved = res?.data?.data?.template || res?.data?.template;
    if (saved?.id && saved.id !== newProfile.id) {
      newProfile.id = saved.id;
      const reupdated = updated.map((p) => (p.id === id ? newProfile : p));
      localStorage.setItem(key, JSON.stringify(reupdated));
    }
  } catch (err) {
    console.warn('Online template save error (kept locally for sync):', err);
  }

  return newProfile;
}

/**
 * Delete any billing profile / template safely with tombstone tracking.
 */
export async function deleteBillingProfile(profileId) {
  const key = getUserScopedKey(STORAGE_KEY_BASE);
  const all = getSavedBillingProfiles();
  const filtered = all.filter((p) => p.id !== profileId);
  localStorage.setItem(key, JSON.stringify(filtered));

  // Track deletion so offline deletes never resurrect on next sync
  const deletedIds = getDeletedTemplateIds();
  deletedIds.add(profileId);
  setDeletedTemplateIds(deletedIds);

  try {
    await api.delete(`/templates/${profileId}`);
    deletedIds.delete(profileId);
    setDeletedTemplateIds(deletedIds);
  } catch (err) {
    if (err?.response?.status === 404) {
      deletedIds.delete(profileId);
      setDeletedTemplateIds(deletedIds);
    } else {
      console.warn('Online template delete deferred until reconnect:', err);
    }
  }

  return true;
}

/**
 * Reset templates back to default starters
 */
export function resetBillingProfilesToDefault() {
  const key = getUserScopedKey(STORAGE_KEY_BASE);
  localStorage.setItem(key, JSON.stringify(DEFAULT_BILLING_PROFILES));
  return DEFAULT_BILLING_PROFILES;
}

/**
 * Get the active/first template to use by default when creating a bill
 */
export function getDefaultInvoiceTemplate() {
  const profiles = getSavedBillingProfiles();
  if (Array.isArray(profiles) && profiles.length > 0) {
    return profiles[0];
  }
  return null;
}

/**
 * Transforms a billing profile into flat editor formData and line items
 */
import { useFinancialYearStore } from '../store/financialYearStore';

const NUMBERING_SETTINGS_KEY_BASE = 'cargohub_invoice_numbering_settings';

export const DEFAULT_NUMBERING_SETTINGS = {
  prefix: 'INV/',
  financialYear: '2026-27',
  autoFinancialYear: true,
  startSequence: 1,
  paddingDigits: 3,
  suffix: '',
};

/**
 * Load User-Scoped Invoice Numbering & Financial Year Settings
 */
export function getNumberingSettings() {
  const activeProfile = useFinancialYearStore.getState().getActiveFYProfile();
  if (activeProfile) {
    return {
      prefix: activeProfile.prefix,
      financialYear: activeProfile.code,
      autoFinancialYear: false,
      startSequence: activeProfile.startSequence,
      paddingDigits: activeProfile.paddingDigits,
      suffix: activeProfile.suffix || '',
    };
  }
  const key = getUserScopedKey(NUMBERING_SETTINGS_KEY_BASE);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_NUMBERING_SETTINGS;
    return { ...DEFAULT_NUMBERING_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_NUMBERING_SETTINGS;
  }
}

/**
 * Save User-Scoped Invoice Numbering & Financial Year Settings
 */
export function saveNumberingSettings(settings) {
  if (settings.financialYear) {
    useFinancialYearStore.getState().updateFinancialYear(settings.financialYear, {
      prefix: settings.prefix,
      startSequence: settings.startSequence,
      paddingDigits: settings.paddingDigits,
      suffix: settings.suffix,
    });
  }
  const key = getUserScopedKey(NUMBERING_SETTINGS_KEY_BASE);
  const current = getNumberingSettings();
  const merged = { ...current, ...settings };
  localStorage.setItem(key, JSON.stringify(merged));
  return merged;
}

/**
 * Generates the next sequential invoice number in the format: INV/001/2026-27
 */
export function getNextInvoiceNumber(existingDocuments = []) {
  const activeProfile = useFinancialYearStore.getState().getActiveFYProfile();
  const fyStr = activeProfile?.code || '2026-27';
  const prefix = activeProfile?.prefix || 'INV/';
  const padding = parseInt(activeProfile?.paddingDigits, 10) || 3;
  const baseStartSeq = parseInt(activeProfile?.startSequence, 10) || 1;

  let maxSeq = baseStartSeq - 1;
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedFy = fyStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fyShort = fyStr.length === 7 ? fyStr.slice(2, 4) + '-' + fyStr.slice(5) : fyStr;
  const pattern = new RegExp(`${escapedPrefix}(\\d+).*?(${escapedFy}|${fyShort})`, 'i');

  if (Array.isArray(existingDocuments)) {
    for (const doc of existingDocuments) {
      const isPurchase =
        doc.data?.invoiceKind === 'PURCHASE' ||
        doc.data?.isPurchase === true ||
        (doc.title || '').toLowerCase().includes('purchase');

      // Include ALL sales invoices (even cancelled) so issued GST numbers are never reused
      if (!isPurchase && (doc.documentType === 'TAX_INVOICE' || doc.data?.invoiceNumber)) {
        const invNo = doc.documentNumber || doc.data?.invoiceNumber || '';
        const match = invNo.match(pattern);
        if (match) {
          const seq = parseInt(match[1], 10);
          if (!isNaN(seq) && seq > maxSeq) {
            maxSeq = seq;
          }
        }
      }
    }
  }

  // If no documents matched the configured prefix (e.g. default 'INV/'),
  // auto-detect the prefix from existing sales invoices (e.g. 'DGR/025/2026-27')
  let effectivePrefix = prefix;
  if (maxSeq === baseStartSeq - 1 && Array.isArray(existingDocuments)) {
    const anyPrefixPattern = new RegExp(`^([A-Z0-9-]+\\/)(\\d+).*?(${escapedFy}|${fyShort})`, 'i');
    for (const doc of existingDocuments) {
      const isPurchase =
        doc.data?.invoiceKind === 'PURCHASE' ||
        doc.data?.isPurchase === true ||
        (doc.title || '').toLowerCase().includes('purchase');
      if (!isPurchase && (doc.documentType === 'TAX_INVOICE' || doc.data?.invoiceNumber)) {
        const invNo = doc.documentNumber || doc.data?.invoiceNumber || '';
        const match = invNo.match(anyPrefixPattern);
        if (match) {
          const seq = parseInt(match[2], 10);
          if (!isNaN(seq) && seq > maxSeq) {
            maxSeq = seq;
            effectivePrefix = match[1];
          }
        }
      }
    }
  }

  const nextSeq = maxSeq + 1;
  const paddedSeq = nextSeq.toString().padStart(padding, '0');
  const suffix = activeProfile?.suffix ? `/${activeProfile.suffix}` : '';
  return `${effectivePrefix}${paddedSeq}/${fyStr}${suffix}`;
}

/**
 * Transforms a billing profile into flat editor formData and line items
 */
export function profileToEditorState(profile, overrideData = {}, existingDocuments = []) {
  const defaultInvNo = getNextInvoiceNumber(existingDocuments);

  if (!profile) {
    const taxType = (overrideData?.buyerGstin?.startsWith('27') || !overrideData?.buyerGstin) ? 'INTRA_STATE' : 'INTER_STATE';
    return {
      formData: {
        copyType: 'Original Copy',
        docTitle: 'TAX INVOICE',
        companyLogo: null,
        companyName: '',
        companyAddress: '',
        companyCityPin: '',
        companyPan: '',
        companyGstin: '',
        companyTel: '',
        companyEmail: '',
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        swiftCode: '',
        branchName: '',
        buyerName: '',
        buyerAddress: '',
        buyerState: 'Maharashtra (27)',
        buyerGstin: '',
        consigneeName: '',
        consigneeAddress: '',
        consigneeState: 'Maharashtra (27)',
        consigneeGstin: '',
        invoiceNumber: overrideData?.invoiceNumber || defaultInvNo,
        invoiceDate: new Date().toLocaleDateString('en-GB'),
        placeOfSupply: 'Maharashtra (27)',
        taxType,
        reverseCharge: 'N',
        transport: '',
        ewayBillNo: '',
        airwayBillNo: '',
        poNumberAndDate: '',
        noOfPackages: '',
        grossWeight: '',
        transportName: '',
        paidToPaid: '',
        referenceName: '',
        contactNumber: '',
        termsAndConditions: '',
        ...overrideData,
      },
      items: Array.isArray(overrideData?.items) && overrideData.items.length > 0
        ? overrideData.items
        : [
            { sn: 1, description: '', subText: '', hsnCode: '998319', qty: 1, unit: 'Pcs', price: 0, gstRate: 18, cgstRate: 9, sgstRate: 9, igstRate: 0 }
          ]
    };
  }

  const comp = profile.companyDetails || {};
  const buyer = profile.buyer || {};
  const cons = profile.consignee || {};
  const buyerGstin = overrideData?.buyerGstin || buyer.buyerGstin || '';
  const taxType = overrideData?.taxType || ((buyerGstin.startsWith('27') || !buyerGstin) ? 'INTRA_STATE' : 'INTER_STATE');

  const baseFormData = {
    copyType: profile.copyType || 'Original Copy',
    docTitle: profile.docTitle || 'TAX INVOICE',
    companyLogo: profile.companyLogo !== undefined ? profile.companyLogo : null,
    companyName: comp.companyName || '',
    companyAddress: comp.companyAddress || '',
    companyCityPin: comp.companyCityPin || '',
    companyPan: comp.companyPan || '',
    companyGstin: comp.companyGstin || '',
    companyTel: comp.companyTel || '',
    companyEmail: comp.companyEmail || '',
    bankName: comp.bankName || '',
    accountNumber: comp.accountNumber || '',
    ifscCode: comp.ifscCode || '',
    swiftCode: comp.swiftCode || '',
    branchName: comp.branchName || '',
    buyerName: buyer.buyerName || '',
    buyerAddress: buyer.buyerAddress || '',
    buyerState: buyer.buyerState || 'Maharashtra (27)',
    buyerGstin: buyer.buyerGstin || '',
    consigneeName: cons.consigneeName || buyer.buyerName || '',
    consigneeAddress: cons.consigneeAddress || buyer.buyerAddress || '',
    consigneeState: cons.consigneeState || buyer.buyerState || 'Maharashtra (27)',
    consigneeGstin: cons.consigneeGstin || buyer.buyerGstin || '',
    invoiceNumber: overrideData?.invoiceNumber || defaultInvNo,
    invoiceDate: overrideData?.invoiceDate || new Date().toLocaleDateString('en-GB'),
    placeOfSupply: profile.placeOfSupply || buyer.buyerState || 'Maharashtra (27)',
    taxType,
    reverseCharge: profile.reverseCharge || 'N',
    transport: profile.transport || '',
    ewayBillNo: profile.ewayBillNo || '',
    airwayBillNo: profile.airwayBillNo || '',
    poNumberAndDate: profile.poNumberAndDate || '',
    noOfPackages: profile.noOfPackages || '',
    grossWeight: profile.grossWeight || '',
    transportName: profile.transportName || '',
    paidToPaid: profile.paidToPaid || '',
    referenceName: profile.referenceName || '',
    contactNumber: profile.contactNumber || '',
    termsAndConditions: profile.termsAndConditions || '',
  };

  // Instant on-the-fly self-healing for legacy sensitive strings
  if (hasLegacySensitiveData(baseFormData)) {
    const cleanDefault = DEFAULT_BILLING_PROFILES[0];
    baseFormData.companyName = cleanDefault.companyDetails.companyName;
    baseFormData.companyAddress = cleanDefault.companyDetails.companyAddress;
    baseFormData.companyCityPin = cleanDefault.companyDetails.companyCityPin;
    baseFormData.companyPan = cleanDefault.companyDetails.companyPan;
    baseFormData.companyGstin = cleanDefault.companyDetails.companyGstin;
    baseFormData.companyTel = cleanDefault.companyDetails.companyTel;
    baseFormData.companyEmail = cleanDefault.companyDetails.companyEmail;
    baseFormData.bankName = cleanDefault.companyDetails.bankName;
    baseFormData.accountNumber = cleanDefault.companyDetails.accountNumber;
    baseFormData.ifscCode = cleanDefault.companyDetails.ifscCode;
    baseFormData.swiftCode = cleanDefault.companyDetails.swiftCode;
    baseFormData.branchName = cleanDefault.companyDetails.branchName;
    if (hasLegacySensitiveData(baseFormData.buyerAddress) || hasLegacySensitiveData(baseFormData.buyerName)) {
      baseFormData.buyerName = cleanDefault.buyer.buyerName;
      baseFormData.buyerAddress = cleanDefault.buyer.buyerAddress;
      baseFormData.buyerGstin = cleanDefault.buyer.buyerGstin;
    }
    if (hasLegacySensitiveData(baseFormData.consigneeAddress) || hasLegacySensitiveData(baseFormData.consigneeName)) {
      baseFormData.consigneeName = cleanDefault.consignee.consigneeName;
      baseFormData.consigneeAddress = cleanDefault.consignee.consigneeAddress;
      baseFormData.consigneeGstin = cleanDefault.consignee.consigneeGstin;
    }
  }

  let finalItems = [];
  if (Array.isArray(overrideData?.items) && overrideData.items.length > 0) {
    finalItems = overrideData.items;
  } else if (Array.isArray(profile.items) && profile.items.length > 0) {
    finalItems = profile.items.map((it, idx) => {
      const gstRate = parseFloat(it.gstRate) || 0;
      return {
        sn: idx + 1,
        description: it.description || '',
        subText: it.subText || '',
        hsnCode: it.hsnCode || '',
        qty: it.qty !== undefined && it.qty !== '' ? it.qty : 1,
        unit: it.unit || 'Pcs',
        price: it.price !== undefined && it.price !== '' ? it.price : 0,
        gstRate,
        cgstRate: taxType === 'INTRA_STATE' ? gstRate / 2 : 0,
        sgstRate: taxType === 'INTRA_STATE' ? gstRate / 2 : 0,
        igstRate: taxType === 'INTRA_STATE' ? 0 : gstRate,
      };
    });
  } else {
    // 1 clean blank row ready for input with empty fields
    finalItems = [
      {
        sn: 1,
        description: '',
        subText: '',
        hsnCode: '',
        qty: 1,
        unit: 'Pcs',
        price: 0,
        gstRate: 5,
        cgstRate: taxType === 'INTRA_STATE' ? 2.5 : 0,
        sgstRate: taxType === 'INTRA_STATE' ? 2.5 : 0,
        igstRate: taxType === 'INTRA_STATE' ? 0 : 5,
      },
    ];
  }

  return {
    formData: {
      ...baseFormData,
      ...overrideData,
    },
    items: finalItems,
  };
}

const PARTIES_STORAGE_KEY = 'cargo_billing_parties_directory';

export const DEFAULT_PARTIES = [
  {
    id: 'party_global_logistics',
    name: 'GLOBAL CARGO & LOGISTICS',
    roles: ['CUSTOMER', 'DESTINATION', 'VENDOR'],
    address: 'GROUND FLOOR, AIR CARGO TERMINAL COMPLEX, GATE NO. XX, SAHAR ANDHERI EAST, MUMBAI - 400099',
    state: 'Maharashtra (27)',
    gstin: '27XXXXX1234X1Z5',
    category: 'DGD',
    defaultGstRate: 18,
    defaultDescription: 'DGD Documentation Charges, DG Certification, Inspection & UN Packaging',
    contactPerson: 'Operations Desk',
    phone: '+91 98XXX XXXXX',
    email: 'operations@sample-logistics.test',
  },
  {
    id: 'party_packaging_vendor',
    name: 'STANDARD PACKAGING CO',
    roles: ['VENDOR'],
    address: 'CARGO COMPLEX, GATE NO. XX, SAHAR ROAD, ANDHERI (E), MUMBAI - 400 099',
    state: 'Maharashtra (27)',
    gstin: '27XXXXX1234X1Z5',
    category: 'PACKAGING',
    defaultGstRate: 18,
    defaultDescription: 'UN Approved 4G Fibreboard Boxes, DG Packaging & Labeling Materials',
    contactPerson: 'Packaging Coordinator',
    phone: '+91 22-XXXX 8800',
    email: 'billing@sample-logistics.test',
  },
  {
    id: 'party_acme_chem',
    name: 'ACME CHEMICALS INTERNATIONAL PVT LTD',
    roles: ['CUSTOMER', 'DESTINATION', 'VENDOR'],
    address: 'UNIT NO. XXX, METRO TECH PARK, SAKI NAKA, ANDHERI EAST, MUMBAI - 400072',
    state: 'Maharashtra (27)',
    gstin: '27AAAAX0000X1Z5',
    category: 'DGD',
    defaultGstRate: 18,
    defaultDescription: 'MSDS Verification & Dangerous Goods Testing Charges',
    contactPerson: 'Accounts Dept',
    phone: '+91 98XXX XXXXX',
    email: 'accounts@sample-acmechem.test',
  },
  {
    id: 'party_apex_freight',
    name: 'APEX FREIGHT FORWARDERS PVT LTD',
    roles: ['CUSTOMER', 'DESTINATION', 'VENDOR'],
    address: 'SUITE NO. XXX, 2ND FLOOR, CORPORATE SQUARE, GHATKOPAR EAST, MUMBAI - 400077',
    state: 'Maharashtra (27)',
    gstin: '27BBBBX0000X1Z5',
    category: 'TRANSPORT',
    defaultGstRate: 18,
    defaultDescription: 'Airport Cartage, Local Transport & Cargo Handling Charges',
    contactPerson: 'Operations Desk',
    phone: '+91 98XXX XXXXX',
    email: 'ops@sample-apexfreight.test',
  },
  {
    id: 'party_metro_cargo',
    name: 'METRO CARGO LOGISTICS LLP',
    roles: ['CUSTOMER', 'DESTINATION'],
    address: 'SUITE NO. XXX, AIRPORT INDUSTRIAL ESTATE, ANDHERI EAST, MUMBAI - 400072',
    state: 'Maharashtra (27)',
    gstin: '27CCCCX0000X1Z5',
    category: 'TRANSPORT',
    defaultGstRate: 18,
    defaultDescription: 'Express Cargo & Logistics Forwarding',
    contactPerson: 'Cargo Operations',
    phone: '+91 98XXX XXXXX',
    email: 'manifest@sample-metrocargo.test',
  },
  {
    id: 'party_horizon_warehouse',
    name: 'HORIZON WAREHOUSING & LOGISTICS',
    roles: ['DESTINATION', 'VENDOR'],
    address: 'GALA NO. XX, INDUSTRIAL ESTATE, BHIWANDI, MAHARASHTRA - 421302',
    state: 'Maharashtra (27)',
    gstin: '27DDDDX0000X1Z5',
    category: 'WAREHOUSE',
    defaultGstRate: 18,
    defaultDescription: 'DG Storage, Palletization & Secure Strapping Charges',
    contactPerson: 'Warehouse Manager',
    phone: '+91 98XXX XXXXX',
    email: 'warehouse@sample-horizonlogistics.test',
  },
  {
    id: 'party_pacific_chem',
    name: 'PACIFIC INDUSTRIAL CHEMICALS LTD',
    roles: ['DESTINATION'],
    address: 'PLOT NO. XX-XXX, INDUSTRIAL MIDC AREA, TARAPUR, MAHARASHTRA - 401506',
    state: 'Maharashtra (27)',
    gstin: '27EEEEX0000X1Z5',
    category: 'OTHER',
    defaultGstRate: 18,
    defaultDescription: '',
    contactPerson: 'Dispatch Lead',
    phone: '+91 98XXX XXXXX',
    email: 'contact@sample-pacificchem.test',
  },
  {
    id: 'party_airport_cargo',
    name: 'AIRPORT CARGO TERMINAL SERVICES',
    roles: ['VENDOR'],
    address: 'CARGO TERMINAL ZONE XX, AIR CARGO COMPLEX, NEW DELHI - 110037',
    state: 'Delhi (07)',
    gstin: '07FFFFX0000X1Z5',
    category: 'AIR_FREIGHT',
    defaultGstRate: 18,
    defaultDescription: 'Terminal Handling Charges (THC) & Airline Cargo Security Screening',
    contactPerson: 'Terminal Operations',
    phone: '+91 11-XXXX 8800',
    email: 'cargo@sample-airterminal.test',
  },
  {
    id: 'party_customs_clear',
    name: 'SAHAR CUSTOMS CLEARING & BROKERAGE',
    roles: ['VENDOR'],
    address: 'EDI DESK NO. XX, AIR CARGO COMPLEX, SAHAR, ANDHERI (E), MUMBAI - 400 099',
    state: 'Maharashtra (27)',
    gstin: '27AAACX1234X1Z5',
    category: 'CUSTOMS',
    defaultGstRate: 18,
    defaultDescription: 'Customs DG Examination, EDI Assessment & Shipping Bill Clearance',
    contactPerson: 'Customs Executive',
    phone: '+91 98XXX XXXXX',
    email: 'customs@sample-clearance.test',
  },
];

/**
 * Load all Parties (Customers, Destinations, Vendors) from unified directory with self-healing migration.
 * Preserves user-created custom parties while replacing legacy defaults.
 */
export function getSavedParties() {
  const key = getUserScopedKey(PARTIES_STORAGE_KEY_BASE);
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      localStorage.setItem(key, JSON.stringify(DEFAULT_PARTIES));
      return DEFAULT_PARTIES;
    }
    const parties = JSON.parse(raw);
    if (!Array.isArray(parties)) {
      localStorage.setItem(key, JSON.stringify(DEFAULT_PARTIES));
      return DEFAULT_PARTIES;
    }
    if (parties.length === 0) {
      return [];
    }

    if (hasLegacySensitiveData(raw)) {
      // Keep all user-created parties
      const defaultIds = new Set(DEFAULT_PARTIES.map((p) => p.id));
      const legacyNames = /DGR GLOBAL|DGR PACKAGING|Takai Chemtech|Efficient Freight|Manifest Express/i;
      const userCustomParties = parties.filter((p) => !defaultIds.has(p.id) && !legacyNames.test(p.name || ''));
      const merged = [...DEFAULT_PARTIES, ...userCustomParties];
      localStorage.setItem(key, JSON.stringify(merged));
      return merged;
    }

    return parties;
  } catch (err) {
    console.error('Error loading parties directory:', err);
    return DEFAULT_PARTIES;
  }
}

/**
 * Save / Update Party in the unified directory
 */
export function saveParty(party) {
  const key = getUserScopedKey(PARTIES_STORAGE_KEY_BASE);
  const all = getSavedParties();
  const id = party.id || `party_${Date.now()}`;
  const roles = Array.isArray(party.roles) && party.roles.length > 0 ? party.roles : ['CUSTOMER'];

  const newParty = {
    ...party,
    id,
    roles,
    updatedAt: new Date().toISOString(),
  };

  const existingIndex = all.findIndex(
    (p) => p.id === id || (p.name && party.name && p.name.trim().toUpperCase() === party.name.trim().toUpperCase())
  );

  let updated;
  if (existingIndex >= 0) {
    const existing = all[existingIndex];
    const combinedRoles = Array.from(new Set([...(party.roles || []), ...(existing.roles || [])]));
    updated = all.map((p, i) => (i === existingIndex ? { ...existing, ...newParty, roles: combinedRoles, id: existing.id } : p));
  } else {
    updated = [newParty, ...all];
  }

  localStorage.setItem(key, JSON.stringify(updated));
  return newParty;
}

/**
 * Delete Party from unified directory
 */
export function deleteParty(partyId) {
  const key = getUserScopedKey(PARTIES_STORAGE_KEY_BASE);
  const all = getSavedParties();
  const filtered = all.filter((p) => p.id !== partyId);
  localStorage.setItem(key, JSON.stringify(filtered));
  return true;
}

/**
 * Reset all parties to defaults
 */
export function resetPartiesToDefault() {
  const key = getUserScopedKey(PARTIES_STORAGE_KEY_BASE);
  localStorage.setItem(key, JSON.stringify(DEFAULT_PARTIES));
  return DEFAULT_PARTIES;
}

// ----------------------------------------------------------------------------
// Unified Directory Accessors
// ----------------------------------------------------------------------------

export function getSavedBuyers() {
  return getSavedParties();
}

export function saveBuyer(buyer) {
  return saveParty(buyer);
}

export function deleteBuyer(buyerId) {
  return deleteParty(buyerId);
}

export function resetBuyersToDefault() {
  return resetPartiesToDefault();
}

export function getSavedShippers() {
  return getSavedParties();
}

export function saveShipper(shipper) {
  return saveParty(shipper);
}

export function deleteShipper(shipperId) {
  return deleteParty(shipperId);
}

export function resetShippersToDefault() {
  return resetPartiesToDefault();
}

export function getDistinctParties() {
  return getSavedParties();
}

export function getSavedVendors() {
  return getSavedParties();
}

export function saveVendor(vendor) {
  return saveParty(vendor);
}

export function deleteVendor(vendorId) {
  return deleteParty(vendorId);
}

export function resetVendorsToDefault() {
  return resetPartiesToDefault();
}

const ITEM_PRESETS_STORAGE_KEY = 'cargo_billing_item_presets_directory';

export const DEFAULT_ITEM_PRESETS = [
  {
    id: 'preset_box_x3',
    label: '+ UN Box X3 (4819)',
    description: 'UN APPROVED BOX X3',
    subText: 'UN Approved 4G Fibreboard Packaging Box',
    hsnCode: '48191010',
    unit: 'Pcs',
    price: 110,
    gstRate: 5,
    category: 'PACKAGING',
    isBuiltIn: true,
  },
  {
    id: 'preset_box_x6',
    label: '+ UN Box X6 (4819)',
    description: 'UN APPROVED BOX X6',
    subText: 'UN Approved 4G Fibreboard Packaging Box',
    hsnCode: '48191010',
    unit: 'Pcs',
    price: 160,
    gstRate: 5,
    category: 'PACKAGING',
    isBuiltIn: true,
  },
  {
    id: 'preset_box_x22',
    label: '+ UN Box X22 (4819)',
    description: 'UN APPROVED BOX X22',
    subText: 'UN Approved 4G Fibreboard Packaging Box',
    hsnCode: '48191010',
    unit: 'Pcs',
    price: 270,
    gstRate: 5,
    category: 'PACKAGING',
    isBuiltIn: true,
  },
  {
    id: 'preset_box_x55',
    label: '+ UN Box X55 (4819)',
    description: 'UN APPROVED BOX X55',
    subText: 'UN Approved 4G Fibreboard Packaging Box',
    hsnCode: '48191010',
    unit: 'Box',
    price: 630,
    gstRate: 5,
    category: 'PACKAGING',
    isBuiltIn: true,
  },
  {
    id: 'preset_drum_y75',
    label: '+ UN Drum Y75 (3923)',
    description: 'UN APPROVED Y 75 OPEN TOP DRUM',
    subText: 'DG Packaging Open Top Plastic Drum',
    hsnCode: '39233090',
    unit: 'Pcs',
    price: 560,
    gstRate: 18,
    category: 'PACKAGING',
    isBuiltIn: true,
  },
  {
    id: 'preset_drum_y30',
    label: '+ UN Drum Y30 (3923)',
    description: 'UN APP MC Y 30 KG OPEN TOP PLASTIC DRUMS',
    subText: 'DG Packaging Open Top Plastic Drum',
    hsnCode: '39233090',
    unit: 'Drum',
    price: 600,
    gstRate: 18,
    category: 'PACKAGING',
    isBuiltIn: true,
  },
  {
    id: 'preset_dgd_charges',
    label: '+ IATA DGD Charges (9983)',
    description: 'Dangerous Goods Declaration (DGD) & Inspection',
    subText: 'IATA DG Documentation & Compliance',
    hsnCode: '998319',
    unit: 'Job',
    price: 1500,
    gstRate: 18,
    category: 'DOCUMENTATION',
    isBuiltIn: true,
  },
  {
    id: 'preset_packing_charges',
    label: '+ DG Packing Fee (9967)',
    description: 'DG Cargo Repacking & Palletization Charges',
    subText: '',
    hsnCode: '996713',
    unit: 'Pcs',
    price: 800,
    gstRate: 18,
    category: 'PACKAGING',
    isBuiltIn: true,
  },
  {
    id: 'preset_air_freight',
    label: '+ Air Freight (9965)',
    description: 'Airline Master Freight Charges & Surcharges (FSC/SSC)',
    subText: 'Air Waybill Freight Logistics',
    hsnCode: '996511',
    unit: 'Shipment',
    price: 5000,
    gstRate: 18,
    category: 'FREIGHT',
    isBuiltIn: true,
  },
  {
    id: 'preset_transport_lr',
    label: '+ Transport / Cartage (9965)',
    description: 'Local Transport & Cartage Charges',
    subText: 'Delivery to Sahar Cargo / Bhiwandi',
    hsnCode: '996531',
    unit: 'Trip',
    price: 2500,
    gstRate: 18,
    category: 'TRANSPORT',
    isBuiltIn: true,
  },
  {
    id: 'preset_terminal_tsp',
    label: '+ Terminal / TSP (9967)',
    description: 'Airport TSP & Terminal Handling Charges (MIAL/AAI)',
    subText: 'Air Cargo Complex Clearance',
    hsnCode: '996719',
    unit: 'Job',
    price: 2000,
    gstRate: 18,
    category: 'CLEARANCE',
    isBuiltIn: true,
  },
];

/**
 * Load all Item & Service Presets
 */
export function getSavedItemPresets() {
  const key = getUserScopedKey(ITEM_PRESETS_STORAGE_KEY_BASE);
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      localStorage.setItem(key, JSON.stringify(DEFAULT_ITEM_PRESETS));
      return DEFAULT_ITEM_PRESETS;
    }
    const items = JSON.parse(raw);
    if (!Array.isArray(items)) {
      return [];
    }
    return items;
  } catch (err) {
    console.error('Error loading item presets directory:', err);
    return [];
  }
}

/**
 * Save / Update Item Preset
 */
export function saveItemPreset(preset) {
  const key = getUserScopedKey(ITEM_PRESETS_STORAGE_KEY_BASE);
  const all = getSavedItemPresets();
  const id = preset.id || `preset_${Date.now()}`;
  const label = preset.label || `+ ${preset.description || 'New Item'} (${preset.hsnCode || 'HSN'})`;
  const newPreset = {
    ...preset,
    id,
    label,
    price: parseFloat(preset.price) || 0,
    gstRate: parseFloat(preset.gstRate) || 18,
    updatedAt: new Date().toISOString(),
  };

  const existingIndex = all.findIndex((p) => p.id === id);
  let updated;
  if (existingIndex >= 0) {
    updated = all.map((p, i) => (i === existingIndex ? { ...p, ...newPreset, id: p.id } : p));
  } else {
    updated = [newPreset, ...all];
  }

  localStorage.setItem(key, JSON.stringify(updated));
  return newPreset;
}

/**
 * Delete Item Preset
 */
export function deleteItemPreset(presetId) {
  const key = getUserScopedKey(ITEM_PRESETS_STORAGE_KEY_BASE);
  const all = getSavedItemPresets();
  const filtered = all.filter((p) => p.id !== presetId);
  localStorage.setItem(key, JSON.stringify(filtered));
  return true;
}

/**
 * Reset item presets to default built-in list
 */
export function resetItemPresetsToDefault() {
  const key = getUserScopedKey(ITEM_PRESETS_STORAGE_KEY_BASE);
  localStorage.setItem(key, JSON.stringify(DEFAULT_ITEM_PRESETS));
  return DEFAULT_ITEM_PRESETS;
}

export const INDIAN_GST_STATES = {
  '01': 'Jammu & Kashmir (01)',
  '02': 'Himachal Pradesh (02)',
  '03': 'Punjab (03)',
  '04': 'Chandigarh (04)',
  '05': 'Uttarakhand (05)',
  '06': 'Haryana (06)',
  '07': 'Delhi (07)',
  '08': 'Rajasthan (08)',
  '09': 'Uttar Pradesh (09)',
  '10': 'Bihar (10)',
  '11': 'Sikkim (11)',
  '12': 'Arunachal Pradesh (12)',
  '13': 'Nagaland (13)',
  '14': 'Manipur (14)',
  '15': 'Mizoram (15)',
  '16': 'Tripura (16)',
  '17': 'Meghalaya (17)',
  '18': 'Assam (18)',
  '19': 'West Bengal (19)',
  '20': 'Jharkhand (20)',
  '21': 'Odisha (21)',
  '22': 'Chhattisgarh (22)',
  '23': 'Madhya Pradesh (23)',
  '24': 'Gujarat (24)',
  '26': 'Daman & Diu and Dadra & Nagar Haveli (26)',
  '27': 'Maharashtra (27)',
  '29': 'Karnataka (29)',
  '30': 'Goa (30)',
  '31': 'Lakshadweep (31)',
  '32': 'Kerala (32)',
  '33': 'Tamil Nadu (33)',
  '34': 'Puducherry (34)',
  '35': 'Andaman & Nicobar Islands (35)',
  '36': 'Telangana (36)',
  '37': 'Andhra Pradesh (37)',
  '38': 'Ladakh (38)',
  '97': 'Other Territory (97)',
};

export function getIndianStateFromGstin(gstin) {
  if (!gstin || typeof gstin !== 'string' || gstin.trim().length < 2) {
    return '';
  }
  const prefix = gstin.trim().substring(0, 2);
  return INDIAN_GST_STATES[prefix] || '';
}

