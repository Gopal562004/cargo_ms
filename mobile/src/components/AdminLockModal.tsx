import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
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

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

export function AdminLockModal({
  visible,
  mode = 'verify',
  title,
  subtitle,
  showBiometric = false,
  onBiometricPress,
  onSuccess,
  onCancel,
  verifyFn,
}: {
  visible: boolean;
  mode?: 'verify' | 'set';
  title?: string;
  subtitle?: string;
  showBiometric?: boolean;
  onBiometricPress?: () => void;
  onSuccess: (pin: string) => void;
  onCancel: () => void;
  verifyFn?: (pin: string) => boolean;
}) {
  const { colors } = useThemeStore();
  const [digits, setDigits] = useState('');
  const [confirmFirst, setConfirmFirst] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setDigits('');
      setConfirmFirst(null);
      setErrorMsg('');
    }
  }, [visible]);

  const triggerShake = (msg: string) => {
    setErrorMsg(msg);
    setDigits('');
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  };

  const handleDigit = (key: (typeof KEYS)[number]) => {
    setErrorMsg('');
    if (key === 'del') {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    if (key === 'bio') {
      if (showBiometric && onBiometricPress) onBiometricPress();
      return;
    }
    if (digits.length >= 4) return;

    const next = digits + key;
    setDigits(next);

    if (next.length === 4) {
      setTimeout(() => {
        if (mode === 'verify') {
          if (!verifyFn || verifyFn(next)) {
            onSuccess(next);
          } else {
            triggerShake('Incorrect PIN. Please try again.');
          }
        } else {
          // Set PIN mode: confirm twice
          if (!confirmFirst) {
            setConfirmFirst(next);
            setDigits('');
          } else if (confirmFirst === next) {
            onSuccess(next);
          } else {
            setConfirmFirst(null);
            triggerShake('PINs did not match. Try again.');
          }
        }
      }, 120);
    }
  };

  const resolvedTitle =
    title ||
    (mode === 'set'
      ? confirmFirst
        ? 'Confirm Admin PIN'
        : 'Set 4-Digit Admin PIN'
      : 'Administration Locked');

  const resolvedSub =
    subtitle ||
    (mode === 'set'
      ? confirmFirst
        ? 'Re-enter your 4-digit PIN to confirm.'
        : 'Create a 4-digit PIN to protect Master Administration.'
      : 'Enter your 4-digit PIN to unlock Master Administration.');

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
          <View style={styles.head}>
            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons
                name={mode === 'set' ? 'keypad-outline' : 'shield-outline'}
                size={22}
                color={colors.primaryText}
              />
            </View>
            <TouchableOpacity onPress={onCancel} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{resolvedTitle}</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>{resolvedSub}</Text>

          {/* PIN Dots */}
          <Animated.View style={[styles.dotsRow, { transform: [{ translateX: shakeAnim }] }]}>
            {[0, 1, 2, 3].map((i) => {
              const filled = i < digits.length;
              return (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    {
                      borderColor: errorMsg
                        ? colors.danger
                        : filled
                        ? colors.primary
                        : colors.borderStrong,
                      backgroundColor: filled
                        ? errorMsg
                          ? colors.danger
                          : colors.primary
                        : 'transparent',
                    },
                  ]}
                />
              );
            })}
          </Animated.View>

          {errorMsg ? (
            <Text style={[styles.errorText, { color: colors.danger }]}>{errorMsg}</Text>
          ) : (
            <View style={{ height: 18 }} />
          )}

          {/* Custom Numeric Keypad */}
          <View style={styles.pad}>
            {KEYS.map((key) => {
              if (key === 'bio') {
                return (
                  <TouchableOpacity
                    key={key}
                    disabled={!showBiometric}
                    onPress={() => handleDigit(key)}
                    style={[
                      styles.key,
                      {
                        backgroundColor: showBiometric ? colors.primarySoft : 'transparent',
                        borderColor: showBiometric ? colors.primary + '44' : 'transparent',
                      },
                    ]}
                  >
                    {showBiometric ? (
                      <Ionicons name="finger-print" size={24} color={colors.primaryText} />
                    ) : null}
                  </TouchableOpacity>
                );
              }
              if (key === 'del') {
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => handleDigit(key)}
                    style={[styles.key, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
                  >
                    <Ionicons name="backspace-outline" size={22} color={colors.text} />
                  </TouchableOpacity>
                );
              }
              return (
                <TouchableOpacity
                  key={key}
                  activeOpacity={0.7}
                  onPress={() => handleDigit(key)}
                  style={[
                    styles.key,
                    { backgroundColor: colors.cardElevated, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.keyText, { color: colors.text }]}>{key}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity onPress={onCancel} style={styles.cancelLink}>
            <Text style={[styles.cancelText, { color: colors.textMuted }]}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 15, 24, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 340,
    borderRadius: RADII.sheet,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
  },
  head: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    position: 'absolute',
    right: 0,
    top: 0,
    padding: 4,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 16.5,
    textAlign: 'center',
  },
  sub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 17,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 18,
    marginBottom: 8,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  errorText: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    height: 18,
  },
  pad: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginTop: 8,
  },
  key: {
    width: '31%',
    height: 50,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontFamily: FONTS.bold,
    fontSize: 19,
  },
  cancelLink: {
    marginTop: 14,
    paddingVertical: 4,
  },
  cancelText: {
    fontFamily: FONTS.semibold,
    fontSize: 12.5,
  },
});
