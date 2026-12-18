import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { purchaseProSubscription } from '../services/monetization';
import { useTheme } from '../theme';

interface ProPlanScreenProps {
  currentPlan: 'free' | 'pro';
  onPlanChanged: () => void;
}

const PRO_BENEFITS = [
  'Piloto Automático na nuvem (08h às 22h)',
  'Múltiplos números de WhatsApp simultâneos',
  'Grupos ilimitados e artes 9:16 com seu @',
  'Busca multi-loja (Shopee, Lomadee, Mercado Livre e Amazon)',
  'Legendas profissionais de alta conversão',
  'Zero anúncios em todo o aplicativo',
];

export function ProPlanScreen({ currentPlan, onPlanChanged }: ProPlanScreenProps) {
  const { colors } = useTheme();
  const [selectedCycle, setSelectedCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState(false);

  async function handleSubscribe() {
    setLoading(true);
    try {
      const res = await purchaseProSubscription(selectedCycle);
      if (res.success) {
        Alert.alert('Bem-vindo ao PRO', res.message);
        onPlanChanged();
      } else {
        Alert.alert('Aviso', res.message);
      }
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível ativar o plano.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDowngradeDemo() {
    await api.activatePro('free');
    onPlanChanged();
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.hero, { backgroundColor: colors.proBg }]}>
        <View style={styles.heroBadgeRow}>
          <Ionicons name="ribbon" size={14} color={colors.proGold} />
          <Text style={[styles.heroBadge, { color: colors.proGold }]}>
            AFILIADO PRO
          </Text>
        </View>
        <Text style={styles.heroTitle}>
          Automatize suas vendas no piloto automático
        </Text>
        <Text style={styles.heroSub}>
          Ideal para quem gerencia grupos por nicho e quer escalar comissões todos os dias.
        </Text>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          O que você desbloqueia
        </Text>
        {PRO_BENEFITS.map((item) => (
          <View key={item} style={styles.benefitRow}>
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.primaryAccent} />
            <Text style={[styles.benefit, { color: colors.text }]}>{item}</Text>
          </View>
        ))}
      </View>

      {/* Cartões Mensal e Anual alinhados na mesma linha horizontal */}
      <View style={styles.plansRow}>
        <TouchableOpacity
          activeOpacity={0.82}
          style={[
            styles.planBox,
            {
              backgroundColor:
                selectedCycle === 'monthly' ? colors.primarySoft : colors.card,
              borderColor:
                selectedCycle === 'monthly' ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setSelectedCycle('monthly')}
        >
          <View style={styles.planBadgeSlot} />
          <Text style={[styles.planName, { color: colors.textSecondary }]}>Mensal</Text>
          <Text style={[styles.planPrice, { color: colors.text }]}>R$ 29,90</Text>
          <Text style={[styles.planDesc, { color: colors.textMuted }]}>
            cobrado por mês
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.82}
          style={[
            styles.planBox,
            styles.annualBox,
            {
              backgroundColor:
                selectedCycle === 'yearly' ? colors.card : colors.card,
              borderColor:
                selectedCycle === 'yearly' ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setSelectedCycle('yearly')}
        >
          <View style={styles.planBadgeSlot}>
            <View style={[styles.saveTag, { backgroundColor: colors.success }]}>
              <Text style={styles.saveTagText}>ECONOMIZE 30%</Text>
            </View>
          </View>
          <Text style={[styles.planName, { color: colors.textSecondary }]}>Anual</Text>
          <Text style={[styles.planPrice, { color: colors.text }]}>R$ 249,90</Text>
          <Text style={[styles.planDesc, { color: colors.primaryAccent }]}>
            Equivale a R$ 20,82/mês
          </Text>
        </TouchableOpacity>
      </View>

      {currentPlan === 'pro' ? (
        <View
          style={[
            styles.activeStatusCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.activePillRow}>
            <View style={[styles.activePill, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="checkmark-circle" size={15} color={colors.success} />
              <Text style={[styles.activePillText, { color: colors.success }]}>
                Assinatura PRO ativa
              </Text>
            </View>
          </View>
          <Text style={[styles.activeSub, { color: colors.textMuted }]}>
            Todos os recursos ilimitados estão liberados na sua conta.
          </Text>
          <TouchableOpacity onPress={handleDowngradeDemo} style={{ marginTop: 8 }}>
            <Text style={[styles.downgradeText, { color: colors.textMuted }]}>
              Voltar para modo Grátis (teste)
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.ctaBtn, { backgroundColor: colors.primary }]}
          onPress={handleSubscribe}
          disabled={loading}
        >
          <Ionicons name="ribbon-outline" size={18} color="#FFFFFF" />
          <Text style={styles.ctaBtnText}>
            {loading
              ? 'Processando...'
              : selectedCycle === 'yearly'
              ? 'Assinar PRO Anual — R$ 249,90'
              : 'Assinar PRO Mensal — R$ 29,90'}
          </Text>
        </TouchableOpacity>
      )}

      <Text style={[styles.legal, { color: colors.textMuted }]}>
        Assinatura processada com segurança pela Google Play Store. Cancele quando quiser nas
        configurações da sua conta Google.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  hero: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  heroBadge: {
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 6,
    lineHeight: 27,
  },
  heroSub: {
    color: '#E9D5FF',
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 12,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 9,
  },
  benefit: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  plansRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  planBox: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  annualBox: {
    shadowColor: '#7C3AED',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  planBadgeSlot: {
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  saveTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  saveTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  planName: {
    fontSize: 14,
    fontWeight: '700',
  },
  planPrice: {
    fontSize: 22,
    fontWeight: '800',
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  planDesc: {
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 12,
    marginBottom: 12,
  },
  ctaBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  activeStatusCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: 12,
  },
  activePillRow: {
    marginBottom: 6,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  activePillText: {
    fontWeight: '800',
    fontSize: 13,
  },
  activeSub: {
    fontSize: 12,
    textAlign: 'center',
  },
  downgradeText: {
    fontSize: 11,
    textDecorationLine: 'underline',
  },
  legal: {
    fontSize: 11,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
});
