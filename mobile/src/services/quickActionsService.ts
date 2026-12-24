import { Platform } from 'react-native';

export type QuickActionId = 'new_invoice' | 'new_mawb' | 'billing' | 'documents';

/**
 * Registers app-icon long-press shortcuts (Quick Actions) on Android & iOS.
 * Safely no-ops on Web.
 */
export async function setupQuickActions(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const QuickActions = await import('expo-quick-actions');
    await QuickActions.setItems([
      {
        id: 'new_invoice',
        title: 'New Tax Invoice',
        subtitle: 'Open invoice template form',
        icon: Platform.OS === 'ios' ? 'symbol:doc.badge.plus' : undefined,
        params: { route: 'new_invoice' },
      },
      {
        id: 'new_mawb',
        title: 'New Air Waybill',
        subtitle: 'Create Master AWB',
        icon: Platform.OS === 'ios' ? 'symbol:airplane' : undefined,
        params: { route: 'new_mawb' },
      },
      {
        id: 'billing',
        title: 'Billing Hub',
        subtitle: 'Sales, purchases & GST',
        icon: Platform.OS === 'ios' ? 'symbol:indianrupeesign.circle' : undefined,
        params: { route: 'billing' },
      },
      {
        id: 'documents',
        title: 'All Documents',
        subtitle: 'Search & view docs',
        icon: Platform.OS === 'ios' ? 'symbol:folder' : undefined,
        params: { route: 'documents' },
      },
    ]);
  } catch {
    // Graceful no-op inside Expo Go if native module unavailable
  }
}
