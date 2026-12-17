import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const SLIDES: Array<{
  icon: IoniconName;
  badge: string;
  title: string;
  description: string;
  accent: string;
}> = [
  {
    icon: 'flame',
    badge: 'VITRINE AO VIVO',
    title: 'Achadinhos reais e cupons todos os dias',
    description:
      'Encontre promoções da Shopee, Lomadee e grandes lojas filtradas por preço, desconto e nicho em segundos.',
    accent: '#7C3AED',
  },
  {
    icon: 'color-palette',
    badge: 'ARTES 9:16 PRONTAS',
    title: 'Poste no Status e Instagram com 1 toque',
    description:
      'Gere artes profissionais para WhatsApp Status e Instagram Stories, personalize com seu @ e compartilhe na hora.',
    accent: '#C026D3',
  },
  {
    icon: 'flash',
    badge: 'PILOTO AUTOMÁTICO',
    title: 'Seu robô posta sozinho de 08h às 22h',
    description:
      'Escolha os nichos, plataformas e grupos — o OfertaPro dispara ofertas com seu link de afiliado no piloto automático.',
    accent: '#16A34A',
  },
];

interface OnboardingModalProps {
  visible: boolean;
  onFinish: () => void;
}

export function OnboardingModal({ visible, onFinish }: OnboardingModalProps) {
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  function handleNext() {
    if (isLast) {
      setIndex(0);
      onFinish();
    } else {
      setIndex((prev) => prev + 1);
    }
  }

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.topBar}>
            <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.badgeText, { color: colors.primaryDark }]}>
                {slide.badge}
              </Text>
            </View>
            <TouchableOpacity onPress={onFinish}>
              <Text style={[styles.skipText, { color: colors.textMuted }]}>Pular</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroWrap}>
            <View style={[styles.iconCircle, { backgroundColor: slide.accent }]}>
              <Ionicons name={slide.icon} size={46} color="#FFFFFF" />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{slide.title}</Text>
            <Text style={[styles.desc, { color: colors.textMuted }]}>
              {slide.description}
            </Text>
          </View>

          <View style={styles.dotsRow}>
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  {
                    width: i === index ? 24 : 8,
                    backgroundColor: i === index ? colors.primary : colors.border,
                  },
                ]}
              />
            ))}
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.nextBtn, { backgroundColor: colors.primary }]}
            onPress={handleNext}
          >
            <Text style={styles.nextBtnText}>
              {isLast ? 'Começar Agora' : 'Próximo'}
            </Text>
            <Ionicons
              name={isLast ? 'checkmark-circle' : 'arrow-forward'}
              size={18}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(12, 8, 24, 0.78)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  heroWrap: {
    alignItems: 'center',
    marginBottom: 26,
    gap: 12,
  },
  iconCircle: {
    width: 92,
    height: 92,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 21,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 27,
  },
  desc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 20,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
});
