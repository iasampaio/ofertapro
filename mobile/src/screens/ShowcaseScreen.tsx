import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Linking,
  RefreshControl,
  ScrollView,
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
import { SkeletonLoader } from '../components/SkeletonLoader';
import {
  STORY_TEMPLATES,
  StoryArtCard,
  StoryTemplateId,
} from '../components/StoryArtCard';
import { StoryArtModal } from '../components/StoryArtModal';
import { useToast } from '../components/Toast';
import { api, Offer, StoreCoupon, StoreId } from '../services/api';
import { loadLocalPrefs, saveLocalPrefs } from '../services/localPrefs';
import { STORE_META, useTheme } from '../theme';

const STORES: Array<{ id: StoreId | 'all'; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'shopee', label: 'Shopee' },
  { id: 'lomadee', label: 'Lomadee' },
  { id: 'mercadolivre', label: 'Mercado Livre' },
  { id: 'amazon', label: 'Amazon' },
  { id: 'aliexpress', label: 'AliExpress' },
];

type PriceCap = 0 | 30 | 50 | 100;

const PRICE_FILTERS: Array<{ max: PriceCap; label: string }> = [
  { max: 0, label: 'Qualquer preço' },
  { max: 30, label: 'Até R$ 30' },
  { max: 50, label: 'Até R$ 50' },
  { max: 100, label: 'Até R$ 100' },
];

type ShowcaseSection = 'stories' | 'offers' | 'coupons' | 'favorites';
type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface ShowcaseScreenProps {
  isPro: boolean;
}

export function ShowcaseScreen({ isPro }: ShowcaseScreenProps) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { width: screenWidth } = useWindowDimensions();

  const [section, setSection] = useState<ShowcaseSection>('stories');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [coupons, setCoupons] = useState<StoreCoupon[]>([]);
  const [favorites, setFavorites] = useState<Offer[]>([]);
  const [brandName, setBrandName] = useState('');

  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedStore, setSelectedStore] = useState<StoreId | 'all'>('all');
  const [maxPrice, setMaxPrice] = useState<PriceCap>(0);
  const [loading, setLoading] = useState(true);

  const [selectedTemplate, setSelectedTemplate] = useState<StoryTemplateId>('roxo');
  const [storyOffer, setStoryOffer] = useState<Offer | null>(null);
  const [packOffers, setPackOffers] = useState<Offer[]>([]);
  const [storyCoupon, setStoryCoupon] = useState<StoreCoupon | null>(null);

  const feedArtWidth = Math.min(268, Math.max(215, screenWidth - 76));

  useEffect(() => {
    loadLocalPrefs().then((prefs) => {
      setFavorites(prefs.favorites);
      setBrandName(prefs.storyBrandName);
    });
  }, []);

  async function persistPrefs(nextFavs: Offer[], nextBrand: string) {
    await saveLocalPrefs({
      favorites: nextFavs,
      storyBrandName: nextBrand,
    });
  }

  function isFav(offerId: string): boolean {
    return favorites.some((f) => f.id === offerId);
  }

  function handleToggleFavorite(offer: Offer) {
    const exists = favorites.some((f) => f.id === offer.id);
    const next = exists
      ? favorites.filter((f) => f.id !== offer.id)
      : [offer, ...favorites];
    setFavorites(next);
    persistPrefs(next, brandName);
    showToast(
      exists ? 'Removido dos salvos' : 'Salvo nos seus favoritos!',
      exists ? 'info' : 'success'
    );
  }

  function handleChangeBrandName(next: string) {
    setBrandName(next);
    persistPrefs(favorites, next);
  }

  async function loadData() {
    if (section === 'favorites') {
      setLoading(false);
      return;
    }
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
      showToast('Servidor indisponível no momento. Tente atualizar.', 'error');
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
    setPackOffers([]);
    setStoryOffer(offer);
  }

  function handleOpenStoryPack() {
    if (filteredOffers.length === 0) {
      showToast('Carregue ofertas primeiro para gerar o Pack do Dia.', 'info');
      return;
    }
    setStoryCoupon(null);
    setStoryOffer(null);
    setPackOffers(filteredOffers.slice(0, 3));
  }

  function handleOpenStoryForCoupon(coupon: StoreCoupon) {
    setStoryOffer(null);
    setPackOffers([]);
    setStoryCoupon(coupon);
  }

  async function handleCopyAndUseCoupon(coupon: StoreCoupon) {
    await Clipboard.setStringAsync(coupon.code);
    showToast(`Cupom ${coupon.code} copiado!`);
    Linking.openURL(coupon.affiliateUrl).catch(() => {});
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
    showToast('Texto do cupom copiado!');
    await Share.share({ message: text });
  }

  const tabs: Array<{ id: ShowcaseSection; label: string; icon: IoniconName }> = [
    { id: 'stories', label: 'Artes', icon: 'color-palette-outline' },
    { id: 'offers', label: 'Ofertas', icon: 'pricetag-outline' },
    { id: 'coupons', label: 'Cupons', icon: 'ticket-outline' },
    {
      id: 'favorites',
      label: favorites.length > 0 ? `Salvos (${favorites.length})` : 'Salvos',
      icon: 'heart-outline',
    },
  ];

  const filteredOffers =
    maxPrice > 0 ? offers.filter((o) => o.price > 0 && o.price <= maxPrice) : offers;

  const flashOffers = [...offers]
    .filter((o) => o.discountPercent > 0)
    .sort((a, b) => b.discountPercent - a.discountPercent)
    .slice(0, 3);

  const displayedFavorites =
    selectedStore === 'all'
      ? favorites
      : favorites.filter((f) => f.store === selectedStore);

  function renderFlashCarousel() {
    if (flashOffers.length === 0) return null;
    return (
      <View style={styles.flashSection}>
        <View style={styles.flashHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="flash" size={15} color="#EA580C" />
            <Text style={[styles.flashTitle, { color: colors.text }]}>
              Maiores Quedas do Dia
            </Text>
          </View>
          {section === 'stories' ? (
            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.packBtn,
                {
                  backgroundColor: 'transparent',
                  borderWidth: 1.5,
                  borderColor: colors.primary,
                },
              ]}
              onPress={handleOpenStoryPack}
            >
              <Ionicons name="layers-outline" size={13} color={colors.primaryDark} />
              <Text style={[styles.packBtnText, { color: colors.primaryDark }]}>
                Pack 3 Artes
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingRight: 6 }}
        >
          {flashOffers.map((item) => (
            <TouchableOpacity
              key={`flash-${item.id}`}
              activeOpacity={0.85}
              onPress={() => handleOpenStoryForOffer(item)}
              style={[
                styles.flashCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.flashImgWrap}>
                <Image
                  source={{ uri: item.imageUrl }}
                  style={styles.flashImg}
                  resizeMode="contain"
                />
                <View style={styles.flashBadge}>
                  <Text style={styles.flashBadgeText}>-{item.discountPercent}%</Text>
                </View>
              </View>
              <Text
                style={[styles.flashCardTitle, { color: colors.text }]}
                numberOfLines={2}
              >
                {item.title}
              </Text>
              <Text style={[styles.flashCardPrice, { color: colors.primary }]}>
                R$ {item.price.toFixed(2).replace('.', ',')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Cabeçalho compacto */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Vitrine</Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]}>
            Artes 9:16, achadinhos e cupons
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            activeOpacity={0.75}
            style={[
              styles.filterToggleBtn,
              {
                backgroundColor:
                  filtersOpen || selectedStore !== 'all' || maxPrice > 0
                    ? colors.primary
                    : colors.primarySoft,
              },
            ]}
            onPress={() => setFiltersOpen((prev) => !prev)}
          >
            <Ionicons
              name="options-outline"
              size={15}
              color={
                filtersOpen || selectedStore !== 'all' || maxPrice > 0
                  ? '#FFFFFF'
                  : colors.primaryDark
              }
            />
            <Text
              style={[
                styles.filterToggleText,
                {
                  color:
                    filtersOpen || selectedStore !== 'all' || maxPrice > 0
                      ? '#FFFFFF'
                      : colors.primaryDark,
                },
              ]}
            >
              Filtros
              {selectedStore !== 'all' || maxPrice > 0
                ? ` (${(selectedStore !== 'all' ? 1 : 0) + (maxPrice > 0 ? 1 : 0)})`
                : ''}
            </Text>
          </TouchableOpacity>

          {section !== 'coupons' && section !== 'favorites' ? (
            <TouchableOpacity
              activeOpacity={0.75}
              style={[
                styles.iconActionBtn,
                {
                  backgroundColor: searchOpen ? colors.primary : colors.primarySoft,
                },
              ]}
              onPress={() => setSearchOpen((prev) => !prev)}
            >
              <Ionicons
                name={searchOpen ? 'close' : 'search'}
                size={17}
                color={searchOpen ? '#FFFFFF' : colors.primaryDark}
              />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.75}
            style={[styles.iconActionBtn, { backgroundColor: colors.primarySoft }]}
            onPress={loadData}
          >
            <Ionicons name="refresh" size={17} color={colors.primaryDark} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Busca recolhível (só aparece quando toca na lupa) */}
      {searchOpen && section !== 'coupons' && section !== 'favorites' ? (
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
            placeholder="Buscar fone, air fryer, whey..."
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={loadData}
            returnKeyType="search"
            autoFocus
          />
          <TouchableOpacity
            style={[styles.searchBtn, { backgroundColor: colors.primary }]}
            onPress={loadData}
          >
            <Ionicons name="search" size={17} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Abas limpas com ícones vetoriais */}
      <View style={[styles.segmentRow, { backgroundColor: colors.primarySoft }]}>
        {tabs.map((tab) => {
          const active = section === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.8}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: colors.primary },
              ]}
              onPress={() => setSection(tab.id)}
            >
              <Ionicons
                name={tab.icon}
                size={14}
                color={active ? '#FFFFFF' : colors.primaryDark}
              />
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? '#FFFFFF' : colors.primaryDark },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Painel recolhível de Filtros (Lojas + Preço + Tema da Arte) — libera quase metade da tela! */}
      {filtersOpen ? (
        <View
          style={[
            styles.filtersPanel,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Filtros de loja em 1 linha deslizável com indicador de rolagem lateral */}
          <View style={styles.scrollHintWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {STORES.map((s) => {
                const active = selectedStore === s.id;
                return (
                  <TouchableOpacity
                    key={s.id}
                    activeOpacity={0.8}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.inputBg,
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
            </ScrollView>
            <View
              pointerEvents="none"
              style={[styles.scrollFadeEdge, { backgroundColor: colors.card }]}
            >
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </View>
          </View>

          {/* Filtro rápido de faixa de preço (roxo para seleção, reservando verde p/ dinheiro) */}
          {section === 'stories' || section === 'offers' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {PRICE_FILTERS.map((pf) => {
                const active = maxPrice === pf.max;
                return (
                  <TouchableOpacity
                    key={pf.max}
                    activeOpacity={0.8}
                    style={[
                      styles.priceChip,
                      {
                        backgroundColor: active ? colors.primary : colors.inputBg,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setMaxPrice(pf.max)}
                  >
                    <Text
                      style={[
                        styles.priceChipText,
                        { color: active ? '#FFFFFF' : colors.textMuted },
                      ]}
                    >
                      {pf.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Seletor de tema das artes com contraste corrigido no Black */}
          {section === 'stories' ? (
            <View style={styles.templateBar}>
              {STORY_TEMPLATES.map((t) => {
                const active = selectedTemplate === t.id;
                const isBlack = t.id === 'black';
                return (
                  <TouchableOpacity
                    key={t.id}
                    activeOpacity={0.8}
                    onPress={() => setSelectedTemplate(t.id)}
                    style={[
                      styles.templateBtn,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.inputBg,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    {isBlack ? (
                      <View style={styles.splitSwatch}>
                        <View style={{ flex: 1, backgroundColor: '#09090B' }} />
                        <View style={{ flex: 1, backgroundColor: '#F8FAFC' }} />
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.swatch,
                          {
                            backgroundColor: t.swatch,
                            borderWidth: t.id === 'clean' ? 1.5 : 1,
                            borderColor:
                              t.id === 'clean' ? colors.textMuted : colors.border,
                          },
                        ]}
                      />
                    )}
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
        </View>
      ) : null}

      <AdBanner isPro={isPro} />

      {loading ? (
        <SkeletonLoader variant={section === 'stories' ? 'story' : 'card'} />
      ) : section === 'stories' ? (
        <FlatList
          data={filteredOffers}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={renderFlashCarousel}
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
                  brandName={isPro ? brandName : ''}
                />
              </TouchableOpacity>

              <View style={styles.storyFeedActions}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[styles.storyPostBtn, { backgroundColor: colors.primary }]}
                  onPress={() => handleOpenStoryForOffer(item)}
                >
                  <Ionicons name="color-palette-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.storyPostBtnText}>Postar Story</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.storyIconBtn, { backgroundColor: colors.primarySoft }]}
                  onPress={() => handleToggleFavorite(item)}
                >
                  <Ionicons
                    name={isFav(item.id) ? 'heart' : 'heart-outline'}
                    size={18}
                    color={isFav(item.id) ? '#E11D48' : colors.primaryDark}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.storyIconBtn, { backgroundColor: colors.primarySoft }]}
                  onPress={() => handleOpenOffer(item)}
                >
                  <Ionicons name="cart-outline" size={18} color={colors.primaryDark} />
                </TouchableOpacity>
              </View>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 28 }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              Nenhuma oferta encontrada para este filtro.
            </Text>
          }
        />
      ) : section === 'offers' ? (
        <FlatList
          data={filteredOffers}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={renderFlashCarousel}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
          renderItem={({ item }) => (
            <OfferCard
              offer={item}
              primaryLabel="Pegar Oferta"
              onPrimaryPress={handleOpenOffer}
              secondaryLabel="Arte Story"
              onSecondaryPress={handleOpenStoryForOffer}
              isFavorite={isFav(item.id)}
              onToggleFavorite={handleToggleFavorite}
            />
          )}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              Nenhuma oferta encontrada.
            </Text>
          }
        />
      ) : section === 'favorites' ? (
        <FlatList
          data={displayedFavorites}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <OfferCard
              offer={item}
              primaryLabel="Pegar Oferta"
              onPrimaryPress={handleOpenOffer}
              secondaryLabel="Arte Story"
              onSecondaryPress={handleOpenStoryForOffer}
              isFavorite
              onToggleFavorite={handleToggleFavorite}
            />
          )}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="heart-outline" size={38} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Nenhum achadinho salvo ainda
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Toque no coração em qualquer oferta para guardar aqui e comprar ou postar depois.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={coupons}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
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
                  <View style={styles.expiresRow}>
                    <Ionicons name="time-outline" size={12} color={colors.warning} />
                    <Text style={[styles.expiresText, { color: colors.warning }]}>
                      {item.expiresLabel}
                    </Text>
                  </View>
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
                    <Ionicons name="copy-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.couponPrimaryText}>Copiar e Usar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.couponPostBtn, { backgroundColor: colors.save }]}
                    onPress={() => handleOpenStoryForCoupon(item)}
                  >
                    <Ionicons name="color-palette-outline" size={14} color="#FFFFFF" />
                    <Text style={styles.couponPostText}>Arte Story</Text>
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

      {/* Modal de exportação da Arte 9:16 (individual ou Pack 3 Artes) */}
      <StoryArtModal
        visible={Boolean(storyOffer || storyCoupon || packOffers.length > 0)}
        offer={storyOffer}
        packOffers={packOffers}
        coupon={storyCoupon}
        initialTemplate={selectedTemplate}
        isPro={isPro}
        brandName={brandName}
        onChangeBrandName={handleChangeBrandName}
        onClose={() => {
          setStoryOffer(null);
          setPackOffers([]);
          setStoryCoupon(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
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
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 11,
    borderRadius: 11,
  },
  filterToggleText: {
    fontSize: 12,
    fontWeight: '800',
  },
  filtersPanel: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    marginBottom: 8,
    gap: 8,
  },
  scrollHintWrap: {
    position: 'relative',
  },
  scrollFadeEdge: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 24,
    alignItems: 'flex-end',
    justifyContent: 'center',
    opacity: 0.92,
  },
  splitSwatch: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A1A1AA',
    overflow: 'hidden',
    flexDirection: 'row',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  searchBtn: {
    width: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 8,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 9,
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '800',
  },
  chipsScrollWrap: {
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingRight: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  priceChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
  },
  priceChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  flashSection: {
    marginBottom: 12,
  },
  flashHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  flashTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  packBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  packBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  flashCard: {
    width: 132,
    borderRadius: 14,
    borderWidth: 1,
    padding: 8,
    gap: 4,
  },
  flashImgWrap: {
    backgroundColor: '#F5F3FF',
    borderRadius: 10,
    height: 78,
    padding: 6,
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E9D5FF',
  },
  flashImg: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
  },
  flashBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: '#C2410C',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  flashBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  flashCardTitle: {
    fontSize: 10.5,
    lineHeight: 14,
    minHeight: 28,
    fontWeight: '700',
  },
  flashCardPrice: {
    fontSize: 13,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  templateBar: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  templateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 5,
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
  storyIconBtn: {
    width: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponCard: {
    borderRadius: 16,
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
  expiresRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  couponPostBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponPostText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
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
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 52,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
});
