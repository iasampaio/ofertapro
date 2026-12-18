import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Offer } from '../services/api';
import { STORE_META, useTheme } from '../theme';

interface OfferCardProps {
  offer: Offer;
  primaryLabel: string;
  onPrimaryPress: (offer: Offer) => void;
  secondaryLabel?: string;
  onSecondaryPress?: (offer: Offer) => void;
  showCommission?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (offer: Offer) => void;
}

function truncateByWords(text: string, maxChars = 62): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const words = clean.split(' ');
  let out = '';
  for (const w of words) {
    const candidate = out ? `${out} ${w}` : w;
    if (candidate.length > maxChars - 1) break;
    out = candidate;
  }
  return `${(out || clean.slice(0, maxChars - 1)).replace(/[,;:\-–—/\s]+$/, '')}…`;
}

export function OfferCard({
  offer,
  primaryLabel,
  onPrimaryPress,
  secondaryLabel,
  onSecondaryPress,
  showCommission = false,
  isFavorite = false,
  onToggleFavorite,
}: OfferCardProps) {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const imgSize = isCompact ? 84 : 98;
  const storeInfo = STORE_META[offer.store];
  const displayTitle = truncateByWords(offer.title, 62);

  const savings =
    offer.originalPrice && offer.originalPrice > offer.price
      ? offer.originalPrice - offer.price
      : 0;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          padding: isCompact ? 11 : 13,
          shadowOpacity: colors.cardShadowOpacity,
          elevation: colors.cardShadowOpacity > 0 ? 2 : 0,
        },
      ]}
    >
      <View style={styles.row}>
        <View
          style={[
            styles.imageFrame,
            {
              width: imgSize,
              height: imgSize,
              borderColor: colors.border,
            },
          ]}
        >
          <Image
            source={{ uri: offer.imageUrl }}
            style={styles.image}
            resizeMode="cover"
          />
          {offer.discountPercent > 0 ? (
            <View style={[styles.discountTag, { backgroundColor: colors.dealSolid }]}>
              <Text style={styles.discountTagText}>-{offer.discountPercent}%</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.info}>
          <View style={styles.badgesRowTop}>
            <View style={styles.badges}>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: colors.elevated,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
                  {storeInfo.label}
                </Text>
              </View>
              {showCommission && offer.commissionRate ? (
                <View
                  style={[
                    styles.badge,
                    styles.commissionPill,
                    offer.commissionRate >= 2
                      ? {
                          backgroundColor: colors.successSoft,
                          borderColor: 'rgba(16, 185, 129, 0.3)',
                        }
                      : {
                          backgroundColor: isDark ? '#1D162F' : colors.elevated,
                          borderColor: isDark ? '#332750' : colors.border,
                        },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      {
                        fontVariant: ['tabular-nums'],
                        color:
                          offer.commissionRate >= 2
                            ? colors.save
                            : isDark
                            ? '#94A3B8'
                            : colors.textMuted,
                      },
                    ]}
                  >
                    {offer.commissionRate}% com.
                  </Text>
                </View>
              ) : null}
              {offer.rating ? (
                <View style={styles.metaPill}>
                  <Ionicons name="star" size={11} color="#F59E0B" />
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    {offer.rating.toFixed(1)}
                  </Text>
                </View>
              ) : null}
            </View>
            {onToggleFavorite ? (
              <TouchableOpacity
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => onToggleFavorite(offer)}
              >
                <Ionicons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFavorite ? '#E11D48' : colors.textMuted}
                />
              </TouchableOpacity>
            ) : null}
          </View>

          <Text
            style={[
              styles.title,
              { color: colors.text, fontSize: isCompact ? 13 : 14 },
            ]}
            numberOfLines={2}
          >
            {displayTitle}
          </Text>

          <View style={styles.priceRow}>
            <Text
              style={[
                styles.price,
                { color: colors.text, fontSize: isCompact ? 17 : 19 },
              ]}
            >
              R$ {offer.price.toFixed(2).replace('.', ',')}
            </Text>
            {offer.originalPrice ? (
              <Text style={[styles.originalPrice, { color: isDark ? '#64748B' : colors.textMuted }]}>
                R$ {offer.originalPrice.toFixed(2).replace('.', ',')}
              </Text>
            ) : null}
          </View>

          {savings > 5 ? (
            <Text style={[styles.savings, { color: colors.save }]}>
              Economize R$ {savings.toFixed(2).replace('.', ',')}
            </Text>
          ) : null}

          {offer.coupon ? (
            <View style={styles.couponRow}>
              <Ionicons name="pricetag" size={11} color={colors.primary} />
              <Text style={[styles.coupon, { color: colors.primaryDark }]}>
                Cupom: {offer.coupon}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          activeOpacity={0.78}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          onPress={() => onPrimaryPress(offer)}
        >
          <Ionicons name="rocket-outline" size={15} color="#FFFFFF" />
          <Text style={styles.primaryBtnText} numberOfLines={1}>
            {primaryLabel}
          </Text>
        </TouchableOpacity>

        {secondaryLabel && onSecondaryPress ? (
          <TouchableOpacity
            activeOpacity={0.78}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: 'transparent',
                borderWidth: 1.5,
                borderColor: colors.primary,
              },
            ]}
            onPress={() => onSecondaryPress(offer)}
          >
            <Ionicons
              name={
                secondaryLabel.toLowerCase().includes('arte') ||
                secondaryLabel.toLowerCase().includes('story')
                  ? 'image-outline'
                  : 'share-social-outline'
              }
              size={15}
              color={colors.primaryDark}
            />
            <Text
              style={[styles.secondaryBtnText, { color: colors.primaryDark }]}
              numberOfLines={1}
            >
              {secondaryLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#4C1D95',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  imageFrame: {
    position: 'relative',
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  discountTag: {
    position: 'absolute',
    top: 5,
    left: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountTagText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  badgesRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 5,
  },
  badges: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  commissionPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontWeight: '700',
    marginBottom: 5,
    lineHeight: 19,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  price: {
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  originalPrice: {
    fontSize: 12,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  savings: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  couponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  coupon: {
    fontSize: 11,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  secondaryBtn: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontWeight: '800',
    fontSize: 13,
  },
});
