import React from 'react';
import {
  ActivityIndicator,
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

export interface AppUpdateModalProps {
  visible: boolean;
  updateAvailable: boolean;
  installing?: boolean;
  downloadProgress?: number;
  installError?: string;
  version: string;
  noticeTitle?: string;
  noticeBody?: string;
  highlights?: string[];
  onUpdate: () => void;
  onDismiss: () => void;
}

export function AppUpdateModal({
  visible,
  updateAvailable,
  installing = false,
  downloadProgress = 0,
  installError = '',
  version,
  noticeTitle,
  noticeBody,
  highlights = [],
  onUpdate,
  onDismiss,
}: AppUpdateModalProps) {
  const { colors } = useThemeStore();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={installing ? undefined : onDismiss}>
        <Pressable
          style={[
            styles.dialog,
            { backgroundColor: colors.card, borderColor: colors.borderStrong },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.topRow}>
            <View
              style={[
                styles.iconBox,
                {
                  backgroundColor: updateAvailable ? colors.primarySoft : colors.infoSoft,
                },
              ]}
            >
              <Ionicons
                name={updateAvailable ? 'cloud-download-outline' : 'megaphone-outline'}
                size={22}
                color={updateAvailable ? colors.primaryText : colors.info}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: updateAvailable ? colors.primaryText : colors.info }]}>
                {updateAvailable ? 'UPDATE AVAILABLE' : 'ANNOUNCEMENT'} · v{version}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>
                {noticeTitle || (updateAvailable ? 'New CargoHub Update Ready' : 'CargoHub Release Notes')}
              </Text>
            </View>
          </View>

          <Text style={[styles.body, { color: colors.textSecondary }]}>
            {noticeBody ||
              (updateAvailable
                ? 'A newer version of CargoHub is ready to install right inside the app.'
                : 'You are running the latest version of CargoHub.')}
          </Text>

          {highlights.length > 0 ? (
            <View
              style={[
                styles.listBox,
                { backgroundColor: colors.bgSecondary, borderColor: colors.border },
              ]}
            >
              {highlights.map((item, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                  <Text style={[styles.bulletText, { color: colors.text }]}>{item}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={[styles.safeBox, { backgroundColor: colors.successSoft, borderColor: colors.success + '44' }]}>
            <Ionicons name="shield-checkmark-outline" size={15} color={colors.success} />
            <Text style={[styles.safeText, { color: colors.success }]}>
              100% Data Safe: your documents, offline queue, PIN, and settings stay completely intact after updating.
            </Text>
          </View>

          {installing && downloadProgress > 0 ? (
            <View style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
                <Text style={{ color: colors.textSecondary, fontFamily: FONTS.semibold, fontSize: 11.5 }}>
                  Downloading update in-app...
                </Text>
                <Text style={{ color: colors.primaryText, fontFamily: FONTS.bold, fontSize: 11.5 }}>
                  {Math.round(downloadProgress * 100)}%
                </Text>
              </View>
              <View style={{ height: 6, backgroundColor: colors.bgSecondary, borderRadius: 2, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                <View
                  style={{
                    height: '100%',
                    width: `${Math.round(downloadProgress * 100)}%`,
                    backgroundColor: colors.primary,
                  }}
                />
              </View>
            </View>
          ) : null}

          {installError ? (
            <Text style={{ color: colors.danger, fontFamily: FONTS.semibold, fontSize: 11.5, marginBottom: 10 }}>
              {installError}
            </Text>
          ) : null}

          <View style={styles.actions}>
            {updateAvailable ? (
              <>
                <TouchableOpacity
                  disabled={installing}
                  onPress={onDismiss}
                  style={[
                    styles.btn,
                    {
                      backgroundColor: colors.bgSecondary,
                      borderColor: colors.borderStrong,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text style={[styles.btnText, { color: colors.text }]}>Later</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={installing}
                  onPress={onUpdate}
                  style={[styles.btn, { backgroundColor: colors.primary, flex: 1.4 }]}
                >
                  {installing ? (
                    <ActivityIndicator size="small" color={colors.primaryFg} />
                  ) : (
                    <>
                      <Ionicons name="download-outline" size={15} color={colors.primaryFg} />
                      <Text style={[styles.btnText, { color: colors.primaryFg }]}>
                        Install Update
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                onPress={onDismiss}
                style={[styles.btn, { backgroundColor: colors.primary, flex: 1 }]}
              >
                <Text style={[styles.btnText, { color: colors.primaryFg }]}>Got It</Text>
              </TouchableOpacity>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 15, 24, 0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RADII.sheet,
    borderWidth: 1,
    padding: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    marginTop: 2,
  },
  body: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 12,
  },
  listBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 10,
    gap: 6,
    marginBottom: 12,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  bulletText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    flex: 1,
    lineHeight: 16,
  },
  safeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
    marginBottom: 14,
  },
  safeText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    lineHeight: 15,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: RADII.md,
  },
  btnText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
  },
});
