import React from 'react';
import {
  ActivityIndicator,
  Platform,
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
import { usePrivacyStore } from '../store/privacyStore';
import { maskLicenseKey } from '../utils/masking';
import { getStatusColorKey } from '../constants/cargo';
import { RADII } from '../theme/colors';
import { FONTS } from '../theme/typography';

export function ResponsiveContainer({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.responsiveWrap, style]}>{children}</View>;
}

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
  const { maskEnabled } = usePrivacyStore();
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
        style={({ pressed }) => [baseStyle, pressed && { backgroundColor: colors.cardElevated }]}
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
  const { maskEnabled } = usePrivacyStore();
  let bg = colors.primary;
  let fg = colors.primaryFg;
  let borderColor = 'transparent';

  if (variant === 'secondary') {
    bg = colors.card;
    fg = colors.text;
    borderColor = colors.borderStrong;
  } else if (variant === 'danger') {
    bg = 'transparent';
    fg = colors.danger;
    borderColor = colors.danger + '60';
  } else if (variant === 'success') {
    bg = colors.success;
    fg = '#ffffff';
  } else if (variant === 'ghost') {
    bg = 'transparent';
    fg = colors.text;
  }

  return (
    <TouchableOpacity
      activeOpacity={0.72}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' || variant === 'danger' ? 1 : 0,
          opacity: disabled || loading ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 14 : 15} color={fg} /> : null}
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
  const { maskEnabled } = usePrivacyStore();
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
            Platform.OS === 'web' ? ({ outlineStyle: 'none', width: '100%' } as any) : null,
            props.multiline && styles.inputMultiline,
            style,
          ]}
          {...props}
        />
        {rightElement ? <View style={{ flexShrink: 0, marginLeft: 4 }}>{rightElement}</View> : null}
      </View>
      {error ? <Text style={[styles.inputError, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

export type BadgeTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'muted';

export function Badge({
  label,
  tone = 'muted',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const { colors } = useThemeStore();
  const { maskEnabled } = usePrivacyStore();
  const map: Record<BadgeTone, { bg: string; fg: string }> = {
    primary: { bg: colors.primarySoft, fg: colors.primaryText },
    success: { bg: colors.successSoft, fg: colors.success },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    info: { bg: colors.infoSoft, fg: colors.info },
    purple: { bg: colors.purpleSoft, fg: colors.purple },
    muted: { bg: colors.bgSecondary, fg: colors.textMuted },
  };
  const palette = map[tone];
  return (
    <View style={[styles.badge, { borderColor: palette.fg + '33', backgroundColor: palette.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: palette.fg }]} />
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
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'primary' | 'success' | 'warning' | 'info' | 'purple' | 'danger';
  onPress?: () => void;
}) {
  const { colors } = useThemeStore();
  const { maskEnabled } = usePrivacyStore();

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
      <View style={styles.statTopRow}>
        <Text style={[styles.statLabel, { color: colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
        {icon ? (
          <View style={[styles.statIconWrap, { backgroundColor: toneMap.bg }]}>
            <Ionicons name={icon} size={14} color={toneMap.fg} />
          </View>
        ) : null}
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
  const { maskEnabled } = usePrivacyStore();
  return (
    <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>{title}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} activeOpacity={0.65}>
          <Text style={[styles.sectionAction, { color: colors.text }]}>{actionLabel} →</Text>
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
  const { maskEnabled } = usePrivacyStore();
  return (
    <View style={styles.emptyWrap}>
      <Ionicons name={icon} size={26} color={colors.textMuted} />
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
  const { maskEnabled } = usePrivacyStore();
  const { isOnline, isSyncing, pendingCount, latencyMs, syncAllPortals } = useSyncStore();

  const handlePress = () => {
    if (onPress) onPress();
    else syncAllPortals();
  };

  let dotColor = colors.success;
  let text = latencyMs ? `Synced · ${latencyMs} ms` : 'All portals synced';

  if (isSyncing) {
    dotColor = colors.text;
    text = 'Syncing portals…';
  } else if (!isOnline) {
    dotColor = colors.warning;
    text = pendingCount > 0 ? `Offline · ${pendingCount} queued` : 'Offline · cached data';
  } else if (pendingCount > 0) {
    dotColor = colors.info;
    text = `${pendingCount} pending change(s)`;
  }

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      style={[
        styles.syncBanner,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={styles.syncLeft}>
        {isSyncing ? (
          <ActivityIndicator size="small" color={colors.text} />
        ) : (
          <View style={[styles.syncDot, { backgroundColor: dotColor }]} />
        )}
        <Text style={[styles.syncText, { color: colors.textSecondary }]} numberOfLines={1}>
          {text}
        </Text>
      </View>
      <View style={styles.syncRight}>
        <Text style={[styles.syncAction, { color: colors.textMuted }]}>Sync</Text>
        <Ionicons name="refresh" size={12} color={colors.textMuted} />
      </View>
    </TouchableOpacity>
  );
}

export function HeroBanner({
  eyebrow,
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useThemeStore();
  const { maskEnabled } = usePrivacyStore();
  return (
    <View
      style={[
        styles.heroBanner,
        {
          backgroundColor: colors.bannerBg,
          borderColor: colors.bannerBorder,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={styles.heroEyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.heroTitle}>{title}</Text>
        <Text style={styles.heroSub}>{subtitle}</Text>
      </View>
      {actionLabel && onAction ? (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onAction}
          style={styles.heroBtn}
        >
          <Text style={styles.heroBtnText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function SubscriptionNoticeBanner({
  user,
  onPress,
}: {
  user: any;
  onPress?: () => void;
}) {
  const { colors } = useThemeStore();
  const { maskEnabled } = usePrivacyStore();
  if (!user || user.role === 'ADMIN' || !user.subscriptionExpiresAt) return null;

  const exp = new Date(user.subscriptionExpiresAt);
  const diffDays = Math.ceil((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays > 14) return null;

  const isExpired = diffDays < 0;
  const fg = isExpired ? colors.danger : colors.warning;
  const bg = isExpired ? colors.dangerSoft : colors.warningSoft;
  const dateText = exp.toLocaleDateString('en-GB');

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.syncBanner,
        { backgroundColor: bg, borderColor: fg + '45', alignItems: 'flex-start' },
      ]}
    >
      <Ionicons
        name={isExpired ? 'lock-closed-outline' : 'warning-outline'}
        size={15}
        color={fg}
        style={{ marginTop: 1 }}
      />
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={[styles.syncText, { color: fg, fontFamily: FONTS.bold }]}>
          {isExpired
            ? `Your ${user.subscriptionPlan || 'STARTER'} subscription expired on ${dateText}.`
            : `Your ${user.subscriptionPlan || 'STARTER'} subscription expires in ${diffDays} day(s) (on ${dateText}).`}
        </Text>
        {user.licenseKey ? (
          <Text style={{ color: fg, fontSize: 10.5, fontFamily: FONTS.medium, marginTop: 2 }}>
            License: {maskLicenseKey(user.licenseKey)}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

export function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  const { colors } = useThemeStore();
  const { maskEnabled } = usePrivacyStore();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <View
      style={[
        styles.pageBar,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <Text style={[styles.pageMeta, { color: colors.textMuted }]}>
        Showing <Text style={{ color: colors.text, fontFamily: FONTS.bold }}>{start}–{end}</Text> of{' '}
        {totalItems}
      </Text>
      <View style={styles.pageControls}>
        <TouchableOpacity
          disabled={page <= 1}
          onPress={() => onPageChange(page - 1)}
          style={[
            styles.pageBtn,
            {
              borderColor: colors.borderStrong,
              backgroundColor: colors.bgSecondary,
              opacity: page <= 1 ? 0.4 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-back" size={14} color={colors.text} />
          <Text style={[styles.pageBtnText, { color: colors.text }]}>Prev</Text>
        </TouchableOpacity>
        <Text style={[styles.pageNum, { color: colors.text }]}>
          {page} / {totalPages}
        </Text>
        <TouchableOpacity
          disabled={page >= totalPages}
          onPress={() => onPageChange(page + 1)}
          style={[
            styles.pageBtn,
            {
              borderColor: colors.borderStrong,
              backgroundColor: colors.bgSecondary,
              opacity: page >= totalPages ? 0.4 : 1,
            },
          ]}
        >
          <Text style={[styles.pageBtnText, { color: colors.text }]}>Next</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function LoadingView({ message = 'Loading...' }: { message?: string }) {
  const { colors } = useThemeStore();
  const { maskEnabled } = usePrivacyStore();
  return (
    <View style={[styles.loadingWrap, { backgroundColor: colors.bg }]}>
      <ActivityIndicator size="small" color={colors.text} />
      <Text style={[styles.loadingText, { color: colors.textMuted }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  responsiveWrap: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 760 : undefined,
    alignSelf: 'center',
  },
  card: {
    borderRadius: 6,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#0f1c2b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 4,
  },
  buttonCompact: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 3,
  },
  buttonText: {
    fontFamily: FONTS.semibold,
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
  buttonTextCompact: {
    fontSize: 12,
  },
  inputWrap: {
    marginBottom: 12,
    minWidth: 0,
  },
  inputLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    marginBottom: 5,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 3,
    paddingHorizontal: 10,
    minWidth: 0,
    overflow: 'hidden',
  },
  input: {
    fontFamily: FONTS.regular,
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    paddingVertical: 10,
  },
  inputMultiline: {
    minHeight: 68,
    textAlignVertical: 'top',
  },
  inputError: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginTop: 4,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: RADII.xs,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeDot: {
    width: 5,
    height: 5,
    borderRadius: 2,
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
    paddingVertical: 13,
    paddingHorizontal: 13,
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 6,
  },
  statIconWrap: {
    width: 26,
    height: 26,
    borderRadius: RADII.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    flex: 1,
  },
  statValue: {
    fontFamily: FONTS.bold,
    fontSize: 21,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  statSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 22,
    paddingBottom: 6,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sectionAction: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  syncBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: 12,
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  syncRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  syncAction: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 1,
  },
  syncText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 12,
    shadowColor: '#0f4c75',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  heroEyebrow: {
    fontFamily: FONTS.bold,
    color: '#b8d8ee',
    fontSize: 9.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  heroTitle: {
    fontFamily: FONTS.bold,
    color: '#ffffff',
    fontSize: 16,
    letterSpacing: -0.3,
  },
  heroSub: {
    fontFamily: FONTS.regular,
    color: '#d4e6f4',
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 2,
  },
  heroBtn: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.sm,
  },
  heroBtnText: {
    fontFamily: FONTS.bold,
    color: '#0f4c75',
    fontSize: 12,
  },
  pageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    borderWidth: 1,
    marginTop: 4,
    marginBottom: 14,
  },
  pageMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  pageControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADII.xs,
    borderWidth: 1,
  },
  pageBtnText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
  },
  pageNum: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
});
