import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { useConsentStore } from '../store/consentStore';
import { useAuthStore } from '../store/authStore';
import { FONTS } from '../theme/typography';
import { Button } from './ui';

/**
 * Executive, sharp-cornered DPDP Act 2023 Consent Notice.
 * Styled like an official statutory compliance document (2px–4px radii, hairline grid).
 */
export function ConsentModal({
  visible,
  readOnly = false,
  onClose,
}: {
  visible: boolean;
  readOnly?: boolean;
  onClose?: () => void;
}) {
  const { colors, mode } = useThemeStore();
  const isDark = mode === 'dark';
  const { user } = useAuthStore();
  const { policy, receipt, submitting, acceptConsent } = useConsentStore();

  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [declinedNote, setDeclinedNote] = useState(false);

  useEffect(() => {
    if (visible && !readOnly) {
      setCheckedIds([]);
      setDeclinedNote(false);
    }
  }, [visible, readOnly]);

  const togglePurpose = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (checkedIds.length === policy.purposes.length) {
      setCheckedIds([]);
    } else {
      setCheckedIds(policy.purposes.map((p) => p.id));
    }
  };

  const requiredIds = policy.purposes.filter((p) => p.required).map((p) => p.id);
  const allRequiredAccepted = requiredIds.every((id) => checkedIds.includes(id));

  const handleConfirm = async () => {
    if (!allRequiredAccepted) return;
    await acceptConsent(checkedIds, user?.id || null);
    onClose?.();
  };

  const handleDecline = () => {
    setDeclinedNote(true);
    if (Platform.OS === 'android') {
      setTimeout(() => BackHandler.exitApp(), 600);
    }
  };

  const isUpdate = Boolean(receipt && receipt.consentVersion !== policy.version);
  const acceptedCount = readOnly
    ? receipt?.purposes?.length || 0
    : checkedIds.length;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (readOnly) onClose?.();
      }}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialog,
            { backgroundColor: colors.card, borderColor: colors.borderStrong },
          ]}
        >
          {/* Formal Maritime Top Band */}
          <View
            style={[
              styles.topBand,
              { backgroundColor: isDark ? '#0e2436' : '#0f4c75' },
            ]}
          >
            <View style={styles.topBandRow}>
              <View style={styles.eyebrowRow}>
                <Ionicons name="shield-checkmark" size={14} color="#7dd3fc" />
                <Text style={styles.eyebrow}>DPDP ACT 2023 · STATUTORY NOTICE</Text>
              </View>
              {readOnly && onClose ? (
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <Ionicons name="close" size={18} color="#ffffff" />
                </TouchableOpacity>
              ) : (
                <View style={styles.verStamp}>
                  <Text style={styles.verStampText}>v{policy.version}</Text>
                </View>
              )}
            </View>
            <Text style={styles.title}>{policy.title}</Text>
          </View>

          {/* Show metadata strip only when viewing a saved receipt (Settings → Security) */}
          {readOnly && receipt ? (
            <View style={[styles.metaStrip, { borderBottomColor: colors.border, backgroundColor: colors.bgSecondary }]}>
              <View style={[styles.metaCell, { flex: 1.5, borderRightColor: colors.border, borderRightWidth: 1 }]}>
                <Text style={[styles.metaKey, { color: colors.textMuted }]}>RECEIPT ID</Text>
                <Text style={[styles.metaVal, { color: colors.primaryText }]} numberOfLines={1} selectable>
                  {receipt.ticketId}
                </Text>
              </View>
              <View style={[styles.metaCell, { flex: 0.9, borderRightColor: colors.border, borderRightWidth: 1 }]}>
                <Text style={[styles.metaKey, { color: colors.textMuted }]}>VERSION</Text>
                <Text style={[styles.metaVal, { color: colors.text }]} numberOfLines={1}>
                  v{receipt.consentVersion}
                </Text>
              </View>
              <View style={[styles.metaCell, { flex: 0.7 }]}>
                <Text style={[styles.metaKey, { color: colors.textMuted }]}>STATUS</Text>
                <Text style={[styles.metaVal, { color: colors.success }]}>
                  ACCEPTED
                </Text>
              </View>
            </View>
          ) : null}

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            {isUpdate ? (
              <View
                style={[
                  styles.alertBar,
                  { backgroundColor: colors.warningSoft, borderColor: colors.warning + '55' },
                ]}
              >
                <Ionicons name="refresh-circle-outline" size={16} color={colors.warning} />
                <Text style={[styles.alertText, { color: colors.warning }]}>
                  Notice updated from v{receipt?.consentVersion} to v{policy.version}. Please review and confirm again.
                </Text>
              </View>
            ) : null}

            {readOnly && receipt ? (
              <View
                style={[
                  styles.receiptBar,
                  { backgroundColor: colors.successSoft, borderColor: colors.success + '45' },
                ]}
              >
                <Ionicons name="checkmark-circle" size={15} color={colors.success} />
                <Text style={[styles.receiptText, { color: colors.success }]}>
                  Accepted {new Date(receipt.acceptedAt).toLocaleString()}
                  {receipt.ipAddress ? ` · IP ${receipt.ipAddress}` : ''}
                </Text>
              </View>
            ) : null}

            <Text style={[styles.summary, { color: colors.textSecondary }]}>
              {policy.summary}
            </Text>

            {/* Section Header + Progress */}
            <View style={[styles.sectionHead, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sectionLabel, { color: colors.text }]}>
                CONSENT ITEMS ({acceptedCount}/{policy.purposes.length})
              </Text>
              {!readOnly ? (
                <TouchableOpacity onPress={toggleAll}>
                  <Text style={[styles.selectAllText, { color: colors.primaryText }]}>
                    {checkedIds.length === policy.purposes.length ? 'Clear all' : 'Accept all'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Sharp Hairline-Bordered Itemized Table */}
            <View style={[styles.purposeTable, { borderColor: colors.border }]}>
              {policy.purposes.map((purpose, idx) => {
                const checked = readOnly
                  ? Boolean(receipt?.purposes?.includes(purpose.id))
                  : checkedIds.includes(purpose.id);
                const isLast = idx === policy.purposes.length - 1;
                return (
                  <TouchableOpacity
                    key={purpose.id}
                    disabled={readOnly}
                    activeOpacity={0.72}
                    onPress={() => togglePurpose(purpose.id)}
                    style={[
                      styles.purposeRow,
                      {
                        backgroundColor: checked ? colors.primarySoft : colors.card,
                        borderBottomColor: colors.border,
                        borderBottomWidth: isLast ? 0 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          borderColor: checked ? colors.primary : colors.borderStrong,
                          backgroundColor: checked ? colors.primary : colors.inputBg,
                        },
                      ]}
                    >
                      {checked ? (
                        <Ionicons name="checkmark" size={12} color={colors.primaryFg} />
                      ) : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.purposeTitleRow}>
                        <Text style={[styles.purposeNum, { color: colors.primaryText }]}>
                          0{idx + 1}
                        </Text>
                        <Text style={[styles.purposeTitle, { color: colors.text }]}>
                          {purpose.title}
                          {purpose.required ? <Text style={{ color: colors.danger }}> *</Text> : null}
                        </Text>
                      </View>
                      <Text style={[styles.purposeDesc, { color: colors.textMuted }]}>
                        {purpose.description}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Statutory Rights & Grievance Block */}
            <View
              style={[
                styles.rightsBox,
                { backgroundColor: colors.bgSecondary, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.rightsTitle, { color: colors.text }]}>
                DATA PRINCIPAL RIGHTS & GRIEVANCE
              </Text>
              <Text style={[styles.rightsText, { color: colors.textMuted }]}>
                You may request access, correction, erasure, or withdraw consent at any time. Any future change in data processing or features triggers a fresh consent request.
              </Text>
              <TouchableOpacity
                onPress={() =>
                  Linking.openURL(
                    `mailto:${policy.grievanceEmail}?subject=CargoHub%20DPDP%20Privacy%20Request`
                  )
                }
                style={[styles.contactBtn, { borderColor: colors.borderStrong, backgroundColor: colors.card }]}
              >
                <Ionicons name="mail-outline" size={13} color={colors.primaryText} />
                <Text style={[styles.contactText, { color: colors.primaryText }]}>
                  {policy.grievanceEmail}
                </Text>
                <Ionicons name="open-outline" size={12} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {declinedNote ? (
              <Text style={[styles.declineNote, { color: colors.danger }]}>
                Explicit consent is required to continue using CargoHub.
              </Text>
            ) : null}
          </ScrollView>

          {/* Sharp Footer Actions */}
          <View
            style={[
              styles.footer,
              { borderTopColor: colors.border, backgroundColor: colors.bgSecondary },
            ]}
          >
            {readOnly ? (
              <Button
                title="Close Notice"
                variant="secondary"
                compact
                onPress={() => onClose?.()}
                style={{ flex: 1, borderRadius: 3 }}
              />
            ) : (
              <>
                <Button
                  title="Decline"
                  variant="secondary"
                  compact
                  onPress={handleDecline}
                  style={{ flex: 0.72, borderRadius: 3 }}
                />
                <Button
                  title={submitting ? 'Recording…' : 'Confirm & Accept'}
                  icon="checkmark-sharp"
                  compact
                  loading={submitting}
                  disabled={!allRequiredAccepted}
                  onPress={handleConfirm}
                  style={{ flex: 1.5, borderRadius: 3 }}
                />
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 12, 20, 0.76)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    borderRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
  },
  topBand: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
  },
  topBandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: '#bae6fd',
    letterSpacing: 0.9,
  },
  verStamp: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  verStampText: {
    fontFamily: FONTS.bold,
    color: '#ffffff',
    fontSize: 10,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.extrabold,
    color: '#ffffff',
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  metaStrip: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  metaCell: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  metaKey: {
    fontFamily: FONTS.bold,
    fontSize: 8.5,
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  metaVal: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    padding: 15,
    paddingBottom: 16,
  },
  alertBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: 2,
    borderWidth: 1,
    marginBottom: 10,
  },
  alertText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    flex: 1,
    lineHeight: 15,
  },
  receiptBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 9,
    borderRadius: 2,
    borderWidth: 1,
    marginBottom: 10,
  },
  receiptText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    flex: 1,
  },
  summary: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 17.5,
    marginBottom: 14,
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 6,
    borderBottomWidth: 1,
    marginBottom: 8,
  },
  sectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  selectAllText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  purposeTable: {
    borderWidth: 1,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  purposeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  purposeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  purposeNum: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  purposeTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    flex: 1,
  },
  purposeDesc: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 15.5,
    marginTop: 3,
  },
  rightsBox: {
    borderWidth: 1,
    borderRadius: 3,
    padding: 11,
  },
  rightsTitle: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  rightsText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 15.5,
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginTop: 8,
  },
  contactText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  declineNote: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    marginTop: 9,
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
  },
});
