import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

interface ProBannerProps {
  plan: 'free' | 'pro';
  postsUsedToday: number;
  dailyLimit: number;
  onPressUpgrade: () => void;
}

export function ProBanner({
  plan,
  postsUsedToday,
  dailyLimit,
  onPressUpgrade,
}: ProBannerProps) {
  const { colors } = useTheme();

  if (plan === 'pro') {
    return (
      <View
        style={[
          styles.proStrip,
          {
            backgroundColor: 'rgba(217, 119, 6, 0.12)',
            borderColor: 'rgba(245, 158, 11, 0.25)',
          },
        ]}
      >
        <Ionicons name="ribbon" size={16} color="#F59E0B" />
        <Text style={[styles.proStripText, { color: '#F59E0B' }]} numberOfLines={1}>
          Plano PRO ativo • Piloto automático e WhatsApps ilimitados
        </Text>
      </View>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.banner, { backgroundColor: colors.proBg }]}
      onPress={onPressUpgrade}
    >
      <Ionicons name="flash" size={18} color={colors.proGold} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          Plano Grátis ({postsUsedToday}/{dailyLimit} disparos hoje)
        </Text>
        <Text style={styles.subtitle}>
          Desbloqueie múltiplos WhatsApps e Piloto Automático na nuvem
        </Text>
      </View>
      <View style={[styles.cta, { backgroundColor: colors.proGold }]}>
        <Text style={styles.ctaText}>SER PRO</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  proStrip: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proStripText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  banner: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  subtitle: {
    color: '#E9D5FF',
    fontSize: 11,
    marginTop: 2,
  },
  cta: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  ctaText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 11,
  },
});
