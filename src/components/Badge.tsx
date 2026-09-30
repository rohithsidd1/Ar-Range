import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';

interface BadgeProps {
  type: string;
  color?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
  children?: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({ type, color, style, textStyle, children }) => {
  const palette = colorMap[type as keyof typeof colorMap];
  const bg = color || palette?.bg || '#334155';
  const fg = palette?.fg || '#f8fafc';
  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      <Text style={[styles.text, { color: fg }, textStyle]}>{children || type}</Text>
    </View>
  );
};

const colorMap: Record<string, { bg: string; fg: string }> = {
  url: { bg: '#0ea5e9', fg: '#ffffff' },
  wifi: { bg: '#8b5cf6', fg: '#ffffff' },
  email: { bg: '#10b981', fg: '#ffffff' },
  sms: { bg: '#f59e0b', fg: '#ffffff' },
  geo: { bg: '#14b8a6', fg: '#ffffff' },
  phone: { bg: '#22c55e', fg: '#ffffff' },
  'contact-info': { bg: '#ec4899', fg: '#ffffff' },
  'calendar-event': { bg: '#6366f1', fg: '#ffffff' },
  'drivers-license': { bg: '#ef4444', fg: '#ffffff' },
  product: { bg: '#f97316', fg: '#ffffff' },
  isbn: { bg: '#78716c', fg: '#ffffff' },
  vin: { bg: '#64748b', fg: '#ffffff' },
  text: { bg: '#475569', fg: '#ffffff' },
  unknown: { bg: '#64748b', fg: '#ffffff' },
  qr: { bg: '#22d3ee', fg: '#0f172a' },
  barcode: { bg: '#fbbf24', fg: '#111827' },
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
});

export const getBadgeColor = (type: string) => (colorMap[type] || colorMap.unknown);
