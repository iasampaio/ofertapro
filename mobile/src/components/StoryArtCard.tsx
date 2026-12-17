import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Offer, StoreCoupon } from '../services/api';
import { STORE_META } from '../theme';

export type StoryTemplateId = 'roxo' | 'relampago' | 'clean' | 'black';
export type StoryCtaMode = 'instagram' | 'whatsapp';

export const STORY_TEMPLATES: Array<{
  id: StoryTemplateId;
  label: string;
  swatch: string;
}> = [
  { id: 'roxo', label: 'Roxo VIP', swatch: '#6D28D9' },
  { id: 'relampago', label: 'Relâmpago', swatch: '#DC2626' },
  { id: 'clean', label: 'Clean', swatch: '#F3E8FF' },
  { id: 'black', label: 'Black', swatch: '#18181B' },
];

export const STORY_HEADLINES = [
  '🔥 ACHADINHO DO DIA',
  '⚡ PREÇO DESPENCOU',
  '🏆 MENOR PREÇO DO MÊS',
  '🚨 CORRE QUE ACABA',
  '💸 SUPER DESCONTO',
  '💜 IMPERDÍVEL HOJE',
  '🎁 IDEAL P/ PRESENTE',
  '⭐ MAIS VENDIDO',
];

interface TemplatePalette {
  bg: string;
  orbTop: string;
  orbBottom: string;
  headerBg: string;
  headerText: string;
  cardBg: string;
  cardBorder: string;
  titleColor: string;
  mutedColor: string;
  priceBoxBg: string;
  priceColor: string;
  discountBg: string;
  discountText: string;
  ctaBg: string;
  ctaText: string;
  footerColor: string;
}

const PALETTES: Record<StoryTemplateId, TemplatePalette> = {
  roxo: {
    bg: '#3B0764',
    orbTop: '#7C3AED',
    orbBottom: '#A855F7',
    headerBg: '#FACC15',
    headerText: '#1E1B4B',
    cardBg: '#FFFFFF',
    cardBorder: '#E9D5FF',
    titleColor: '#1E1B4B',
    mutedColor: '#6B7280',
    priceBoxBg: '#F3E8FF',
    priceColor: '#6D28D9',
    discountBg: '#16A34A',
    discountText: '#FFFFFF',
    ctaBg: '#22C55E',
    ctaText: '#FFFFFF',
    footerColor: '#E9D5FF',
  },
  relampago: {
    bg: '#991B1B',
    orbTop: '#EA580C',
    orbBottom: '#F59E0B',
    headerBg: '#FACC15',
    headerText: '#7F1D1D',
    cardBg: '#FFFFFF',
    cardBorder: '#FED7AA',
    titleColor: '#1F2937',
    mutedColor: '#6B7280',
    priceBoxBg: '#FEF2F2',
    priceColor: '#DC2626',
    discountBg: '#EA580C',
    discountText: '#FFFFFF',
    ctaBg: '#FACC15',
    ctaText: '#7F1D1D',
    footerColor: '#FEE2E2',
  },
  clean: {
    bg: '#FAF5FF',
    orbTop: '#DDD6FE',
    orbBottom: '#E9D5FF',
    headerBg: '#7C3AED',
    headerText: '#FFFFFF',
    cardBg: '#FFFFFF',
    cardBorder: '#E9D5FF',
    titleColor: '#1E1B4B',
    mutedColor: '#6B7280',
    priceBoxBg: '#F3E8FF',
    priceColor: '#7C3AED',
    discountBg: '#16A34A',
    discountText: '#FFFFFF',
    ctaBg: '#7C3AED',
    ctaText: '#FFFFFF',
    footerColor: '#6D28D9',
  },
  black: {
    bg: '#09090B',
    orbTop: '#581C87',
    orbBottom: '#14532D',
    headerBg: '#22C55E',
    headerText: '#052E16',
    cardBg: '#18181B',
    cardBorder: '#3F3F46',
    titleColor: '#F8FAFC',
    mutedColor: '#A1A1AA',
    priceBoxBg: '#27272A',
    priceColor: '#4ADE80',
    discountBg: '#A855F7',
    discountText: '#FFFFFF',
    ctaBg: '#A855F7',
    ctaText: '#FFFFFF',
    footerColor: '#A1A1AA',
  },
};

function pickHeadline(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return STORY_HEADLINES[hash % STORY_HEADLINES.length];
}

interface StoryArtCardProps {
  offer?: Offer | null;
  coupon?: StoreCoupon | null;
  template: StoryTemplateId;
  ctaMode: StoryCtaMode;
  width?: number;
  brandName?: string;
  customHeadline?: string;
  showCoupon?: boolean;
}

/**
 * Arte vertical 9:16 pronta para WhatsApp Status e Instagram Stories.
 * Usa `collapsable={false}` para captura nítida em PNG no Android e iOS.
 */
export function StoryArtCard({
  offer,
  coupon,
  template,
  ctaMode,
  width = 290,
  brandName,
  customHeadline,
  showCoupon = true,
}: StoryArtCardProps) {
  const palette = PALETTES[template];
  const height = Math.round((width * 16) / 9);
  const scale = width / 290;
  const cleanBrand = brandName?.trim();
  const footerLabel = cleanBrand
    ? `${cleanBrand} • Preço sujeito a alteração`
    : 'OfertaPro • Achadinhos & Cupons';

  if (coupon) {
    const storeInfo = STORE_META[coupon.store];
    const ctaText =
      ctaMode === 'instagram'
        ? '👆 TOQUE NO LINK DO STORY PARA ATIVAR'
        : '🔗 COPIE O CÓDIGO E PEÇA O LINK NO PRIVADO';

    return (
      <View
        collapsable={false}
        style={[
          styles.canvas,
          {
            width,
            height,
            backgroundColor: palette.bg,
            padding: Math.round(18 * scale),
          },
        ]}
      >
        <View
          style={[
            styles.orbTop,
            { backgroundColor: palette.orbTop, opacity: template === 'clean' ? 0.5 : 0.38 },
          ]}
        />
        <View
          style={[
            styles.orbBottom,
            { backgroundColor: palette.orbBottom, opacity: template === 'clean' ? 0.45 : 0.3 },
          ]}
        />

        <View style={styles.topRow}>
          <View style={[styles.headerPill, { backgroundColor: palette.headerBg }]}>
            <Text style={[styles.headerPillText, { color: palette.headerText }]}>
              🎟️ CUPOM LIBERADO
            </Text>
          </View>
          <View style={[styles.storePill, { backgroundColor: storeInfo.bg }]}>
            <Text style={[styles.storePillText, { color: storeInfo.color }]}>
              {storeInfo.label}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.couponMainCard,
            {
              backgroundColor: palette.cardBg,
              borderColor: palette.cardBorder,
            },
          ]}
        >
          <Ionicons name="pricetag" size={38} color={palette.priceColor} />
          <Text style={[styles.couponTitle, { color: palette.titleColor }]}>
            {coupon.title}
          </Text>
          <Text style={[styles.couponDesc, { color: palette.mutedColor }]}>
            {coupon.description}
          </Text>

          <View
            style={[
              styles.couponCodeBox,
              {
                backgroundColor: palette.priceBoxBg,
                borderColor: palette.priceColor,
              },
            ]}
          >
            <Text style={[styles.couponCodeLabel, { color: palette.mutedColor }]}>
              USE O CÓDIGO:
            </Text>
            <Text style={[styles.couponCodeValue, { color: palette.priceColor }]}>
              {coupon.code}
            </Text>
          </View>

          {coupon.minSpend ? (
            <Text style={[styles.couponMeta, { color: palette.mutedColor }]}>
              📌 {coupon.minSpend}
            </Text>
          ) : null}
          <Text style={[styles.couponMeta, { color: palette.discountBg }]}>
            ⏳ {coupon.expiresLabel}
          </Text>
        </View>

        <View style={styles.bottomBlock}>
          <View style={[styles.ctaPill, { backgroundColor: palette.ctaBg }]}>
            <Text style={[styles.ctaText, { color: palette.ctaText }]}>{ctaText}</Text>
          </View>
          <Text style={[styles.footerBrand, { color: palette.footerColor }]}>
            {footerLabel}
          </Text>
        </View>
      </View>
    );
  }

  if (!offer) return null;

  const storeInfo = STORE_META[offer.store];
  const headline = customHeadline || pickHeadline(offer.id || offer.title);
  const savings =
    offer.originalPrice && offer.originalPrice > offer.price
      ? offer.originalPrice - offer.price
      : 0;

  const ctaText =
    ctaMode === 'instagram'
      ? '👆 TOQUE NO LINK AQUI NO STORY'
      : '🔗 LINK NA LEGENDA • PEÇA NO PRIVADO';

  return (
    <View
      collapsable={false}
      style={[
        styles.canvas,
        {
          width,
          height,
          backgroundColor: palette.bg,
          padding: Math.round(16 * scale),
        },
      ]}
    >
      <View
        style={[
          styles.orbTop,
          { backgroundColor: palette.orbTop, opacity: template === 'clean' ? 0.5 : 0.42 },
        ]}
      />
      <View
        style={[
          styles.orbBottom,
          { backgroundColor: palette.orbBottom, opacity: template === 'clean' ? 0.45 : 0.32 },
        ]}
      />

      {/* Topo: Chamada + Loja */}
      <View style={styles.topRow}>
        <View style={[styles.headerPill, { backgroundColor: palette.headerBg }]}>
          <Text
            style={[
              styles.headerPillText,
              { color: palette.headerText, fontSize: Math.round(11 * scale) },
            ]}
          >
            {headline}
          </Text>
        </View>
        <View style={[styles.storePill, { backgroundColor: storeInfo.bg }]}>
          <Text
            style={[
              styles.storePillText,
              { color: storeInfo.color, fontSize: Math.round(10 * scale) },
            ]}
          >
            {storeInfo.label}
          </Text>
        </View>
      </View>

      {/* Card principal com foto do produto */}
      <View
        style={[
          styles.productCard,
          {
            backgroundColor: palette.cardBg,
            borderColor: palette.cardBorder,
            padding: Math.round(12 * scale),
          },
        ]}
      >
        <View style={styles.imageWrap}>
          <Image
            source={{ uri: offer.imageUrl }}
            style={[styles.productImage, { height: Math.round(190 * scale) }]}
            resizeMode="contain"
          />

          {offer.discountPercent > 0 ? (
            <View style={[styles.discountBadge, { backgroundColor: palette.discountBg }]}>
              <Text
                style={[
                  styles.discountBadgeText,
                  { color: palette.discountText, fontSize: Math.round(13 * scale) },
                ]}
              >
                -{offer.discountPercent}% OFF
              </Text>
            </View>
          ) : null}

          {offer.rating ? (
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={11} color="#F59E0B" />
              <Text style={styles.ratingText}>{offer.rating.toFixed(1)}</Text>
            </View>
          ) : null}
        </View>

        <Text
          style={[
            styles.productTitle,
            { color: palette.titleColor, fontSize: Math.round(13 * scale) },
          ]}
          numberOfLines={2}
        >
          {offer.title}
        </Text>

        {/* Caixa de preço em destaque */}
        <View style={[styles.priceBox, { backgroundColor: palette.priceBoxBg }]}>
          {offer.originalPrice && offer.originalPrice > offer.price ? (
            <Text
              style={[
                styles.oldPrice,
                { color: palette.mutedColor, fontSize: Math.round(11 * scale) },
              ]}
            >
              De R$ {offer.originalPrice.toFixed(2).replace('.', ',')} por apenas:
            </Text>
          ) : (
            <Text
              style={[
                styles.oldPriceLabel,
                { color: palette.mutedColor, fontSize: Math.round(11 * scale) },
              ]}
            >
              Por apenas:
            </Text>
          )}

          <Text
            style={[
              styles.newPrice,
              { color: palette.priceColor, fontSize: Math.round(28 * scale) },
            ]}
          >
            R$ {offer.price.toFixed(2).replace('.', ',')}
          </Text>

          {savings > 5 ? (
            <View style={[styles.savingsPill, { backgroundColor: palette.discountBg }]}>
              <Text style={styles.savingsText}>
                💸 Economize R$ {savings.toFixed(2).replace('.', ',')}
              </Text>
            </View>
          ) : null}

          {showCoupon && offer.coupon ? (
            <Text
              style={[
                styles.inlineCoupon,
                { color: palette.priceColor, fontSize: Math.round(11 * scale) },
              ]}
            >
              🎟️ Cupom: {offer.coupon}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Rodapé CTA */}
      <View style={styles.bottomBlock}>
        <View style={[styles.ctaPill, { backgroundColor: palette.ctaBg }]}>
          <Text
            style={[
              styles.ctaText,
              { color: palette.ctaText, fontSize: Math.round(11 * scale) },
            ]}
          >
            {ctaText}
          </Text>
        </View>
        <Text
          style={[
            styles.footerBrand,
            { color: palette.footerColor, fontSize: Math.round(10 * scale) },
          ]}
        >
          {footerLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'space-between',
    position: 'relative',
  },
  orbTop: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    top: -70,
    right: -60,
  },
  orbBottom: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    bottom: -85,
    left: -70,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    zIndex: 2,
  },
  headerPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  headerPillText: {
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  storePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  storePillText: {
    fontWeight: '800',
  },
  productCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    zIndex: 2,
    gap: 8,
  },
  imageWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    padding: 6,
  },
  productImage: {
    width: '100%',
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
  },
  discountBadgeText: {
    fontWeight: '900',
  },
  ratingBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  productTitle: {
    fontWeight: '800',
    lineHeight: 17,
    textAlign: 'center',
  },
  priceBox: {
    borderRadius: 13,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 2,
  },
  oldPrice: {
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  oldPriceLabel: {
    fontWeight: '600',
  },
  newPrice: {
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  savingsPill: {
    marginTop: 3,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  savingsText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  inlineCoupon: {
    marginTop: 3,
    fontWeight: '800',
  },
  bottomBlock: {
    alignItems: 'center',
    gap: 6,
    zIndex: 2,
  },
  ctaPill: {
    width: '100%',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  ctaText: {
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  footerBrand: {
    fontWeight: '700',
    opacity: 0.9,
  },
  couponMainCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 18,
    alignItems: 'center',
    gap: 10,
    zIndex: 2,
  },
  couponTitle: {
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
  },
  couponDesc: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  couponCodeBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: 'dashed',
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 3,
  },
  couponCodeLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  couponCodeValue: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  couponMeta: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
});
