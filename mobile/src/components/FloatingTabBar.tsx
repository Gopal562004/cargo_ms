import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/authStore';
import { hasServiceAccess } from '../constants/permissions';
import { FONTS } from '../theme/typography';
import { RADII } from '../theme/colors';

type QuickCreateItem = {
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  colorKey: 'info' | 'success' | 'purple' | 'accent' | 'warning' | 'danger';
  allowed: boolean;
  onPress: () => void;
};

function DockTabButton({
  focused,
  label,
  icon,
  accessibilityLabel,
  colors,
  onPress,
  onLongPress,
}: {
  focused: boolean;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  accessibilityLabel?: string;
  colors: ReturnType<typeof useThemeStore.getState>['colors'];
  onPress: () => void;
  onLongPress: () => void;
}) {
  const focusAnim = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(focusAnim, {
      toValue: focused ? 1 : 0,
      damping: 18,
      stiffness: 240,
      mass: 0.7,
      useNativeDriver: true,
    }).start();
  }, [focused, focusAnim]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.9,
      damping: 20,
      stiffness: 350,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      damping: 16,
      stiffness: 280,
      useNativeDriver: true,
    }).start();
  };

  const iconTranslateY = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -1],
  });

  const indicatorScaleX = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1],
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={focused ? { selected: true } : {}}
      accessibilityLabel={accessibilityLabel || label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.tabBtn}
    >
      <Animated.View
        style={[
          styles.tabInner,
          { transform: [{ scale: pressScale }] },
        ]}
      >
        <Animated.View
          style={[
            styles.activeBg,
            {
              backgroundColor: colors.primarySoft,
              opacity: focusAnim,
              transform: [{ scale: focusAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
            },
          ]}
        />
        <Animated.View style={[styles.iconSlot, { transform: [{ translateY: iconTranslateY }] }]}>
          <Ionicons
            name={icon}
            size={19}
            color={focused ? colors.primaryText : colors.textMuted}
          />
        </Animated.View>
        <Text
          numberOfLines={1}
          style={[
            styles.tabLabel,
            {
              color: focused ? colors.primaryText : colors.textMuted,
              fontFamily: focused ? FONTS.bold : FONTS.medium,
            },
          ]}
        >
          {label}
        </Text>
        <Animated.View
          style={[
            styles.activeBar,
            {
              backgroundColor: colors.primary,
              opacity: focusAnim,
              transform: [{ scaleX: indicatorScaleX }],
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors, mode } = useThemeStore();
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();

  const [menuOpen, setMenuOpen] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const menuOpenRef = useRef(false);
  menuOpenRef.current = menuOpen;

  const backdropAnim = useRef(new Animated.Value(0)).current;
  const sheetAnim = useRef(new Animated.Value(0)).current;
  const plusRotate = useRef(new Animated.Value(0)).current;
  const fabScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    backdropAnim.stopAnimation();
    sheetAnim.stopAnimation();
    plusRotate.stopAnimation();

    // Rotate the '+' button independently so it never delays modal dismissal
    Animated.spring(plusRotate, {
      toValue: menuOpen ? 1 : 0,
      damping: 18,
      stiffness: 300,
      useNativeDriver: true,
    }).start();

    if (menuOpen) {
      setModalVisible(true);
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.spring(sheetAnim, {
          toValue: 1,
          damping: 24,
          stiffness: 300,
          mass: 0.8,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(sheetAnim, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start(() => {
        if (!menuOpenRef.current) setModalVisible(false);
      });
    }
  }, [menuOpen, backdropAnim, sheetAnim, plusRotate]);

  const closeAndRun = (fn: () => void) => {
    setMenuOpen(false);
    setTimeout(fn, 130);
  };

  const allQuickItems: QuickCreateItem[] = [
    {
      label: 'Air Waybill',
      subtitle: 'MAWB / HAWB',
      icon: 'airplane-outline',
      colorKey: 'info',
      allowed: hasServiceAccess(user, 'AIR_FREIGHT'),
      onPress: () =>
        navigation.navigate('DocumentDetail', {
          mode: 'create',
          documentType: 'MAWB',
          category: 'AIR_FREIGHT',
        }),
    },
    {
      label: 'Tax Invoice',
      subtitle: 'Sales GST Bill',
      icon: 'receipt-outline',
      colorKey: 'success',
      allowed: hasServiceAccess(user, 'SALES_BILLING'),
      onPress: () =>
        navigation.navigate('DocumentDetail', {
          mode: 'create',
          documentType: 'TAX_INVOICE',
          category: 'OTHER',
          invoiceKind: 'SALES',
        }),
    },
    {
      label: 'Purchase Bill',
      subtitle: 'Vendor Expense',
      icon: 'bag-handle-outline',
      colorKey: 'purple',
      allowed: hasServiceAccess(user, 'PURCHASE_BILLS'),
      onPress: () =>
        navigation.navigate('DocumentDetail', {
          mode: 'create',
          documentType: 'TAX_INVOICE',
          category: 'OTHER',
          invoiceKind: 'PURCHASE',
        }),
    },
    {
      label: 'Bill of Lading',
      subtitle: 'Sea Freight B/L',
      icon: 'boat-outline',
      colorKey: 'accent',
      allowed: hasServiceAccess(user, 'SEA_FREIGHT'),
      onPress: () =>
        navigation.navigate('DocumentDetail', {
          mode: 'create',
          documentType: 'BILL_OF_LADING',
          category: 'SEA_FREIGHT',
        }),
    },
    {
      label: 'Dangerous Goods',
      subtitle: 'IATA / IMO DGD',
      icon: 'warning-outline',
      colorKey: 'danger',
      allowed: hasServiceAccess(user, ['AIR_FREIGHT', 'SEA_FREIGHT']),
      onPress: () =>
        navigation.navigate('DocumentDetail', {
          mode: 'create',
          documentType: 'DGD',
          category: 'AIR_FREIGHT',
        }),
    },
    {
      label: 'All Templates',
      subtitle: 'Browse Doc Types',
      icon: 'layers-outline',
      colorKey: 'warning',
      allowed: true,
      onPress: () => navigation.navigate('NewDocument'),
    },
  ];
  const quickItems = allQuickItems.filter((item) => item.allowed);

  const tonePalette = (key: QuickCreateItem['colorKey']) => {
    switch (key) {
      case 'info':
        return { fg: colors.info, bg: colors.infoSoft };
      case 'success':
        return { fg: colors.success, bg: colors.successSoft };
      case 'purple':
        return { fg: colors.purple, bg: colors.purpleSoft };
      case 'accent':
        return { fg: colors.accent, bg: colors.accentSoft };
      case 'danger':
        return { fg: colors.danger, bg: colors.dangerSoft };
      case 'warning':
      default:
        return { fg: colors.warning, bg: colors.warningSoft };
    }
  };

  const getTabMeta = (routeName: string, focused: boolean) => {
    switch (routeName) {
      case 'Dashboard':
        return { label: 'Home', icon: (focused ? 'grid' : 'grid-outline') as keyof typeof Ionicons.glyphMap };
      case 'Documents':
        return { label: 'Docs', icon: (focused ? 'documents' : 'documents-outline') as keyof typeof Ionicons.glyphMap };
      case 'Billing':
        return { label: 'Billing', icon: (focused ? 'receipt' : 'receipt-outline') as keyof typeof Ionicons.glyphMap };
      case 'Settings':
        return { label: 'Settings', icon: (focused ? 'settings' : 'settings-outline') as keyof typeof Ionicons.glyphMap };
      default:
        return { label: routeName, icon: 'ellipse-outline' as keyof typeof Ionicons.glyphMap };
    }
  };

  const routes = state.routes;
  const leftRoutes = routes.slice(0, 2);
  const rightRoutes = routes.slice(2);
  const bottomOffset = Math.max(insets.bottom, 10);

  const renderTab = (route: (typeof routes)[number], index: number) => {
    const focused = state.index === index;
    const { options } = descriptors[route.key];
    const meta = getTabMeta(route.name, focused);

    const onPress = () => {
      if (menuOpen) setMenuOpen(false);
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      }
    };

    const onLongPress = () => {
      navigation.emit({
        type: 'tabLongPress',
        target: route.key,
      });
    };

    return (
      <DockTabButton
        key={route.key}
        focused={focused}
        label={meta.label}
        icon={meta.icon}
        accessibilityLabel={options.tabBarAccessibilityLabel}
        colors={colors}
        onPress={onPress}
        onLongPress={onLongPress}
      />
    );
  };

  const rotateInterpolate = plusRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const sheetTranslateY = sheetAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [22, 0],
  });

  const sheetScale = sheetAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });

  const handleFabPressIn = () => {
    Animated.spring(fabScale, {
      toValue: 0.9,
      damping: 18,
      stiffness: 350,
      useNativeDriver: true,
    }).start();
  };

  const handleFabPressOut = () => {
    Animated.spring(fabScale, {
      toValue: 1,
      damping: 14,
      stiffness: 260,
      useNativeDriver: true,
    }).start();
  };

  return (
    <>
      {/* Floating Quick-Create Modal */}
      <Modal
        transparent
        visible={modalVisible}
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setMenuOpen(false)}
      >
        <View style={styles.modalRoot} pointerEvents={menuOpen ? 'auto' : 'none'}>
          <Animated.View
            pointerEvents={menuOpen ? 'auto' : 'none'}
            style={[
              styles.backdrop,
              {
                opacity: backdropAnim,
                backgroundColor: mode === 'dark' ? 'rgba(3, 8, 14, 0.72)' : 'rgba(15, 28, 43, 0.44)',
              },
            ]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} />
          </Animated.View>

          <Animated.View
            style={[
              styles.floatingSheet,
              {
                bottom: bottomOffset + 72,
                backgroundColor: colors.card,
                borderColor: colors.borderStrong,
                shadowColor: colors.shadow,
                opacity: sheetAnim,
                transform: [{ translateY: sheetTranslateY }, { scale: sheetScale }],
              },
            ]}
          >
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={[styles.sheetEyebrow, { color: colors.primaryText }]}>
                  QUICK CREATE
                </Text>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>
                  New Cargo Document
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setMenuOpen(false)}
                activeOpacity={0.7}
                style={[styles.closeBtn, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
              >
                <Ionicons name="close" size={17} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.sheetGrid}>
              {quickItems.map((item, idx) => {
                const pal = tonePalette(item.colorKey);
                const itemTranslateY = sheetAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10 + idx * 3, 0],
                });
                return (
                  <Animated.View
                    key={item.label}
                    style={[
                      styles.sheetItemWrap,
                      {
                        opacity: sheetAnim,
                        transform: [{ translateY: itemTranslateY }],
                      },
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.76}
                      onPress={() => closeAndRun(item.onPress)}
                      style={[
                        styles.sheetItem,
                        {
                          backgroundColor: colors.cardElevated,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={[styles.sheetItemIcon, { backgroundColor: pal.bg }]}>
                        <Ionicons name={item.icon} size={18} color={pal.fg} />
                      </View>
                      <View style={styles.sheetItemText}>
                        <Text style={[styles.sheetItemLabel, { color: colors.text }]} numberOfLines={1}>
                          {item.label}
                        </Text>
                        <Text style={[styles.sheetItemSub, { color: colors.textMuted }]} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  </Animated.View>
                );
              })}
            </View>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => closeAndRun(() => navigation.navigate('NewDocument'))}
              style={[styles.sheetFooterBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="apps-outline" size={16} color={colors.primaryFg} />
              <Text style={[styles.sheetFooterText, { color: colors.primaryFg }]}>
                Open Full Document Picker
              </Text>
              <Ionicons name="arrow-forward" size={15} color={colors.primaryFg} />
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>

      {/* Detached Floating Bottom Dock (Sharper Corners, Properly Aligned) */}
      <View
        pointerEvents="box-none"
        style={[styles.dockOuter, { bottom: bottomOffset }]}
      >
        <View
          style={[
            styles.dock,
            {
              backgroundColor: colors.tabBarBg,
              borderColor: mode === 'dark' ? colors.borderStrong : colors.border,
              shadowColor: colors.shadow,
            },
          ]}
        >
          {leftRoutes.map((route, idx) => renderTab(route, idx))}

          {/* Centered Inline Action Button */}
          <View style={styles.fabSlot}>
            <Pressable
              onPress={() => setMenuOpen((prev) => !prev)}
              onPressIn={handleFabPressIn}
              onPressOut={handleFabPressOut}
              accessibilityRole="button"
              accessibilityLabel="Create new document"
            >
              <Animated.View
                style={[
                  styles.fab,
                  {
                    backgroundColor: menuOpen ? colors.danger : colors.primary,
                    shadowColor: menuOpen ? colors.danger : colors.primary,
                    transform: [{ scale: fabScale }],
                  },
                ]}
              >
                <Animated.View style={{ transform: [{ rotate: rotateInterpolate }] }}>
                  <Ionicons name="add" size={24} color="#ffffff" />
                </Animated.View>
              </Animated.View>
            </Pressable>
          </View>

          {rightRoutes.map((route, idx) => renderTab(route, idx + leftRoutes.length))}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  dockOuter: {
    position: 'absolute',
    left: 12,
    right: 12,
    alignItems: 'center',
    zIndex: 40,
  },
  dock: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 62,
    paddingHorizontal: 6,
    borderRadius: RADII.sheet,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 12,
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(14px)',
        }
      : {}),
  } as any,
  tabBtn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 2,
  },
  tabInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeBg: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 4,
    right: 4,
    borderRadius: RADII.md,
  },
  iconSlot: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'center',
    letterSpacing: 0.1,
  },
  activeBar: {
    position: 'absolute',
    bottom: 2,
    width: 18,
    height: 2,
    borderRadius: 1,
  },
  fabSlot: {
    width: 56,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 44,
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  floatingSheet: {
    position: 'absolute',
    width: '93%',
    maxWidth: 460,
    borderRadius: RADII.sheet,
    borderWidth: 1,
    padding: 14,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 18,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
  },
  sheetEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 1,
    marginBottom: 2,
  },
  sheetTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    marginBottom: 12,
  },
  sheetItemWrap: {
    width: '48.6%',
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  sheetItemIcon: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sheetItemText: {
    flex: 1,
    minWidth: 0,
  },
  sheetItemLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    letterSpacing: -0.1,
  },
  sheetItemSub: {
    fontFamily: FONTS.regular,
    fontSize: 10,
    marginTop: 1,
  },
  sheetFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: RADII.md,
  },
  sheetFooterText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
  },
});
