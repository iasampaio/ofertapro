import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { AdBanner } from '../components/AdBanner';
import { OfferCard } from '../components/OfferCard';
import {
  STORY_TEMPLATES,
  StoryArtCard,
  StoryTemplateId,
} from '../components/StoryArtCard';
import { StoryArtModal } from '../components/StoryArtModal';
import { api, Offer, StoreCoupon, StoreId } from '../services/api';
import { STORE_META, useTheme } from '../theme';

const STORES: Array<{ id: StoreId | 'all'; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'shopee', label: 'Shopee' },
  { id: 'lomadee', label: 'Lomadee' },
  { id: 'mercadolivre', label: 'Mercado Livre' },
  { id: 'amazon', label: 'Amazon' },
  { id: 'aliexpress', label: 'AliExpress' },
];

type ShowcaseSection = 'stories' | 'offers' | 'coupons';

interface ShowcaseScreenProps {
  isPro: boolean;
}

export function ShowcaseScreen({ isPro }: ShowcaseScreenProps) {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();

  // Já abre na Vitrine com opção direta de Artes Story, Achadinhos e Cupons
  const [section, setSection] = useState<ShowcaseSection>('stories');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [coupons, setCoupons] = useState<StoreCoupon[]>([]);
  const [query, setQuery] = useState('');
  const [selectedStore, setSelectedStore] = useState<StoreId | 'all'>('all');
  const [loading, setLoading] = useState(true);

  const [selectedTemplate, setSelectedTemplate] = useState<StoryTemplateId>('roxo');
  const [storyOffer, setStoryOffer] = useState<Offer | null>(null);
  const [storyCoupon, setStoryCoupon] = useState<StoreCoupon | null>(null);

  const feedArtWidth = Math.min(270, Math.max(215, screenWidth - 76));

  async function loadData() {
    setLoading(true);
    try {
      if (section === 'coupons') {
        const res = await api.getCoupons(selectedStore);
        setCoupons(res.coupons);
      } else {
        const stores = selectedStore === 'all' ? [] : [selectedStore];
        const res = await api.getShowcase(query, stores);
        setOffers(res.offers);
      }
    } catch {
      Alert.alert(
        'Servidor offline',
        'Não foi possível conectar ao servidor agora. Tente atualizar em alguns segundos.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [selectedStore, section]);

  async function handleOpenOffer(offer: Offer) {
    const canOpen = await Linking.canOpenURL(offer.affiliateUrl);
    if (canOpen) {
      Linking.openURL(offer.affiliateUrl);
    } else {
      Alert.alert('Link da Oferta', offer.affiliateUrl);
    }
  }

  function handleOpenStoryForOffer(offer: Offer) {
    setStoryCoupon(null);
    setStoryOffer(offer);
  }

  function handleOpenStoryForCoupon(coupon: StoreCoupon) {
    setStoryOffer(null);
    setStoryCoupon(coupon);
  }

  async function handleCopyAndUseCoupon(coupon: StoreCoupon) {
    await Clipboard.setStringAsync(coupon.code);
    Alert.alert(
      `Cupom ${coupon.code} copiado! 🎟️`,
      'Cole o código no carrinho da loja para aplicar o desconto.',
      [
        { text: 'Fechar', style: 'cancel' },
        {
          text: 'Abrir Loja',
          onPress: () => Linking.openURL(coupon.affiliateUrl),
        },
      ]
    );
  }

  async function handlePostCouponManually(coupon: StoreCoupon) {
    const storeLabel = STORE_META[coupon.store].label.toUpperCase();
    const text = [
      `🎟️ *CUPOM LIBERADO NA ${storeLabel}!*`,
      '',
      `🔥 *${coupon.title}*`,
      coupon.description,
      coupon.minSpend ? `📌 ${coupon.minSpend}` : '',
      '',
      `🏷️ Código: *${coupon.code}*`,
      `👉 Ative aqui: ${coupon.affiliateUrl}`,
      '',
      '⚠️ _Corra antes que o cupom esgote!_',
    ]
      .filter(Boolean)
      .join('\n');

    await Clipboard.setStringAsync(text);
    await Share.share({ message: text });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Vitrine & Artes Story
          </Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]}>
            Pronto para Status WhatsApp e Instagram Stories
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.75}
          style={[styles.refreshBtn, { backgroundColor: colors.primarySoft }]}
          onPress={loadData}
        >
          <Ionicons name="refresh" size={15} color={colors.primaryDark} />
          <Text style={[styles.refreshText, { color: colors.primaryDark }]}>
            Atualizar
          </Text>
        </TouchableOpacity>
      </View>

      {/* Abas: Artes Story | Achadinhos | Cupons */}
      <View style={[styles.segmentRow, { backgroundColor: colors.primarySoft }]}>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            section === 'stories' && { backgroundColor: colors.primary },
          ]}
          onPress={() => setSection('stories')}
        >
          <Text
            style={[
              styles.segmentText,
              { color: section === 'stories' ? '#FFFFFF' : colors.primaryDark },
            ]}
          >
            🎨 Artes Story
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.segmentBtn,
            section === 'offers' && { backgroundColor: colors.primary },
          ]}
          onPress={() => setSection('offers')}
        >
          <Text
            style={[
              styles.segmentText,
              { color: section === 'offers' ? '#FFFFFF' : colors.primaryDark },
            ]}
          >
            🛍️ Lista
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.segmentBtn,
            section === 'coupons' && { backgroundColor: colors.primary },
          ]}
          onPress={() => setSection('coupons')}
        >
          <Text
            style={[
              styles.segmentText,
              { color: section === 'coupons' ? '#FFFFFF' : colors.primaryDark },
            ]}
          >
            🎟️ Cupons
          </Text>
        </TouchableOpacity>
      </View>

      {section !== 'coupons' ? (
        <View style={styles.searchRow}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholderTextColor={colors.textMuted}
            placeholder="Buscar fone, air fryer, teclado, whey..."
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={loadData}
            returnKeyType="search"
          />
          <TouchableOpacity
            style={[styles.searchBtn, { backgroundColor: colors.primary }]}
            onPress={loadData}
          >
            <Text style={styles.searchBtnText}>Buscar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text
          style={[
            styles.couponNote,
            { backgroundColor: colors.primarySoft, color: colors.primaryDark },
          ]}
        >
          💡 Escolha qualquer cupom para copiar, postar em texto ou gerar a Arte Story pronta!
        </Text>
      )}

      {/* Filtros de loja */}
      <View style={styles.chipsRow}>
        {STORES.map((s) => {
          const active = selectedStore === s.id;
          return (
            <TouchableOpacity
              key={s.id}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setSelectedStore(s.id)}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? '#FFFFFF' : colors.textMuted },
                ]}
              >
                {s.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Seletor rápido de tema das artes quando estiver em Artes Story */}
      {section === 'stories' ? (
        <View style={styles.templateBar}>
          {STORY_TEMPLATES.map((t) => {
            const active = selectedTemplate === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                activeOpacity={0.8}
                onPress={() => setSelectedTemplate(t.id)}
                style={[
                  styles.templateBtn,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: t.swatch, borderColor: colors.border },
                  ]}
                />
                <Text
                  style={[
                    styles.templateLabel,
                    { color: active ? colors.primaryDark : colors.text },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      <AdBanner isPro={isPro} />

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 32 }} />
      ) : section === 'stories' ? (
        <FlatList
          data={offers}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
          renderItem={({ item }) => (
            <View
              style={[
                styles.storyFeedCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.92}
                onPress={() => handleOpenStoryForOffer(item)}
                style={styles.storyPreviewCenter}
              >
                <StoryArtCard
                  offer={item}
                  template={selectedTemplate}
                  ctaMode="whatsapp"
                  width={feedArtWidth}
                />
              </TouchableOpacity>

              <View style={styles.storyFeedActions}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[styles.storyPostBtn, { backgroundColor: '#16A34A' }]}
                  onPress={() => handleOpenStoryForOffer(item)}
                >
                  <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
                  <Ionicons name="logo-instagram" size={16} color="#FFFFFF" />
                  <Text style={styles.storyPostBtnText}>
                    Postar no Status / Instagram
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.storyLinkBtn, { backgroundColor: colors.primarySoft }]}
                  onPress={() => handleOpenOffer(item)}
                >
                  <Ionicons name="cart-outline" size={16} color={colors.primaryDark} />
                </TouchableOpacity>
              </View>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 28 }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              Nenhuma oferta encontrada.
            </Text>
          }
        />
      ) : section === 'offers' ? (
        <FlatList
          data={offers}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
          renderItem={({ item }) => (
            <OfferCard
              offer={item}
              primaryLabel="Pegar Oferta 🛒"
              onPrimaryPress={handleOpenOffer}
              secondaryLabel="🎨 Arte Story"
              onSecondaryPress={handleOpenStoryForOffer}
            />
          )}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              Nenhuma oferta encontrada.
            </Text>
          }
        />
      ) : (
        <FlatList
          data={coupons}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
          renderItem={({ item }) => {
            const storeInfo = STORE_META[item.store];
            return (
              <View
                style={[
                  styles.couponCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={styles.couponTop}>
                  <View style={[styles.storeBadge, { backgroundColor: storeInfo.bg }]}>
                    <Text style={[styles.storeBadgeText, { color: storeInfo.color }]}>
                      {storeInfo.label}
                    </Text>
                  </View>
                  <Text style={[styles.expiresText, { color: colors.warning }]}>
                    ⏳ {item.expiresLabel}
                  </Text>
                </View>

                <Text style={[styles.couponTitle, { color: colors.text }]}>
                  {item.title}
                </Text>
                <Text style={[styles.couponDesc, { color: colors.textMuted }]}>
                  {item.description}
                </Text>

                <View
                  style={[
                    styles.codeBox,
                    {
                      borderColor: colors.primary,
                      backgroundColor: colors.primarySoft,
                    },
                  ]}
                >
                  <Text style={[styles.codeText, { color: colors.primaryDark }]}>
                    {item.code}
                  </Text>
                  {item.minSpend ? (
                    <Text style={[styles.minSpendText, { color: colors.textMuted }]}>
                      {item.minSpend}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.couponActions}>
                  <TouchableOpacity
                    style={[styles.couponPrimaryBtn, { backgroundColor: colors.primary }]}
                    onPress={() => handleCopyAndUseCoupon(item)}
                  >
                    <Text style={styles.couponPrimaryText}>Copiar 🛒</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.couponPostBtn, { backgroundColor: colors.save }]}
                    onPress={() => handleOpenStoryForCoupon(item)}
                  >
                    <Text style={styles.couponPostText}>🎨 Arte Story</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.couponShareIconBtn, { backgroundColor: colors.primarySoft }]}
                    onPress={() => handlePostCouponManually(item)}
                  >
                    <Ionicons name="share-social-outline" size={16} color={colors.primaryDark} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              Nenhum cupom disponível para esta loja.
            </Text>
          }
        />
      )}

      {/* Modal de exportação da Arte 9:16 para Status WhatsApp e Instagram Stories */}
      <StoryArtModal
        visible={Boolean(storyOffer || storyCoupon)}
        offer={storyOffer}
        coupon={storyCoupon}
        initialTemplate={selectedTemplate}
        onClose={() => {
          setStoryOffer(null);
          setStoryCoupon(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 12,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  refreshText: {
    fontWeight: '800',
    fontSize: 12,
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    marginBottom: 10,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '800',
  },
  couponNote: {
    fontSize: 12,
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
    fontWeight: '600',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  searchBtn: {
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
  },
  searchBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  templateBar: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  templateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
  },
  templateLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  storyFeedCard: {
    borderRadius: 18,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  storyPreviewCenter: {
    alignItems: 'center',
    marginBottom: 10,
  },
  storyFeedActions: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  storyPostBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
  },
  storyPostBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
  storyLinkBtn: {
    width: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponCard: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
  },
  couponTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  storeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  storeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  expiresText: {
    fontSize: 11,
    fontWeight: '700',
  },
  couponTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  couponDesc: {
    fontSize: 12,
    marginBottom: 10,
  },
  codeBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  codeText: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  minSpendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  couponActions: {
    flexDirection: 'row',
    gap: 8,
  },
  couponPrimaryBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  couponPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  couponPostBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  couponPostText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  couponShareIconBtn: {
    width: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    marginTop: 40,
  },
});
