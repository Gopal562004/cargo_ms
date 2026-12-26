import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { useSyncStore } from '../store/syncStore';
import { useAuthStore } from '../store/authStore';
import { FONTS } from '../theme/typography';
import { RADII } from '../theme/colors';

const PULL_THRESHOLD = 104;
const MAX_PULL = 136;
const WHEEL_MIN_TRIGGER = 96;

/**
 * Global Web-only rubber-band & pull-to-refresh controller.
 * Keeps top headers AND the floating bottom navigation bar 100% FIXED by
 * applying elastic transform ONLY to the active scrollable content container.
 */
export function WebRubberBand({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web') {
    return <>{children}</>;
  }

  return <WebRubberBandInner>{children}</WebRubberBandInner>;
}

function findScrollableAncestor(target: EventTarget | null): HTMLElement | null {
  let el = target as HTMLElement | null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const isVerticalScroll = overflowY === 'auto' || overflowY === 'scroll';
    // Match vertical scroll containers even when they have only 1–2 items
    // (skip tiny horizontal chip strips by requiring clientHeight > 120)
    if (isVerticalScroll && el.clientHeight > 120) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function WebRubberBandInner({ children }: { children: React.ReactNode }) {
  const { colors } = useThemeStore();
  const { syncAllPortals } = useSyncStore();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isAuthRef = useRef(isAuthenticated);
  isAuthRef.current = isAuthenticated;

  const pullAnim = useRef(new Animated.Value(0)).current;
  const [pullState, setPullState] = useState<'idle' | 'pulling' | 'ready' | 'refreshing'>('idle');
  const pullStateRef = useRef<'idle' | 'pulling' | 'ready' | 'refreshing'>('idle');
  const pullDistRef = useRef(0);
  const wheelResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncingRef = useRef(false);
  const activeElRef = useRef<HTMLElement | null>(null);
  const indicatorTopRef = useRef(64);
  const [indicatorTop, setIndicatorTop] = useState(64);

  const setStatus = (next: 'idle' | 'pulling' | 'ready' | 'refreshing') => {
    if (pullStateRef.current !== next) {
      pullStateRef.current = next;
      setPullState(next);
    }
  };

  useEffect(() => {
    document.documentElement.style.overscrollBehaviorY = 'contain';
    document.body.style.overscrollBehaviorY = 'contain';

    let startY = 0;
    let dragging = false;

    const applyScrollerOffset = (el: HTMLElement | null, offset: number, animate = false) => {
      if (!el) return;
      el.style.willChange = offset !== 0 ? 'transform' : '';
      el.style.transition = animate
        ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      // Only translate the inner scroll content, never fixed headers or the bottom dock
      const firstChild = el.firstElementChild as HTMLElement | null;
      if (firstChild) {
        firstChild.style.willChange = offset !== 0 ? 'transform' : '';
        firstChild.style.transition = animate
          ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'none';
        firstChild.style.transform = offset !== 0 ? `translate3d(0, ${offset}px, 0)` : '';
      }
      el.style.transform = '';
    };

    const updateIndicatorAnchor = (el: HTMLElement | null) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // Place icon-only indicator directly below the top edge of the scrollable region
      const top = Math.max(8, Math.round(rect.top) + 8);
      if (Math.abs(top - indicatorTopRef.current) > 2) {
        indicatorTopRef.current = top;
        setIndicatorTop(top);
      }
    };

    const springBack = () => {
      const el = activeElRef.current;
      pullDistRef.current = 0;
      applyScrollerOffset(el, 0, true);
      Animated.spring(pullAnim, {
        toValue: 0,
        damping: 20,
        stiffness: 260,
        mass: 0.7,
        useNativeDriver: false,
      }).start(() => {
        if (!syncingRef.current) {
          setStatus('idle');
          activeElRef.current = null;
        }
      });
    };

    const triggerRefresh = async () => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      setStatus('refreshing');
      applyScrollerOffset(activeElRef.current, 50, true);
      Animated.spring(pullAnim, {
        toValue: 50,
        damping: 20,
        stiffness: 250,
        useNativeDriver: false,
      }).start();

      try {
        await Promise.race([
          syncAllPortals().catch(() => {}),
          new Promise((res) => setTimeout(res, 1100)),
        ]);
      } finally {
        setTimeout(() => {
          syncingRef.current = false;
          springBack();
        }, 320);
      }
    };

    const handlePullMove = (rawDy: number) => {
      if (syncingRef.current) return;
      const scroller = activeElRef.current;
      if (!scroller) return;

      const atTop = scroller.scrollTop <= 0;
      const atBottom =
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;

      if (rawDy > 0 && atTop) {
        const damped = Math.min(MAX_PULL, rawDy * 0.34);
        pullDistRef.current = damped;
        applyScrollerOffset(scroller, damped, false);
        if (isAuthRef.current) {
          updateIndicatorAnchor(scroller);
          pullAnim.setValue(damped);
          setStatus(damped >= PULL_THRESHOLD ? 'ready' : damped > 18 ? 'pulling' : 'idle');
        }
      } else if (rawDy < 0 && atBottom) {
        const damped = Math.max(-44, rawDy * 0.24);
        pullDistRef.current = damped;
        applyScrollerOffset(scroller, damped, false);
      }
    };

    const handleEnd = () => {
      if (!dragging) return;
      dragging = false;
      if (isAuthRef.current && pullDistRef.current >= PULL_THRESHOLD && !syncingRef.current) {
        triggerRefresh();
      } else if (pullDistRef.current !== 0 && !syncingRef.current) {
        springBack();
      } else {
        activeElRef.current = null;
      }
    };

    // Touch events (mobile web / trackpad)
    const onTouchStart = (e: TouchEvent) => {
      if (isInteractiveTarget(e.target)) return;
      const scroller = findScrollableAncestor(e.target);
      if (!scroller) return;
      activeElRef.current = scroller;
      startY = e.touches[0].clientY;
      dragging = true;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!dragging) return;
      handlePullMove(e.touches[0].clientY - startY);
    };
    const onTouchEnd = () => handleEnd();

    // Mouse wheel overscroll on desktop browsers (only inner scroll content moves)
    const onWheel = (e: WheelEvent) => {
      if (syncingRef.current) return;
      const scroller = findScrollableAncestor(e.target);
      if (!scroller) return;

      const atTop = scroller.scrollTop <= 0;
      const atBottom =
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;

      if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
        activeElRef.current = scroller;
        if (e.deltaY < 0 && atTop) updateIndicatorAnchor(scroller);
        const step = -e.deltaY * 0.2;
        const next = Math.max(-40, Math.min(MAX_PULL * 0.9, pullDistRef.current + step));
        pullDistRef.current = next;
        applyScrollerOffset(scroller, next, false);
        if (next > 0 && isAuthRef.current) {
          pullAnim.setValue(next);
          setStatus(next >= WHEEL_MIN_TRIGGER ? 'ready' : next > 22 ? 'pulling' : 'idle');
        }
        if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
        wheelResetTimer.current = setTimeout(() => {
          if (isAuthRef.current && pullDistRef.current >= WHEEL_MIN_TRIGGER && !syncingRef.current) {
            triggerRefresh();
          } else {
            springBack();
          }
        }, 180);
      }
    };

    // Mouse drag on desktop preview
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || isInteractiveTarget(e.target)) return;
      const scroller = findScrollableAncestor(e.target);
      if (!scroller) return;
      activeElRef.current = scroller;
      startY = e.clientY;
      dragging = true;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging || e.buttons !== 1) return;
      const dy = e.clientY - startY;
      if (Math.abs(dy) < 10) return;
      handlePullMove(dy);
    };
    const onMouseUp = () => handleEnd();

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mouseleave', onMouseUp);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mouseleave', onMouseUp);
      if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
    };
  }, [syncAllPortals, pullAnim]);

  const indicatorOpacity = pullAnim.interpolate({
    inputRange: [0, 12, 42],
    outputRange: [0, 0.75, 1],
    extrapolate: 'clamp',
  });

  const indicatorScale = pullAnim.interpolate({
    inputRange: [0, 48, 88],
    outputRange: [0.82, 1, 1.04],
    extrapolate: 'clamp',
  });

  const arrowRotate = pullAnim.interpolate({
    inputRange: [0, PULL_THRESHOLD],
    outputRange: ['0deg', '180deg'],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.root}>
      {/* Children stay 100% FIXED — headers and bottom floating dock never move */}
      {children}

      {/* Icon-only Pull-to-Refresh Indicator anchored cleanly below fixed headers */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pillWrap,
          {
            top: indicatorTop,
            opacity: pullState === 'idle' ? 0 : indicatorOpacity,
            transform: [{ scale: indicatorScale }],
          },
        ]}
      >
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: colors.card,
              borderColor:
                pullState === 'ready' || pullState === 'refreshing'
                  ? colors.primary
                  : colors.borderStrong,
              shadowColor: colors.shadow,
            },
          ]}
        >
          {pullState === 'refreshing' ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Animated.View style={{ transform: [{ rotate: arrowRotate }] }}>
              <Ionicons
                name="refresh-outline"
                size={18}
                color={pullState === 'ready' ? colors.primaryText : colors.textSecondary}
              />
            </Animated.View>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  pillWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 999,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 10,
  },
});
