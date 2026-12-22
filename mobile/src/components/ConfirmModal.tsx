import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { RADII } from '../theme/colors';
import { FONTS } from '../theme/typography';

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'warning' | 'success';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Custom cross-platform confirmation popup modal.
 * Works identically on Android, iOS, and Expo Web (unlike native Alert.alert).
 */
export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  icon,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { colors } = useThemeStore();

  const tonePalette = {
    primary: { bg: colors.primarySoft, fg: colors.primaryText, btn: colors.primary, btnFg: colors.primaryFg },
    danger: { bg: colors.dangerSoft, fg: colors.danger, btn: colors.danger, btnFg: '#ffffff' },
    warning: { bg: colors.warningSoft, fg: colors.warning, btn: colors.warning, btnFg: '#ffffff' },
    success: { bg: colors.successSoft, fg: colors.success, btn: colors.success, btnFg: '#ffffff' },
  }[tone];

  const defaultIcon: keyof typeof Ionicons.glyphMap =
    icon ||
    (tone === 'danger'
      ? 'trash-outline'
      : tone === 'warning'
      ? 'alert-circle-outline'
      : tone === 'success'
      ? 'checkmark-circle-outline'
      : 'help-circle-outline');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[
            styles.dialog,
            { backgroundColor: colors.card, borderColor: colors.borderStrong },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.topRow}>
            <View style={[styles.iconBox, { backgroundColor: tonePalette.bg }]}>
              <Ionicons name={defaultIcon} size={20} color={tonePalette.fg} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
              <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
            </View>
          </View>

          <View style={[styles.actions, { borderTopColor: colors.border }]}>
            <TouchableOpacity
              disabled={loading}
              onPress={onCancel}
              style={[
                styles.btn,
                {
                  backgroundColor: colors.bgSecondary,
                  borderColor: colors.borderStrong,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.btnText, { color: colors.text }]}>{cancelLabel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={loading}
              onPress={onConfirm}
              style={[
                styles.btn,
                {
                  backgroundColor: tonePalette.btn,
                  opacity: loading ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.btnText, { color: tonePalette.btnFg }]}>
                {loading ? 'Working…' : confirmLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 15, 24, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 380,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    marginBottom: 4,
  },
  message: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
  },
  btn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: RADII.sm,
    minWidth: 88,
    alignItems: 'center',
  },
  btnText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
  },
});
