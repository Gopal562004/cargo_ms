import { Platform } from 'react-native';
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import { ConsentPolicy, DEFAULT_CONSENT_POLICY } from '../constants/policy';

const CONSENT_RECEIPT_KEY = 'cargoms_dpdp_consent_receipt_v1';

export interface ConsentReceipt {
  ticketId: string;
  consentVersion: string;
  purposes: string[];
  reason: string;
  ipAddress?: string | null;
  platform: string;
  acceptedAt: string;
  syncedToServer: boolean;
  userId?: string | null;
}

function generateTicketId(): string {
  const yr = new Date().getFullYear();
  const seg = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CONSENT-${yr}-${seg()}-${seg()}`;
}

interface ConsentState {
  hydrated: boolean;
  policy: ConsentPolicy;
  receipt: ConsentReceipt | null;
  pendingTicketId: string;
  needsConsent: boolean;
  submitting: boolean;
  reviewOpen: boolean;
  setReviewOpen: (open: boolean) => void;
  initConsent: () => Promise<void>;
  acceptConsent: (purposes: string[], userId?: string | null) => Promise<ConsentReceipt>;
  syncReceiptWithUser: (userId: string) => Promise<void>;
}

export const useConsentStore = create<ConsentState>((set, get) => ({
  hydrated: false,
  policy: DEFAULT_CONSENT_POLICY,
  receipt: null,
  pendingTicketId: generateTicketId(),
  needsConsent: false,
  submitting: false,
  reviewOpen: false,

  setReviewOpen: (open) => set({ reviewOpen: open }),

  initConsent: async () => {
    let policy = DEFAULT_CONSENT_POLICY;
    let receipt: ConsentReceipt | null = null;

    try {
      const raw = await AsyncStorage.getItem(CONSENT_RECEIPT_KEY);
      if (raw) receipt = JSON.parse(raw);
    } catch {}

    // Fetch live active consent policy version from server (safe fallback offline)
    try {
      const res: any = await Promise.race([
        api.get('/auth/consent-policy'),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
      ]);
      const remote = res?.data?.policy;
      if (remote?.version && Array.isArray(remote?.purposes)) {
        policy = remote;
      }
    } catch {}

    const needsConsent = !receipt || receipt.consentVersion !== policy.version;

    set({
      hydrated: true,
      policy,
      receipt,
      needsConsent,
      pendingTicketId: needsConsent ? generateTicketId() : receipt?.ticketId || generateTicketId(),
    });

    // Retry syncing previously offline consent receipt
    if (receipt && !receipt.syncedToServer) {
      try {
        const res: any = await api.post('/auth/consent', {
          ticketId: receipt.ticketId,
          consentVersion: receipt.consentVersion,
          purposes: receipt.purposes,
          reason: receipt.reason,
          platform: receipt.platform,
          userId: receipt.userId || undefined,
        });
        const serverReceipt = res?.data?.receipt;
        const updated: ConsentReceipt = {
          ...receipt,
          ipAddress: serverReceipt?.ipAddress || receipt.ipAddress || null,
          acceptedAt: serverReceipt?.acceptedAt || receipt.acceptedAt,
          syncedToServer: true,
        };
        await AsyncStorage.setItem(CONSENT_RECEIPT_KEY, JSON.stringify(updated));
        set({ receipt: updated });
      } catch {}
    }
  },

  acceptConsent: async (purposes, userId) => {
    set({ submitting: true });
    const { policy, pendingTicketId, receipt: prevReceipt } = get();
    const reason = prevReceipt ? 'POLICY_UPDATE' : 'INITIAL_ACCEPTANCE';
    const localReceipt: ConsentReceipt = {
      ticketId: pendingTicketId,
      consentVersion: policy.version,
      purposes,
      reason,
      platform: Platform.OS,
      acceptedAt: new Date().toISOString(),
      syncedToServer: false,
      userId: userId || null,
    };

    try {
      const res: any = await api.post('/auth/consent', {
        ticketId: localReceipt.ticketId,
        consentVersion: localReceipt.consentVersion,
        purposes: localReceipt.purposes,
        reason,
        platform: localReceipt.platform,
        userId: userId || undefined,
      });
      const serverReceipt = res?.data?.receipt;
      localReceipt.ipAddress = serverReceipt?.ipAddress || null;
      localReceipt.acceptedAt = serverReceipt?.acceptedAt || localReceipt.acceptedAt;
      localReceipt.syncedToServer = true;
    } catch {
      // Save offline & retry automatically on next app start
    }

    await AsyncStorage.setItem(CONSENT_RECEIPT_KEY, JSON.stringify(localReceipt));
    set({
      receipt: localReceipt,
      needsConsent: false,
      reviewOpen: false,
      submitting: false,
    });
    return localReceipt;
  },

  syncReceiptWithUser: async (userId) => {
    const { receipt } = get();
    if (!receipt || !userId || receipt.userId === userId) return;
    const updated: ConsentReceipt = { ...receipt, userId };
    try {
      const res: any = await api.post('/auth/consent', {
        ticketId: updated.ticketId,
        consentVersion: updated.consentVersion,
        purposes: updated.purposes,
        reason: updated.reason,
        platform: updated.platform,
        userId,
      });
      const serverReceipt = res?.data?.receipt;
      updated.ipAddress = serverReceipt?.ipAddress || updated.ipAddress || null;
      updated.syncedToServer = true;
    } catch {}
    await AsyncStorage.setItem(CONSENT_RECEIPT_KEY, JSON.stringify(updated));
    set({ receipt: updated });
  },
}));
