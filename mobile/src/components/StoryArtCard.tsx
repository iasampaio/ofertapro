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
  { id: 'roxo', label: 'Roxo VIP', swatch: '#7C3AED' },
  { id: 'relampago', label: 'Relâmpago', swatch: '#DC2626' },
  { id: 'clean', label: 'Clean', swatch: '#F3E8FF' },
  { id: 'black', label: 'Black', swatch: '#18181B' },
];

export const STORY_HEADLINES = [
  'Os melhores achadinhos em um só lugar!',
  'Oferta verificada com preço especial!',
  'Preço despencou hoje — aproveite!',
  'Menor preço selecionado para você!',
  'Qualidade e economia todos os dias!',
  'Achadinho em alta — corre que acaba!',
];

interface TemplatePalette {
  bg: string;
  orbTop: string;
  orbBottom: string;
  ribbonBg: string;
  ribbonText: string;
  taglineColor: string;
  cardBg: string;
  cardBorder: string;
  titleBannerBg: string;
  titleBannerText: string;
  checkCircleBg: string;
  checkPillBg: string;
  checkPillBorder: string;
  checkTextColor: string;
  priceSplashBg: string;
  priceSplashBorder: string;
  priceLabelColor: string;
  priceValueColor: string;
  oldPriceColor: string;
  discountBg: string;
  discountText: string;
  ctaBg: string;
  ctaText: string;
  footerColor: string;
}

const PALETTES: Record<StoryTemplateId, TemplatePalette> = {
  roxo: {
    bg: '#4C1D95',
    orbTop: '#A855F7',
    orbBottom: '#C026D3',
    ribbonBg: '#FACC15',
    ribbonText: '#2E1065',
    taglineColor: '#F3E8FF',
    cardBg: '#FFFFFF',
    cardBorder: '#FACC15',
    titleBannerBg: '#C026D3',
    titleBannerText: '#FFFFFF',
    checkCircleBg: '#16A34A',
    checkPillBg: '#FFFFFF',
    checkPillBorder: '#E9D5FF',
    checkTextColor: '#1E1B4B',
    priceSplashBg: '#9333EA',
    priceSplashBorder: '#FDE047',
    priceLabelColor: '#FDE047',
    priceValueColor: '#FFFFFF',
    oldPriceColor: '#F3E8FF',
    discountBg: '#16A34A',
    discountText: '#FFFFFF',
    ctaBg: '#FACC15',
    ctaText: '#2E1065',
    footerColor: '#F3E8FF',
  },
  relampago: {
    bg: '#FEF2F2',
    orbTop: '#FECACA',
    orbBottom: '#FED7AA',
    ribbonBg: '#DC2626',
    ribbonText: '#FFFFFF',
    taglineColor: '#991B1B',
    cardBg: '#FFFFFF',
    cardBorder: '#FCA5A5',
    titleBannerBg: '#B91C1C',
    titleBannerText: '#FFFFFF',
    checkCircleBg: '#EA580C',
    checkPillBg: '#FFFFFF',
    checkPillBorder: '#FED7AA',
    checkTextColor: '#1F2937',
    priceSplashBg: '#DC2626',
    priceSplashBorder: '#FACC15',
    priceLabelColor: '#FACC15',
    priceValueColor: '#FFFFFF',
    oldPriceColor: '#FEE2E2',
    discountBg: '#EA580C',
    discountText: '#FFFFFF',
    ctaBg: '#FACC15',
    ctaText: '#7F1D1D',
    footerColor: '#991B1B',
  },
  clean: {
    bg: '#FAF5FF',
    orbTop: '#EDE9FE',
    orbBottom: '#E9D5FF',
    ribbonBg: '#5B21B6',
    ribbonText: '#FFFFFF',
    taglineColor: '#6D28D9',
    cardBg: '#FFFFFF',
    cardBorder: '#E9D5FF',
    titleBannerBg: '#7C3AED',
    titleBannerText: '#FFFFFF',
    checkCircleBg: '#16A34A',
    checkPillBg: '#FFFFFF',
    checkPillBorder: '#E9D5FF',
    checkTextColor: '#1E1B4B',
    priceSplashBg: '#FFFFFF',
    priceSplashBorder: '#7C3AED',
    priceLabelColor: '#6D28D9',
    priceValueColor: '#5B21B6',
    oldPriceColor: '#6B7280',
    discountBg: '#16A34A',
    discountText: '#FFFFFF',
    ctaBg: '#7C3AED',
    ctaText: '#FFFFFF',
    footerColor: '#6D28D9',
  },
  black: {
    bg: '#09090B',
    orbTop: '#581C87',
    orbBottom: '#3B0764',
    ribbonBg: '#7C3AED',
    ribbonText: '#FFFFFF',
    taglineColor: '#E9D5FF',
    cardBg: '#18181B',
    cardBorder: '#581C87',
    titleBannerBg: '#6D28D9',
    titleBannerText: '#FFFFFF',
    checkCircleBg: '#A855F7',
    checkPillBg: '#18181B',
    checkPillBorder: '#3F3F46',
    checkTextColor: '#F8FAFC',
    priceSplashBg: '#3B0764',
    priceSplashBorder: '#A855F7',
    priceLabelColor: '#FACC15',
    priceValueColor: '#4ADE80',
    oldPriceColor: '#A1A1AA',
    discountBg: '#22C55E',
    discountText: '#052E16',
    ctaBg: '#FACC15',
    ctaText: '#18181B',
    footerColor: '#C084FC',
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
 * Arte vertical 9:16 estilo flyer boutique nas cores do OfertaPro
 * (Roxo, Lilás, Branco, Amarelo destaque e Verde), pronta para
 * Status do WhatsApp e Instagram Stories.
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
  const cleanBrand = brandName?.trim() || 'OfertaPro';

  if (coupon) {
    const storeInfo = STORE_META[coupon.store];
    const ctaText =
      ctaMode === 'instagram'
        ? 'Garanta já no link do Story! ♥'
        : 'Garanta já o seu! ♥';

    return (
      <View
        collapsable={false}
        style={[
          styles.canvas,
          {
            width,
            height,
            backgroundColor: palette.bg,
            padding: Math.round(14 * scale),
          },
        ]}
      >
        <View style={[styles.orbTop, { backgroundColor: palette.orbTop }]} />
        <View style={[styles.orbBottom, { backgroundColor: palette.orbBottom }]} />

        <View style={styles.brandHeader}>
          <View style={[styles.ribbonPill, { backgroundColor: palette.ribbonBg }]}>
            <Text
              style={[
                styles.ribbonTitle,
                { color: palette.ribbonText, fontSize: Math.round(17 * scale) },
              ]}
              numberOfLines={1}
            >
              {cleanBrand}
            </Text>
          </View>
          <Text
            style={[
              styles.tagline,
              { color: palette.taglineColor, fontSize: Math.round(10 * scale) },
            ]}
          >
            Cupom verificado e liberado hoje!
          </Text>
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
          <View style={[styles.storePill, { backgroundColor: storeInfo.bg }]}>
            <Text style={[styles.storePillText, { color: storeInfo.color }]}>
              {storeInfo.label}
            </Text>
          </View>
          <Ionicons name="pricetag" size={34} color={palette.ribbonBg} />
          <Text style={[styles.couponTitle, { color: palette.checkTextColor }]}>
            {coupon.title}
          </Text>
          <Text style={[styles.couponDesc, { color: palette.taglineColor }]}>
            {coupon.description}
          </Text>

          <View
            style={[
              styles.couponCodeBox,
              {
                backgroundColor: palette.priceSplashBg,
                borderColor: palette.priceSplashBorder,
              },
            ]}
          >
            <Text style={[styles.couponCodeLabel, { color: palette.priceLabelColor }]}>
              USE O CÓDIGO:
            </Text>
            <Text style={[styles.couponCodeValue, { color: palette.priceValueColor }]}>
              {coupon.code}
            </Text>
          </View>

          <Text style={[styles.couponMeta, { color: palette.discountBg }]}>
            ⏳ {coupon.expiresLabel}
          </Text>
        </View>

        <View style={styles.bottomBlock}>
          <View style={[styles.ctaPill, { backgroundColor: palette.ctaBg }]}>
            <Text
              style={[
                styles.ctaText,
                { color: palette.ctaText, fontSize: Math.round(13 * scale) },
              ]}
            >
              {ctaText}
            </Text>
          </View>
          <Text
            style={[
              styles.footerBrand,
              { color: palette.footerColor, fontSize: Math.round(9 * scale) },
            ]}
          >
            Link oficial no Story ou na legenda
          </Text>
        </View>
      </View>
    );
  }

  if (!offer) return null;

  const storeInfo = STORE_META[offer.store];
  const tagline = customHeadline || pickHeadline(offer.id || offer.title);
  const savings =
    offer.originalPrice && offer.originalPrice > offer.price
      ? offer.originalPrice - offer.price
      : 0;

  // 3 itens de checklist com bolinha roxa + ✓ (estilo flyer boutique)
  const highlights: string[] = [];
  if (offer.rating && offer.rating >= 4) {
    highlights.push(`Avaliação ${offer.rating.toFixed(1)}★ nota máxima`);
  } else {
    highlights.push(`Loja oficial ${storeInfo.label}`);
  }

  if (offer.sales && offer.sales >= 50) {
    highlights.push(`+${offer.sales.toLocaleString('pt-BR')} unidades vendidas`);
  } else if (offer.discountPercent >= 5) {
    highlights.push(`Super desconto de ${offer.discountPercent}% OFF`);
  } else {
    highlights.push('Oferta verificada hoje');
  }

  if (showCoupon && offer.coupon) {
    highlights.push(`Cupom ativo: ${offer.coupon.toUpperCase()}`);
  } else if (savings >= 5) {
    highlights.push(`Economize R$ ${savings.toFixed(2).replace('.', ',')} hoje`);
  } else {
    highlights.push('Link oficial com entrega rápida');
  }

  const ctaText =
    ctaMode === 'instagram'
      ? 'Garanta já no link do Story! ♥'
      : 'Garanta já o seu! ♥';

  return (
    <View
      collapsable={false}
      style={[
        styles.canvas,
        {
          width,
          height,
          backgroundColor: palette.bg,
          padding: Math.round(12 * scale),
        },
      ]}
    >
      <View style={[styles.orbTop, { backgroundColor: palette.orbTop }]} />
      <View style={[styles.orbBottom, { backgroundColor: palette.orbBottom }]} />

      {/* Topo estilo faixa pincel roxa (Luenandavariedades -> OfertaPro / @marca) */}
      <View style={styles.brandHeader}>
        <View style={[styles.ribbonPill, { backgroundColor: palette.ribbonBg }]}>
          <Text
            style={[
              styles.ribbonTitle,
              { color: palette.ribbonText, fontSize: Math.round(16 * scale) },
            ]}
            numberOfLines={1}
          >
            {cleanBrand}
          </Text>
        </View>
        <Text
          style={[
            styles.tagline,
            { color: palette.taglineColor, fontSize: Math.round(9.5 * scale) },
          ]}
          numberOfLines={1}
        >
          {tagline}
        </Text>
      </View>

      {/* Card da foto com selos % OFF, Loja e Estrelas */}
      <View
        style={[
          styles.photoCard,
          {
            backgroundColor: '#FFFFFF',
            borderColor: palette.cardBorder,
          },
        ]}
      >
        <Image
          source={{ uri: offer.imageUrl }}
          style={[styles.productImage, { height: Math.round(158 * scale) }]}
          resizeMode="contain"
        />

        {offer.discountPercent > 0 ? (
          <View style={[styles.discountBadge, { backgroundColor: palette.discountBg }]}>
            <Text
              style={[
                styles.discountBadgeText,
                { color: palette.discountText, fontSize: Math.round(11 * scale) },
              ]}
            >
              -{offer.discountPercent}% OFF
            </Text>
          </View>
        ) : null}

        <View style={[styles.storeCornerBadge, { backgroundColor: storeInfo.bg }]}>
          <Text
            style={[
              styles.storePillText,
              { color: storeInfo.color, fontSize: Math.round(9 * scale) },
            ]}
          >
            {storeInfo.label}
          </Text>
        </View>

        {offer.rating && offer.rating >= 4 ? (
          <View style={styles.ratingBadge}>
            <Ionicons name="star" size={10} color="#FACC15" />
            <Text style={styles.ratingText}>{offer.rating.toFixed(1)}</Text>
          </View>
        ) : null}
      </View>

      {/* Faixa roxa com título do produto */}
      <View style={[styles.titleBanner, { backgroundColor: palette.titleBannerBg }]}>
        <Text
          style={[
            styles.productTitle,
            { color: palette.titleBannerText, fontSize: Math.round(11.5 * scale) },
          ]}
          numberOfLines={2}
        >
          {offer.title}
        </Text>
      </View>

      {/* Checklist de 3 benefícios com bolinha roxa + ✓ */}
      <View style={styles.checklistWrap}>
        {highlights.map((item, idx) => (
          <View
            key={idx}
            style={[
              styles.checkPill,
              {
                backgroundColor: palette.checkPillBg,
                borderColor: palette.checkPillBorder,
              },
            ]}
          >
            <View
              style={[
                styles.checkCircle,
                { backgroundColor: palette.checkCircleBg },
              ]}
            >
              <Ionicons name="checkmark" size={10} color="#FFFFFF" />
            </View>
            <Text
              style={[
                styles.checkText,
                { color: palette.checkTextColor, fontSize: Math.round(10 * scale) },
              ]}
              numberOfLines={1}
            >
              {item}
            </Text>
          </View>
        ))}
      </View>

      {/* Splash de preço "Por apenas: R$ XX,XX" */}
      <View
        style={[
          styles.priceSplash,
          {
            backgroundColor: palette.priceSplashBg,
            borderColor: palette.priceSplashBorder,
          },
        ]}
      >
        {offer.originalPrice && offer.originalPrice > offer.price ? (
          <Text
            style={[
              styles.oldPrice,
              { color: palette.oldPriceColor, fontSize: Math.round(9.5 * scale) },
            ]}
          >
            De R$ {offer.originalPrice.toFixed(2).replace('.', ',')}
          </Text>
        ) : null}
        <Text
          style={[
            styles.porApenas,
            { color: palette.priceLabelColor, fontSize: Math.round(11 * scale) },
          ]}
        >
          Por apenas:
        </Text>
        <Text
          style={[
            styles.newPrice,
            { color: palette.priceValueColor, fontSize: Math.round(28 * scale) },
          ]}
        >
          R$ {offer.price.toFixed(2).replace('.', ',')}
        </Text>
      </View>

      {/* Faixa amarela inferior "Garanta já o seu! ♥" */}
      <View style={styles.bottomBlock}>
        <View style={[styles.ctaPill, { backgroundColor: palette.ctaBg }]}>
          <Text
            style={[
              styles.ctaText,
              { color: palette.ctaText, fontSize: Math.round(12.5 * scale) },
            ]}
          >
            {ctaText}
          </Text>
        </View>
        <Text
          style={[
            styles.footerBrand,
            { color: palette.footerColor, fontSize: Math.round(8.5 * scale) },
          ]}
        >
          Link na legenda ou Story • Preço sujeito a alteração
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
    gap: 5,
  },
  orbTop: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    top: -65,
    right: -55,
    opacity: 0.45,
  },
  orbBottom: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    bottom: -75,
    left: -60,
    opacity: 0.35,
  },
  brandHeader: {
    alignItems: 'center',
    gap: 3,
    zIndex: 2,
  },
  ribbonPill: {
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderRadius: 999,
    minWidth: '82%',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '-1.5deg' }],
  },
  ribbonTitle: {
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  tagline: {
    fontWeight: '700',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  photoCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 6,
    position: 'relative',
    overflow: 'hidden',
    zIndex: 2,
  },
  productImage: {
    width: '100%',
  },
  discountBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FDE047',
    transform: [{ rotate: '-6deg' }],
  },
  discountBadgeText: {
    fontWeight: '900',
  },
  storeCornerBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  storePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  storePillText: {
    fontWeight: '900',
  },
  ratingBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#3B0764',
    borderWidth: 1,
    borderColor: '#FACC15',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  titleBanner: {
    borderRadius: 11,
    paddingVertical: 6,
    paddingHorizontal: 10,
    zIndex: 2,
  },
  productTitle: {
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 15,
  },
  checklistWrap: {
    gap: 4,
    zIndex: 2,
  },
  checkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  checkCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    flex: 1,
    fontWeight: '800',
  },
  priceSplash: {
    borderRadius: 16,
    borderWidth: 2.5,
    paddingVertical: 7,
    paddingHorizontal: 10,
    alignItems: 'center',
    transform: [{ rotate: '-1deg' }],
    zIndex: 2,
  },
  oldPrice: {
    textDecorationLine: 'line-through',
    fontWeight: '700',
  },
  porApenas: {
    fontWeight: '900',
    fontStyle: 'italic',
  },
  newPrice: {
    fontWeight: '900',
    letterSpacing: -0.6,
    marginTop: -2,
  },
  bottomBlock: {
    alignItems: 'center',
    gap: 3,
    zIndex: 2,
  },
  ctaPill: {
    width: '92%',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: 'center',
  },
  ctaText: {
    fontWeight: '900',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  footerBrand: {
    fontWeight: '700',
    opacity: 0.9,
  },
  couponMainCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'center',
    gap: 8,
    zIndex: 2,
  },
  couponTitle: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  couponDesc: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
  couponCodeBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: 'dashed',
    paddingVertical: 12,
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
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  couponMeta: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
});
