export const SUPPORT_EMAIL = 'gopalgawas2004@gmail.com';

export interface ConsentPurpose {
  id: string;
  title: string;
  description: string;
  required: boolean;
}

export interface ConsentPolicy {
  version: string;
  effectiveDate: string;
  title: string;
  grievanceEmail: string;
  summary: string;
  purposes: ConsentPurpose[];
}

export const DEFAULT_CONSENT_POLICY: ConsentPolicy = {
  version: '2026.1',
  effectiveDate: '2026-12-26',
  title: 'Data Privacy & DPDP Act 2023 Consent Notice',
  grievanceEmail: SUPPORT_EMAIL,
  summary:
    'In accordance with India’s Digital Personal Data Protection (DPDP) Act, 2023, CargoHub collects and processes only the personal and business data necessary to operate your logistics and billing workspace.',
  purposes: [
    {
      id: 'account_auth',
      title: 'Account & License Authentication',
      description:
        'Name, email, username, encrypted password, and license key used solely to authenticate you across Web, Desktop, and Mobile.',
      required: true,
    },
    {
      id: 'cargo_billing',
      title: 'Cargo & GST Billing Documents',
      description:
        'Air Waybills, Sea B/L, EDI messages, invoices, party contacts, and templates stored to generate PDFs and maintain your workspace.',
      required: true,
    },
    {
      id: 'audit_security',
      title: 'Security, IP & Consent Audit Log',
      description:
        'IP address, device platform, and timestamp recorded for security auditing, login protection, and DPDP consent verification.',
      required: true,
    },
  ],
};

export const APP_FEATURES_GUIDE = [
  {
    icon: 'airplane-outline' as const,
    title: 'Air Freight & AWBs',
    description: 'Create, preview, edit, print & share MAWB, HAWB, Manifests, Labels, CSD & IATA DGD.',
  },
  {
    icon: 'boat-outline' as const,
    title: 'Ocean Freight & B/L',
    description: 'Bills of Lading, B/L Manifests, IMO Dangerous Goods & SOLAS VGM declarations.',
  },
  {
    icon: 'flash-outline' as const,
    title: 'eAWB / EDI Messaging',
    description: 'Electronic Cargo-IMP FWB, FHL, XFWB, XFZB, FFR & Hybrid HAWB+FHL documents.',
  },
  {
    icon: 'receipt-outline' as const,
    title: 'GST Tax Invoices & Purchase Bills',
    description: 'Live WYSIWYG template sheet editor, automatic CGST/SGST/IGST calc & PDF export.',
  },
  {
    icon: 'book-outline' as const,
    title: 'Accounting Ledgers (Tally-Style)',
    description: 'Real-time Debit/Credit ledger summaries computed from your synced sales & purchase bills.',
  },
  {
    icon: 'bookmarks-outline' as const,
    title: 'Templates, Items & Directory',
    description: 'Reusable invoice templates, cargo/packaging item presets, company directory & FY series.',
  },
  {
    icon: 'shield-checkmark-outline' as const,
    title: 'Privacy, Masking & Admin Lock',
    description: 'Default masked license key & email, biometric/PIN Admin lock, and versioned DPDP consent.',
  },
  {
    icon: 'apps-outline' as const,
    title: 'Widgets & Quick Actions',
    description: '3 Android home-screen widgets and 4 hold-app-icon shortcuts for instant invoice & AWB creation.',
  },
  {
    icon: 'cloud-done-outline' as const,
    title: 'Real-Time Multi-Portal Sync',
    description: 'Every document, contact & update syncs instantly across Web, Desktop & Mobile apps.',
  },
];
