import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { FONTS } from '../theme/typography';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parseDisplayDate(value?: string): Date | null {
  if (!value) return null;
  const m = String(value).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return isNaN(d.getTime()) ? null : d;
}

function formatDisplayDate(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}/${d.getFullYear()}`;
}

export function DatePickerModal({
  visible,
  title = 'Select Date',
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title?: string;
  value?: string;
  onSelect: (formattedDate: string) => void;
  onClose: () => void;
}) {
  const { colors } = useThemeStore();
  const today = useMemo(() => new Date(), []);
  const selectedDate = useMemo(() => parseDisplayDate(value), [value]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  useEffect(() => {
    if (visible) {
      const base = parseDisplayDate(value) || new Date();
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
    }
  }, [visible, value]);

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const isSameDate = (day: number, ref: Date | null) =>
    Boolean(
      ref &&
        ref.getDate() === day &&
        ref.getMonth() === viewMonth &&
        ref.getFullYear() === viewYear
    );

  // Next Indian Financial Year end (31/03)
  const fyEnd = useMemo(() => {
    const y = today.getMonth() >= 3 ? today.getFullYear() + 1 : today.getFullYear();
    return new Date(y, 2, 31);
  }, [today]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.borderStrong },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {value ? `Selected: ${value}` : 'Format: DD/MM/YYYY'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Month / Year Switcher */}
          <View style={styles.navRow}>
            <TouchableOpacity
              onPress={() => shiftMonth(-1)}
              style={[styles.navBtn, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
            >
              <Ionicons name="chevron-back" size={16} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.monthTitle, { color: colors.text }]}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity
              onPress={() => shiftMonth(1)}
              style={[styles.navBtn, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}
            >
              <Ionicons name="chevron-forward" size={16} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Weekday labels */}
          <View style={styles.weekRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.weekText, { color: colors.textMuted }]}>
                {w}
              </Text>
            ))}
          </View>

          {/* Calendar Grid */}
          <View style={styles.grid}>
            {days.map((day, idx) => {
              if (!day) return <View key={`e-${idx}`} style={styles.dayCell} />;
              const selected = isSameDate(day, selectedDate);
              const isToday = isSameDate(day, today);
              return (
                <TouchableOpacity
                  key={day}
                  activeOpacity={0.72}
                  onPress={() => {
                    onSelect(formatDisplayDate(new Date(viewYear, viewMonth, day)));
                    onClose();
                  }}
                  style={[
                    styles.dayCell,
                    {
                      backgroundColor: selected
                        ? colors.primary
                        : isToday
                        ? colors.primarySoft
                        : 'transparent',
                      borderColor: isToday && !selected ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      {
                        color: selected
                          ? colors.primaryFg
                          : isToday
                          ? colors.primaryText
                          : colors.text,
                      },
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Quick Actions */}
          <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bgSecondary }]}>
            <TouchableOpacity
              onPress={() => {
                onSelect(formatDisplayDate(today));
                onClose();
              }}
              style={[styles.quickBtn, { borderColor: colors.borderStrong, backgroundColor: colors.card }]}
            >
              <Text style={[styles.quickText, { color: colors.text }]}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                onSelect(formatDisplayDate(fyEnd));
                onClose();
              }}
              style={[styles.quickBtn, { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}
            >
              <Text style={[styles.quickText, { color: colors.primaryText }]}>
                FY End ({formatDisplayDate(fyEnd)})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 12, 20, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  title: { fontFamily: FONTS.extrabold, fontSize: 14.5 },
  sub: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 1 },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: { fontFamily: FONTS.bold, fontSize: 14 },
  weekRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 10.5,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  dayCell: {
    width: '14.285%',
    height: 36,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontFamily: FONTS.semibold,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
  },
  quickText: { fontFamily: FONTS.bold, fontSize: 11.5 },
});
