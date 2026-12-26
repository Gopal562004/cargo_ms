import React, { useState } from 'react';
import {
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
import { useAuthStore } from '../store/authStore';
import { APP_FEATURES_GUIDE, SUPPORT_EMAIL } from '../constants/policy';
import { RADII } from '../theme/colors';
import { FONTS } from '../theme/typography';
import { Button } from './ui';

/**
 * Shown immediately for newly created / unassigned accounts with NO active plan or services.
 * Prevents access to restricted cargo documents until activated by the administrator.
 */
export function AccessRequiredModal({ visible }: { visible: boolean }) {
  const { colors } = useThemeStore();
  const { user, checkAuth, logout } = useAuthStore();
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = () => {
    try {
      if (Platform.OS === 'web' && navigator?.clipboard) {
        navigator.clipboard.writeText(SUPPORT_EMAIL);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleEmailSupport = () => {
    const subject = encodeURIComponent(`CargoHub Access Request - ${user?.name || user?.email || 'New User'}`);
    const body = encodeURIComponent(
      `Hi Gopal,\n\nI just created a CargoHub account and would like to purchase/activate access.\n\nName: ${user?.name || ''}\nEmail: ${user?.email || ''}\nCompany: ${user?.company || ''}\n\nThank you.`
    );
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`);
  };

  const handleCheckAgain = async () => {
    setChecking(true);
    try {
      await checkAuth();
    } finally {
      setChecking(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: colors.card, borderColor: colors.borderStrong }]}>
          <View style={[styles.header, { backgroundColor: colors.bannerBg }]}>
            <View style={styles.lockCircle}>
              <Ionicons name="lock-closed" size={22} color="#ffffff" />
            </View>
            <Text style={styles.headerTitle}>Subscription Required</Text>
            <Text style={styles.headerSub}>
              Your account is created, but no document modules are activated yet. Purchase a plan or contact the administrator for access.
            </Text>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            {/* Contact Card */}
            <View style={[styles.contactCard, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
              <Text style={[styles.contactLabel, { color: colors.textMuted }]}>
                CONTACT FOR ACCESS & PLANS
              </Text>
              <Text style={[styles.contactEmail, { color: colors.primaryText }]} selectable>
                {SUPPORT_EMAIL}
              </Text>
              <View style={styles.contactBtns}>
                <Button
                  title="Send Email"
                  icon="mail-outline"
                  compact
                  onPress={handleEmailSupport}
                  style={{ flex: 1 }}
                />
                <Button
                  title={copied ? 'Copied!' : 'Copy'}
                  icon={copied ? 'checkmark-outline' : 'copy-outline'}
                  variant="secondary"
                  compact
                  onPress={handleCopyEmail}
                  style={{ flex: 0.7 }}
                />
              </View>
            </View>

            <Text style={[styles.listTitle, { color: colors.textMuted }]}>
              INCLUDED IN CARGOHUB PLANS
            </Text>

            {APP_FEATURES_GUIDE.slice(0, 6).map((feat) => (
              <View
                key={feat.title}
                style={[styles.featRow, { borderBottomColor: colors.border }]}
              >
                <View style={[styles.featIcon, { backgroundColor: colors.bgSecondary }]}>
                  <Ionicons name={feat.icon} size={15} color={colors.primaryText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.featTitle, { color: colors.text }]}>{feat.title}</Text>
                  <Text style={[styles.featDesc, { color: colors.textMuted }]}>
                    {feat.description}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Button
              title={checking ? 'Checking…' : 'Check Access'}
              icon="refresh-outline"
              variant="secondary"
              compact
              loading={checking}
              onPress={handleCheckAgain}
              style={{ flex: 1 }}
            />
            <Button
              title="Sign Out"
              icon="log-out-outline"
              variant="danger"
              compact
              onPress={() => logout()}
              style={{ flex: 0.85 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 15, 24, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    padding: 18,
    alignItems: 'center',
  },
  lockCircle: {
    width: 46,
    height: 46,
    borderRadius: RADII.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  headerTitle: {
    fontFamily: FONTS.extrabold,
    color: '#ffffff',
    fontSize: 18,
    marginBottom: 4,
  },
  headerSub: {
    fontFamily: FONTS.regular,
    color: '#d4e6f4',
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 14,
  },
  contactCard: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 12,
    marginBottom: 14,
  },
  contactLabel: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.7,
  },
  contactEmail: {
    fontFamily: FONTS.extrabold,
    fontSize: 14.5,
    marginTop: 2,
    marginBottom: 10,
  },
  contactBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  listTitle: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  featRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  featIcon: {
    width: 30,
    height: 30,
    borderRadius: RADII.xs,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  featTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
  },
  featDesc: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 1,
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
