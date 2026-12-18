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
  { id: 'roxo', label: 'Floral VIP', swatch: '#7C3AED' },
  { id: 'relampago', label: 'Relâmpago', swatch: '#C2410C' },
  { id: 'clean', label: 'Clean', swatch: '#F6F4FA' },
  { id: 'black', label: 'Black', swatch: '#18181B' },
];

export const STORY_HEADLINES = [
  'ACHADINHO IMPERDÍVEL',
  'OFERTA VERIFICADA HOJE',
  'PREÇO DESPENCOU HOJE',
  'MENOR PREÇO DO DIA',
  'DESTAQUE DA VITRINE',
  'CORRE QUE ACABA RÁPIDO',
];

interface TemplatePalette {
  bg: string;
  orbTop: string;
  orbBottom: string;
  crownColor: string;
  brandColor: string;
  taglineColor: string;
  heartOutlineColor: string;
  cardBg: string;
  cardBorder: string;
  titleStripBg: string;
  titleStripBorder: string;
  titleTextColor: string;
  dividerColor: string;
  checkCircleBg: string;
  checkPillBg: string;
  checkPillBorder: string;
  checkTextColor: string;
  oldPriceColor: string;
  priceLabelColor: string;
  priceValueColor: string;
  savingsBg: string;
  savingsText: string;
  discountBg: string;
  storeBadgeBg: string;
  ctaBg: string;
  ctaText: string;
  subPillBg: string;
  subPillText: string;
  footerColor: string;
}

const PALETTES: Record<StoryTemplateId, TemplatePalette> = {
  roxo: {
    bg: '#F5EFFC',
    orbTop: '#DDD6FE',
    orbBottom: '#E9D5FF',
    crownColor: '#D97706',
    brandColor: '#4C1D95',
    taglineColor: '#6D28D9',
    heartOutlineColor: '#4C1D95',
    cardBg: '#FFFFFF',
    cardBorder: '#C4B5FD',
    titleStripBg: '#F3EEFB',
    titleStripBorder: '#C4B5FD',
    titleTextColor: '#1E1B4B',
    dividerColor: '#D8CCF0',
    checkCircleBg: '#6D28D9',
    checkPillBg: '#FFFFFF',
    checkPillBorder: '#E9D5FF',
    checkTextColor: '#1E1B4B',
    oldPriceColor: '#64748B',
    priceLabelColor: '#1E1B4B',
    priceValueColor: '#4C1D95',
    savingsBg: '#D1FAE5',
    savingsText: '#065F46',
    discountBg: '#EA580C',
    storeBadgeBg: '#6D28D9',
    ctaBg: '#F59E0B',
    ctaText: '#1E1B4B',
    subPillBg: '#FFFFFF',
    subPillText: '#4C1D95',
    footerColor: '#5B4B7A',
  },
  relampago: {
    bg: '#FFF7ED',
    orbTop: '#FED7AA',
    orbBottom: '#FECACA',
    crownColor: '#C2410C',
    brandColor: '#9A3412',
    taglineColor: '#C2410C',
    heartOutlineColor: '#9A3412',
    cardBg: '#FFFFFF',
    cardBorder: '#FDBA74',
    titleStripBg: '#FFF7ED',
    titleStripBorder: '#FDBA74',
    titleTextColor: '#431407',
    dividerColor: '#FED7AA',
    checkCircleBg: '#C2410C',
    checkPillBg: '#FFFFFF',
    checkPillBorder: '#FED7AA',
    checkTextColor: '#431407',
    oldPriceColor: '#78716C',
    priceLabelColor: '#7C2D12',
    priceValueColor: '#C2410C',
    savingsBg: '#D1FAE5',
    savingsText: '#065F46',
    discountBg: '#C2410C',
    storeBadgeBg: '#7C2D12',
    ctaBg: '#047857',
    ctaText: '#FFFFFF',
    subPillBg: '#FFFFFF',
    subPillText: '#9A3412',
    footerColor: '#7C2D12',
  },
  clean: {
    bg: '#F8FAFC',
    orbTop: '#EDE9FE',
    orbBottom: '#E2E8F0',
    crownColor: '#D97706',
    brandColor: '#181226',
    taglineColor: '#6D28D9',
    heartOutlineColor: '#6D28D9',
    cardBg: '#FFFFFF',
    cardBorder: '#E2E8F0',
    titleStripBg: '#F8FAFC',
    titleStripBorder: '#E2E8F0',
    titleTextColor: '#181226',
    dividerColor: '#CBD5E1',
    checkCircleBg: '#6D28D9',
    checkPillBg: '#FFFFFF',
    checkPillBorder: '#E2E8F0',
    checkTextColor: '#181226',
    oldPriceColor: '#64748B',
    priceLabelColor: '#334155',
    priceValueColor: '#181226',
    savingsBg: '#D1FAE5',
    savingsText: '#065F46',
    discountBg: '#C2410C',
    storeBadgeBg: '#6D28D9',
    ctaBg: '#047857',
    ctaText: '#FFFFFF',
    subPillBg: '#FFFFFF',
    subPillText: '#4C4363',
    footerColor: '#64748B',
  },
  black: {
    bg: '#0D0A14',
    orbTop: '#3B0764',
    orbBottom: '#2E1065',
    crownColor: '#FBBF24',
    brandColor: '#F5F3FF',
    taglineColor: '#C4B5FD',
    heartOutlineColor: '#A78BFA',
    cardBg: '#FFFFFF',
    cardBorder: '#5B4394',
    titleStripBg: '#201832',
    titleStripBorder: '#2E2445',
    titleTextColor: '#F5F3FF',
    dividerColor: '#2E2445',
    checkCircleBg: '#7C3AED',
    checkPillBg: '#161122',
    checkPillBorder: '#2E2445',
    checkTextColor: '#F5F3FF',
    oldPriceColor: '#82759E',
    priceLabelColor: '#B8AED0',
    priceValueColor: '#F5F3FF',
    savingsBg: 'rgba(16, 185, 129, 0.16)',
    savingsText: '#34D399',
    discountBg: '#C2410C',
    storeBadgeBg: '#7C3AED',
    ctaBg: '#047857',
    ctaText: '#FFFFFF',
    subPillBg: '#161122',
    subPillText: '#C4B5FD',
    footerColor: '#82759E',
  },
};

function pickHeadline(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return STORY_HEADLINES[hash % STORY_HEADLINES.length];
}

/**
 * Truncamento por palavra inteira (máximo ~52 caracteres) para nunca cortar
 * palavras ao meio ("K...") nem deixar espaço antes das reticências.
 */
function truncateByWholeWords(text: string, maxChars = 54): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const words = clean.split(' ');
  let out = '';
  for (const word of words) {
    const candidate = out ? `${out} ${word}` : word;
    if (candidate.length > maxChars - 1) break;
    out = candidate;
  }
  return `${(out || clean.slice(0, maxChars - 1)).replace(/[,;:\-–—/\s]+$/, '')}…`;
}

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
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
 * Arte vertical 9:16 editorial (Stories & WhatsApp Status) com zonas de
 * segurança reais, ícones vetoriais (sem emojis do sistema) e tipografia tabular.
 */
export function StoryArtCard({
  offer,
  coupon,
  template,
  ctaMode,
  width = 280,
  brandName,
  customHeadline,
  showCoupon = true,
}: StoryArtCardProps) {
  const palette = PALETTES[template];
  const height = Math.round((width * 16) / 9);
  const scale = width / 280;
  const cleanBrand = brandName?.trim() || 'OfertaPro';

  // Zonas de segurança (respiro superior ~8.5% e inferior ~10% para UI do Stories/Status)
  const padTop = Math.round(height * 0.085);
  const padBottom = Math.round(height * 0.095);
  const padH = Math.round(13 * scale);

  if (coupon) {
    const storeInfo = STORE_META[coupon.store];
    const subCtaText =
      ctaMode === 'instagram'
        ? 'TOQUE NO LINK DO STORY PARA ATIVAR'
        : 'TOQUE NO LINK ABAIXO PARA ATIVAR';

    return (
      <View
        collapsable={false}
        style={[
          styles.canvas,
          {
            width,
            height,
            backgroundColor: palette.bg,
            paddingTop: padTop,
            paddingBottom: padBottom,
            paddingHorizontal: padH,
          },
        ]}
      >
        <View style={[styles.orbTop, { backgroundColor: palette.orbTop }]} />
        <View style={[styles.orbBottom, { backgroundColor: palette.orbBottom }]} />

        {/* Cabeçalho editorial */}
        <View style={styles.brandHeader}>
          <Ionicons name="ribbon" size={Math.round(14 * scale)} color={palette.crownColor} />
          <Text
            style={[
              styles.brandTitle,
              { color: palette.brandColor, fontSize: Math.round(21 * scale) },
            ]}
            numberOfLines={1}
          >
            {cleanBrand}
          </Text>
          <View style={styles.taglineRow}>
            <Ionicons name="sparkles" size={Math.round(9 * scale)} color={palette.crownColor} />
            <Text
              style={[
                styles.tagline,
                { color: palette.taglineColor, fontSize: Math.round(8.5 * scale) },
              ]}
              numberOfLines={1}
            >
              CUPOM VERIFICADO HOJE
            </Text>
            <Ionicons name="sparkles" size={Math.round(9 * scale)} color={palette.crownColor} />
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
          <View style={[styles.storePill, { backgroundColor: palette.storeBadgeBg }]}>
            <Ionicons name="bag-handle" size={Math.round(9 * scale)} color="#FFFFFF" />
            <Text style={[styles.storePillText, { fontSize: Math.round(8.5 * scale) }]}>
              {storeInfo.label.toUpperCase()}
            </Text>
          </View>
          <Ionicons name="pricetag" size={Math.round(30 * scale)} color={palette.crownColor} />
          <Text
            style={[
              styles.couponTitle,
              { color: '#1E1B4B', fontSize: Math.round(14 * scale) },
            ]}
          >
            {coupon.title}
          </Text>
          <Text
            style={[
              styles.couponDesc,
              { color: '#4C4363', fontSize: Math.round(10 * scale) },
            ]}
          >
            {coupon.description}
          </Text>

          <View
            style={[
              styles.couponCodeBox,
              {
                backgroundColor: palette.titleStripBg,
                borderColor: palette.cardBorder,
              },
            ]}
          >
            <Text style={[styles.couponCodeLabel, { color: palette.taglineColor }]}>
              USE O CÓDIGO:
            </Text>
            <Text
              style={[
                styles.couponCodeValue,
                { color: palette.priceValueColor, fontSize: Math.round(19 * scale) },
              ]}
            >
              {coupon.code}
            </Text>
          </View>

          <View style={styles.couponMetaRow}>
            <Ionicons name="time-outline" size={Math.round(12 * scale)} color={palette.savingsText} />
            <Text style={[styles.couponMeta, { color: palette.savingsText }]}>
              {coupon.expiresLabel}
            </Text>
          </View>
        </View>

        <View style={styles.bottomBlock}>
          <View style={[styles.ctaPill, { backgroundColor: palette.ctaBg }]}>
            <Text
              style={[
                styles.ctaText,
                { color: palette.ctaText, fontSize: Math.round(11.5 * scale) },
              ]}
              numberOfLines={1}
            >
              GARANTA JÁ O SEU!
            </Text>
            <Ionicons name="heart" size={Math.round(12 * scale)} color={palette.ctaText} />
          </View>
          <View style={[styles.subPill, { backgroundColor: palette.subPillBg }]}>
            <Ionicons
              name="arrow-forward-circle"
              size={Math.round(11 * scale)}
              color={palette.subPillText}
            />
            <Text
              style={[
                styles.subPillText,
                { color: palette.subPillText, fontSize: Math.round(7.8 * scale) },
              ]}
              numberOfLines={1}
            >
              {subCtaText}
            </Text>
          </View>
          <Text
            style={[
              styles.footerBrand,
              { color: palette.footerColor, fontSize: Math.round(7.2 * scale) },
            ]}
            numberOfLines={1}
          >
            {cleanBrand} • Achadinhos & Cupons • Preço sujeito à alteração
          </Text>
        </View>
      </View>
    );
  }

  if (!offer) return null;

  const storeInfo = STORE_META[offer.store];
  const tagline = (customHeadline || pickHeadline(offer.id || offer.title)).toUpperCase();
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;
  const safeTitle = truncateByWholeWords(offer.title, 54);

  // Até 3 pílulas de destaque (sem repetir "Economize R$ ..." que já aparece no bloco de preço)
  const highlights: string[] = [];
  highlights.push(`Loja oficial ${storeInfo.label}`);
  if (offer.discountPercent >= 5) {
    highlights.push(`Desconto de ${offer.discountPercent}% OFF`);
  } else {
    highlights.push('Oferta em destaque');
  }
  if (showCoupon && offer.coupon) {
    highlights.push(`Cupom: ${offer.coupon.toUpperCase()}`);
  } else if (offer.rating && offer.rating >= 4) {
    highlights.push(`Avaliação ${offer.rating.toFixed(1)} ★`);
  } else {
    highlights.push('Por tempo limitado');
  }

  const subCtaText =
    ctaMode === 'instagram'
      ? 'TOQUE NO LINK DO STORY PARA COMPRAR'
      : 'TOQUE NO LINK ABAIXO PARA COMPRAR';

  return (
    <View
      collapsable={false}
      style={[
        styles.canvas,
        {
          width,
          height,
          backgroundColor: palette.bg,
          paddingTop: padTop,
          paddingBottom: padBottom,
          paddingHorizontal: padH,
        },
      ]}
    >
      <View style={[styles.orbTop, { backgroundColor: palette.orbTop }]} />
      <View style={[styles.orbBottom, { backgroundColor: palette.orbBottom }]} />

      {/* 1. Cabeçalho editorial com coroa dourada + marca serifada + subtítulo com brilhos */}
      <View style={styles.brandHeader}>
        <View style={styles.heartCorner}>
          <Ionicons
            name="heart-outline"
            size={Math.round(15 * scale)}
            color={palette.heartOutlineColor}
          />
        </View>
        <Ionicons name="ribbon" size={Math.round(13 * scale)} color={palette.crownColor} />
        <Text
          style={[
            styles.brandTitle,
            { color: palette.brandColor, fontSize: Math.round(21 * scale) },
          ]}
          numberOfLines={1}
        >
          {cleanBrand}
        </Text>
        <View style={styles.taglineRow}>
          <Ionicons name="sparkles" size={Math.round(8.5 * scale)} color={palette.crownColor} />
          <Text
            style={[
              styles.tagline,
              { color: palette.taglineColor, fontSize: Math.round(8 * scale) },
            ]}
            numberOfLines={1}
          >
            {tagline}
          </Text>
          <Ionicons name="sparkles" size={Math.round(8.5 * scale)} color={palette.crownColor} />
        </View>
      </View>

      {/* 2. Card central branco com foto full-width, selos com inset 10px e faixa de título */}
      <View
        style={[
          styles.photoCard,
          {
            backgroundColor: palette.cardBg,
            borderColor: palette.cardBorder,
          },
        ]}
      >
        <View style={styles.imageFrame}>
          <Image
            source={{ uri: offer.imageUrl }}
            style={[styles.productImage, { height: Math.round(166 * scale) }]}
            resizeMode="contain"
          />

          {/* Selo -XX% OFF dentro da foto (inset 10px) */}
          {offer.discountPercent > 0 ? (
            <View style={[styles.discountBadge, { backgroundColor: palette.discountBg }]}>
              <Text
                style={[
                  styles.discountBadgeText,
                  { fontSize: Math.round(9.5 * scale) },
                ]}
              >
                -{offer.discountPercent}% OFF
              </Text>
            </View>
          ) : null}

          {/* Selo Loja com ícone vetorial dentro da foto (inset 10px) */}
          <View style={[styles.storeCornerBadge, { backgroundColor: palette.storeBadgeBg }]}>
            <Ionicons name="bag-handle" size={Math.round(8.5 * scale)} color="#FFFFFF" />
            <Text style={[styles.storePillText, { fontSize: Math.round(8 * scale) }]}>
              {storeInfo.label.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Faixa de título dentro do card, truncada por palavra inteira (máx. 2 linhas) */}
        <View
          style={[
            styles.titleStrip,
            {
              backgroundColor: palette.titleStripBg,
              borderColor: palette.titleStripBorder,
            },
          ]}
        >
          <Text
            style={[
              styles.productTitle,
              { color: palette.titleTextColor, fontSize: Math.round(10.2 * scale) },
            ]}
            numberOfLines={2}
          >
            {safeTitle}
          </Text>
        </View>
      </View>

      {/* 3. Bloco de Destaques (46%) e Preço (54%) divididos por linha vertical */}
      <View style={styles.splitRow}>
        <View style={styles.highlightsCol}>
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
              <View style={[styles.checkCircle, { backgroundColor: palette.checkCircleBg }]}>
                <Ionicons name="checkmark" size={Math.round(8.5 * scale)} color="#FFFFFF" />
              </View>
              <Text
                style={[
                  styles.checkText,
                  { color: palette.checkTextColor, fontSize: Math.round(8.3 * scale) },
                ]}
                numberOfLines={1}
              >
                {item}
              </Text>
            </View>
          ))}
        </View>

        <View style={[styles.verticalDivider, { backgroundColor: palette.dividerColor }]} />

        <View style={styles.priceCol}>
          {hasOldPrice ? (
            <Text
              style={[
                styles.oldPricePrefix,
                { color: palette.oldPriceColor, fontSize: Math.round(8.5 * scale) },
              ]}
              numberOfLines={1}
            >
              De{' '}
              <Text style={styles.oldPriceStrike}>{formatBRL(offer.originalPrice!)}</Text>
            </Text>
          ) : null}

          <Text
            style={[
              styles.porApenas,
              { color: palette.priceLabelColor, fontSize: Math.round(8.5 * scale) },
            ]}
          >
            POR APENAS:
          </Text>

          <Text
            style={[
              styles.newPrice,
              { color: palette.priceValueColor, fontSize: Math.round(23 * scale) },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatBRL(offer.price)}
          </Text>

          {savings >= 1 ? (
            <View style={[styles.savingsPill, { backgroundColor: palette.savingsBg }]}>
              <Text
                style={[
                  styles.savingsText,
                  { color: palette.savingsText, fontSize: Math.round(7.6 * scale) },
                ]}
                numberOfLines={1}
              >
                ECONOMIZE {formatBRL(savings)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* 4. CTA em linha única + sub-pílula de link + rodapé discreto (na zona segura) */}
      <View style={styles.bottomBlock}>
        <View style={[styles.ctaPill, { backgroundColor: palette.ctaBg }]}>
          <Text
            style={[
              styles.ctaText,
              { color: palette.ctaText, fontSize: Math.round(11.2 * scale) },
            ]}
            numberOfLines={1}
          >
            GARANTA JÁ O SEU!
          </Text>
          <Ionicons name="heart" size={Math.round(11.5 * scale)} color={palette.ctaText} />
        </View>

        <View style={[styles.subPill, { backgroundColor: palette.subPillBg }]}>
          <Ionicons
            name="arrow-forward-circle"
            size={Math.round(10.5 * scale)}
            color={palette.subPillText}
          />
          <Text
            style={[
              styles.subPillText,
              { color: palette.subPillText, fontSize: Math.round(7.4 * scale) },
            ]}
            numberOfLines={1}
          >
            {subCtaText}
          </Text>
        </View>

        <Text
          style={[
            styles.footerBrand,
            { color: palette.footerColor, fontSize: Math.round(7 * scale) },
          ]}
          numberOfLines={1}
        >
          {cleanBrand} • Achadinhos & Cupons • Preço sujeito à alteração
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
    width: 150,
    height: 150,
    borderRadius: 75,
    top: -60,
    left: -55,
    opacity: 0.45,
  },
  orbBottom: {
    position: 'absolute',
    width: 165,
    height: 165,
    borderRadius: 83,
    bottom: -65,
    right: -55,
    opacity: 0.4,
  },
  brandHeader: {
    alignItems: 'center',
    position: 'relative',
    zIndex: 2,
    gap: 1,
  },
  heartCorner: {
    position: 'absolute',
    right: 2,
    top: 6,
  },
  brandTitle: {
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tagline: {
    fontWeight: '800',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  photoCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 7,
    gap: 6,
    zIndex: 2,
  },
  imageFrame: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    position: 'relative',
    padding: 4,
  },
  productImage: {
    width: '100%',
    borderRadius: 10,
  },
  discountBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  discountBadgeText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  storeCornerBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  storePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  storePillText: {
    color: '#FFFFFF',
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  titleStrip: {
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  productTitle: {
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 13.5,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    zIndex: 2,
  },
  highlightsCol: {
    width: '47%',
    gap: 4,
  },
  checkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 3.5,
    paddingHorizontal: 6,
  },
  checkCircle: {
    width: 13,
    height: 13,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    flex: 1,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  verticalDivider: {
    width: 1,
    alignSelf: 'stretch',
    marginVertical: 4,
  },
  priceCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  oldPricePrefix: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  oldPriceStrike: {
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  porApenas: {
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  newPrice: {
    fontWeight: '900',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  savingsPill: {
    marginTop: 2,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  savingsText: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  bottomBlock: {
    alignItems: 'center',
    gap: 4,
    zIndex: 2,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    width: '90%',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  ctaText: {
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  subPillText: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  footerBrand: {
    fontWeight: '600',
    opacity: 0.85,
    textAlign: 'center',
  },
  couponMainCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    alignItems: 'center',
    gap: 7,
    zIndex: 2,
  },
  couponTitle: {
    fontWeight: '900',
    textAlign: 'center',
  },
  couponDesc: {
    textAlign: 'center',
    lineHeight: 14,
  },
  couponCodeBox: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 2,
  },
  couponCodeLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  couponCodeValue: {
    fontWeight: '900',
    letterSpacing: 1.4,
    fontVariant: ['tabular-nums'],
  },
  couponMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  couponMeta: {
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
});
