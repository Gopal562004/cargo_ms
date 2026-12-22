import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { useSyncStore } from '../store/syncStore';
import { getStatusColorKey } from '../constants/cargo';

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const { colors } = useThemeStore();
  const baseStyle = [
    styles.card,
    {
      backgroundColor: colors.card,
      borderColor: colors.border,
    },
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [baseStyle, pressed && { opacity: 0.85 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={baseStyle}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  compact = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useThemeStore();
  let bg = colors.primary;
  let fg = '#ffffff';
  let borderColor = 'transparent';

  if (variant === 'secondary') {
    bg = colors.cardElevated;
    fg = colors.text;
    borderColor = colors.borderStrong;
  } else if (variant === 'danger') {
    bg = colors.danger;
    fg = '#ffffff';
  } else if (variant === 'success') {
    bg = colors.success;
    fg = '#ffffff';
  } else if (variant === 'ghost') {
    bg = 'transparent';
    fg = colors.primaryText;
  }

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: disabled || loading ? 0.55 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 15 : 17} color={fg} /> : null}
          <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: fg }]}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

export function Input({
  label,
  error,
  rightElement,
  style,
  containerStyle,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string;
  rightElement?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useThemeStore();
  return (
    <View style={[styles.inputWrap, containerStyle]}>
      {label ? (
        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: colors.inputBg,
            borderColor: error ? colors.danger : colors.borderStrong,
          },
        ]}
      >
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            { color: colors.text },
            props.multiline && styles.inputMultiline,
            style,
          ]}
          {...props}
        />
        {rightElement}
      </View>
      {error ? <Text style={[styles.inputError, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

export type BadgeTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'muted';

export function Badge({
  label,
  tone = 'primary',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const { colors } = useThemeStore();
  const map: Record<BadgeTone, { bg: string; fg: string }> = {
    primary: { bg: colors.primarySoft, fg: colors.primaryText },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    info: { bg: colors.infoSoft, fg: colors.info },
    purple: { bg: colors.purpleSoft, fg: colors.purple },
    muted: { bg: colors.cardElevated, fg: colors.textMuted },
  };
  const palette = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function StatusPill({ status }: { status?: string }) {
  const label = (status || 'DRAFT').replace(/_/g, ' ');
  return <Badge label={label} tone={getStatusColorKey(status)} />;
}

export function StatCard({
  label,
  value,
  subValue,
  icon,
  tone = 'primary',
  onPress,
}: {
  label: string;
  value: string | number;
  subValue?: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: 'primary' | 'success' | 'warning' | 'info' | 'purple' | 'danger';
  onPress?: () => void;
}) {
  const { colors } = useThemeStore();
  const toneMap = {
    primary: { bg: colors.primarySoft, fg: colors.primaryText },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    info: { bg: colors.infoSoft, fg: colors.info },
    purple: { bg: colors.purpleSoft, fg: colors.purple },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
  }[tone];

  return (
    <Card onPress={onPress} style={styles.statCard}>
      <View style={styles.statTop}>
        <Text style={[styles.statLabel, { color: colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.statIcon, { backgroundColor: toneMap.bg }]}>
          <Ionicons name={icon} size={16} color={toneMap.fg} />
        </View>
      </View>
      <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      {subValue ? (
        <Text style={[styles.statSub, { color: colors.textMuted }]} numberOfLines={1}>
          {subValue}
        </Text>
      ) : null}
    </Card>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useThemeStore();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction}>
          <Text style={[styles.sectionAction, { color: colors.primaryText }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon = 'document-outline',
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useThemeStore();
  return (
    <View style={styles.emptyWrap}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.cardElevated }]}>
        <Ionicons name={icon} size={28} color={colors.textMuted} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {description ? (
        <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>{description}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} compact style={{ marginTop: 14 }} />
      ) : null}
    </View>
  );
}

export function SyncStatusBanner({ onPress }: { onPress?: () => void }) {
  const { colors } = useThemeStore();
  const { isOnline, isSyncing, pendingCount, syncAllPortals } = useSyncStore();

  const handlePress = () => {
    if (onPress) onPress();
    else syncAllPortals();
  };

  let dotColor = colors.success;
  let text = 'All Portals Synced';
  let bg = colors.successSoft;

  if (isSyncing) {
    dotColor = colors.primary;
    text = 'Syncing with portals...';
    bg = colors.primarySoft;
  } else if (!isOnline) {
    dotColor = colors.warning;
    text = pendingCount > 0 ? `Offline • ${pendingCount} queued` : 'Offline Mode (Cached)';
    bg = colors.warningSoft;
  } else if (pendingCount > 0) {
    dotColor = colors.info;
    text = `${pendingCount} change(s) ready to sync`;
    bg = colors.infoSoft;
  }

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      style={[styles.syncBanner, { backgroundColor: bg }]}
    >
      <View style={styles.syncLeft}>
        {isSyncing ? (
          <ActivityIndicator size="small" color={dotColor} />
        ) : (
          <View style={[styles.syncDot, { backgroundColor: dotColor }]} />
        )}
        <Text style={[styles.syncText, { color: dotColor }]}>{text}</Text>
      </View>
      <Ionicons name="sync" size={14} color={dotColor} />
    </TouchableOpacity>
  );
}

export function LoadingView({ message = 'Loading...' }: { message?: string }) {
  const { colors } = useThemeStore();
  return (
    <View style={[styles.loadingWrap, { backgroundColor: colors.bg }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.loadingText, { color: colors.textMuted }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  buttonCompact: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  buttonTextCompact: {
    fontSize: 13,
  },
  inputWrap: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 11,
  },
  inputMultiline: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  inputError: {
    fontSize: 11,
    marginTop: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    flex: 1,
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statSub: {
    fontSize: 11,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 18,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 12,
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  syncText: {
    fontSize: 12,
    fontWeight: '700',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
