import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { Ionicons } from '@expo/vector-icons';
import { Offer, StoreCoupon } from '../services/api';
import { incrementArtsGeneratedToday } from '../services/localPrefs';
import { STORE_META, useTheme } from '../theme';
import { useToast } from './Toast';
import {
  STORY_HEADLINES,
  STORY_TEMPLATES,
  StoryArtCard,
  StoryCtaMode,
  StoryTemplateId,
} from './StoryArtCard';

const PACK_LABELS = ['Manhã', 'Tarde', 'Noite'];

interface StoryArtModalProps {
  visible: boolean;
  offer?: Offer | null;
  packOffers?: Offer[];
  coupon?: StoreCoupon | null;
  initialTemplate?: StoryTemplateId;
  isPro?: boolean;
  brandName?: string;
  onChangeBrandName?: (next: string) => void;
  onClose: () => void;
}

export function StoryArtModal({
  visible,
  offer,
  packOffers,
  coupon,
  initialTemplate = 'roxo',
  isPro = false,
  brandName = '',
  onChangeBrandName,
  onClose,
}: StoryArtModalProps) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { width: screenWidth } = useWindowDimensions();
  const artRef = useRef<React.ComponentRef<typeof View>>(null);

  const [template, setTemplate] = useState<StoryTemplateId>(initialTemplate);
  const [ctaMode, setCtaMode] = useState<StoryCtaMode>('whatsapp');
  const [headlineIndex, setHeadlineIndex] = useState<number | null>(null);
  const [showCoupon, setShowCoupon] = useState(true);
  const [packIndex, setPackIndex] = useState(0);
  const [exporting, setExporting] = useState<'whatsapp' | 'instagram' | null>(null);

  const isPackMode = Boolean(packOffers && packOffers.length > 0);
  const activeOffer = isPackMode ? packOffers![packIndex] || packOffers![0] : offer;

  useEffect(() => {
    if (visible) {
      setTemplate(initialTemplate);
      setHeadlineIndex(null);
      setShowCoupon(true);
      setPackIndex(0);
    }
  }, [visible, initialTemplate]);

  const artWidth = Math.min(280, Math.max(215, screenWidth - 76));

  function buildLink(): string {
    if (activeOffer) return activeOffer.affiliateUrl;
    if (coupon) return coupon.affiliateUrl;
    return '';
  }

  function buildWhatsAppCaption(): string {
    if (activeOffer) {
      const storeLabel = STORE_META[activeOffer.store].label;
      const hasOld = Boolean(
        activeOffer.originalPrice && activeOffer.originalPrice > activeOffer.price
      );
      const savings = hasOld ? activeOffer.originalPrice! - activeOffer.price : 0;
      return [
        `⚡ *Oferta Selecionada — ${storeLabel}*`,
        '',
        `*${activeOffer.title}*`,
        '',
        hasOld
          ? `De: ~R$ ${activeOffer.originalPrice!.toFixed(2).replace('.', ',')}~`
          : '',
        `Por: *R$ ${activeOffer.price.toFixed(2).replace('.', ',')}*${
          activeOffer.discountPercent >= 5 ? ` (-${activeOffer.discountPercent}% OFF)` : ''
        }`,
        savings >= 5
          ? `💰 Economia de *R$ ${savings.toFixed(2).replace('.', ',')}*`
          : '',
        showCoupon && activeOffer.coupon
          ? `🎟️ Cupom: *${activeOffer.coupon.toUpperCase()}*`
          : '',
        '',
        '🛒 *Acesse diretamente pelo link oficial:*',
        activeOffer.affiliateUrl,
        '',
        '_Preço e estoque sujeitos à alteração pela loja._',
      ]
        .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
        .join('\n')
        .trim();
    }
    if (coupon) {
      const storeLabel = STORE_META[coupon.store].label;
      return [
        `🎟️ *Cupom Disponível — ${storeLabel}*`,
        '',
        `*${coupon.title}*`,
        coupon.description,
        '',
        `🏷️ Código: *${coupon.code}*`,
        `🔗 Ative diretamente na loja oficial:\n${coupon.affiliateUrl}`,
      ].join('\n');
    }
    return '';
  }

  async function captureAndShare(target: 'whatsapp' | 'instagram') {
    if (!artRef.current) return;
    setExporting(target);

    try {
      // Atualiza o rodapé da arte para o canal escolhido antes de capturar
      setCtaMode(target);
      await new Promise((resolve) => setTimeout(resolve, 120));

      const uri = await captureRef(artRef as Parameters<typeof captureRef>[0], {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('Indisponível', 'Compartilhamento de imagem não disponível neste dispositivo.');
        return;
      }

      await incrementArtsGeneratedToday();

      if (target === 'instagram') {
        const link = buildLink();
        if (link) {
          await Clipboard.setStringAsync(link);
        }
        Alert.alert(
          'Arte pronta + Link copiado! 📸',
          'Escolha "Instagram → Stories" agora. Depois toque na figurinha de LINK do Instagram e cole seu link de afiliado!',
          [
            {
              text: 'Abrir Instagram Stories',
              onPress: async () => {
                await Sharing.shareAsync(uri, {
                  mimeType: 'image/png',
                  UTI: 'public.png',
                  dialogTitle: 'Postar Arte no Instagram Stories',
                });
              },
            },
          ]
        );
      } else {
        const caption = buildWhatsAppCaption();
        if (caption) {
          await Clipboard.setStringAsync(caption);
        }
        Alert.alert(
          'Arte pronta + Legenda copiada! 🟢',
          'Escolha "WhatsApp → Meu Status" (ou um Grupo) e toque em Colar na legenda para colocar seu link!',
          [
            {
              text: 'Postar no Status WhatsApp',
              onPress: async () => {
                await Sharing.shareAsync(uri, {
                  mimeType: 'image/png',
                  UTI: 'public.png',
                  dialogTitle: 'Postar Arte no Status do WhatsApp',
                });
              },
            },
          ]
        );
      }
    } catch (err) {
      Alert.alert(
        'Erro ao gerar arte',
        err instanceof Error ? err.message : 'Tente novamente em alguns segundos.'
      );
    } finally {
      setExporting(null);
    }
  }

  async function handleCopyLinkOnly() {
    const link = buildLink();
    if (!link) return;
    await Clipboard.setStringAsync(link);
    showToast('Link copiado! Cole na figurinha do Story ou WhatsApp.');
  }

  if (!activeOffer && !coupon) return null;

  const currentHeadline =
    headlineIndex !== null
      ? STORY_HEADLINES[headlineIndex % STORY_HEADLINES.length]
      : undefined;

  function cycleHeadline() {
    setHeadlineIndex((prev) => (prev === null ? 0 : (prev + 1) % STORY_HEADLINES.length));
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={[styles.headerIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="color-palette" size={18} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.title, { color: colors.text }]}>
                  Arte para Stories
                </Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                  Formato 9:16 • Status WhatsApp e Instagram
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.inputBg }]}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Seletor de Estilo da Arte */}
            <View style={styles.templateRow}>
              {STORY_TEMPLATES.map((t) => {
                const active = template === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    activeOpacity={0.8}
                    onPress={() => setTemplate(t.id)}
                    style={[
                      styles.templateChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.inputBg,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    {t.id === 'black' ? (
                      <View
                        style={[
                          styles.swatch,
                          styles.blackSplitSwatch,
                          { borderColor: '#A1A1AA' },
                        ]}
                      >
                        <View style={styles.blackSplitHalf} />
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.swatch,
                          {
                            backgroundColor: t.swatch,
                            borderColor:
                              t.id === 'clean' ? colors.textMuted : colors.border,
                            borderWidth: t.id === 'clean' ? 1.5 : 1,
                          },
                        ]}
                      />
                    )}
                    <Text
                      style={[
                        styles.templateText,
                        { color: active ? colors.primaryDark : colors.text },
                      ]}
                      numberOfLines={1}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Personalização do @ no rodapé (PRO) */}
            {isPro && onChangeBrandName ? (
              <View
                style={[
                  styles.brandRow,
                  { backgroundColor: colors.inputBg, borderColor: colors.border },
                ]}
              >
                <Ionicons name="at" size={16} color={colors.primary} />
                <TextInput
                  style={[styles.brandInput, { color: colors.text }]}
                  value={brandName}
                  onChangeText={onChangeBrandName}
                  placeholder="Seu @ do Instagram ou nome do grupo (PRO)"
                  placeholderTextColor={colors.textMuted}
                  maxLength={32}
                />
              </View>
            ) : (
              <View
                style={[
                  styles.brandHint,
                  { backgroundColor: colors.primarySoft, borderColor: colors.border },
                ]}
              >
                <Ionicons name="sparkles" size={13} color={colors.primaryDark} />
                <Text style={[styles.brandHintText, { color: colors.primaryDark }]}>
                  Assinantes PRO podem colocar o próprio @ no rodapé da arte
                </Text>
              </View>
            )}

            {/* Seletor do Pack do Dia (3 Artes: Manhã / Tarde / Noite) */}
            {isPackMode && packOffers ? (
              <View
                style={[
                  styles.packTabs,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                {packOffers.map((p, idx) => {
                  const active = idx === packIndex;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      activeOpacity={0.8}
                      onPress={() => {
                        setPackIndex(idx);
                        setHeadlineIndex(null);
                      }}
                      style={[
                        styles.packTab,
                        active && { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.packTabText,
                          { color: active ? '#FFFFFF' : colors.primaryDark },
                        ]}
                      >
                        {idx + 1}/{packOffers.length} • {PACK_LABELS[idx] || `Arte ${idx + 1}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {/* Controles rápidos: Trocar Frase + Mostrar/Ocultar Cupom */}
            {activeOffer ? (
              <View style={styles.quickEditRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={cycleHeadline}
                  style={[
                    styles.quickEditBtn,
                    { backgroundColor: colors.inputBg, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="shuffle" size={14} color={colors.primary} />
                  <Text style={[styles.quickEditText, { color: colors.text }]}>
                    Trocar frase da arte
                  </Text>
                </TouchableOpacity>

                {activeOffer.coupon ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setShowCoupon((prev) => !prev)}
                    style={[
                      styles.quickEditBtn,
                      {
                        backgroundColor: showCoupon ? colors.primarySoft : colors.inputBg,
                        borderColor: showCoupon ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={showCoupon ? 'pricetag' : 'pricetag-outline'}
                      size={14}
                      color={showCoupon ? colors.primaryDark : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.quickEditText,
                        { color: showCoupon ? colors.primaryDark : colors.textMuted },
                      ]}
                    >
                      Cupom: {showCoupon ? 'Sim' : 'Não'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {/* Preview da Arte 9:16 (capturado como PNG) com contorno sutil e respiro inferior */}
            <View style={styles.previewWrap}>
              <View
                style={[
                  styles.previewFrame,
                  { borderColor: colors.border },
                ]}
              >
                <View ref={artRef} collapsable={false}>
                  <StoryArtCard
                    offer={activeOffer}
                    coupon={coupon}
                    template={template}
                    ctaMode={ctaMode}
                    width={artWidth}
                    brandName={isPro ? brandName : ''}
                    customHeadline={currentHeadline}
                    showCoupon={showCoupon}
                  />
                </View>
              </View>
            </View>

            {/* Botões 1 toque para Status WhatsApp e Instagram Stories */}
            <View style={styles.actionsCol}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={exporting !== null}
                onPress={() => captureAndShare('whatsapp')}
                style={[styles.whatsappBtn, { backgroundColor: colors.success }]}
              >
                {exporting === 'whatsapp' ? (
                  <ActivityIndicator color={colors.onSolid} size="small" />
                ) : (
                  <>
                    <Ionicons name="logo-whatsapp" size={18} color={colors.onSolid} />
                    <Text style={[styles.actionBtnText, { color: colors.onSolid }]}>
                      Postar no Status do WhatsApp
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={exporting !== null}
                onPress={() => captureAndShare('instagram')}
                style={[styles.instagramBtn, { backgroundColor: colors.primary }]}
              >
                {exporting === 'instagram' ? (
                  <ActivityIndicator color={colors.onSolid} size="small" />
                ) : (
                  <>
                    <Ionicons name="logo-instagram" size={18} color={colors.onSolid} />
                    <Text style={[styles.actionBtnText, { color: colors.onSolid }]}>
                      Postar no Story do Instagram
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleCopyLinkOnly}
                style={[
                  styles.copyLinkBtn,
                  { backgroundColor: 'transparent', borderColor: colors.border },
                ]}
              >
                <Ionicons name="link-outline" size={16} color={colors.primaryDark} />
                <Text style={[styles.copyLinkText, { color: colors.primaryDark }]}>
                  Copiar só o Link (p/ figurinha do Instagram)
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 6, 20, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '94%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingTop: 14,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 6,
    marginBottom: 12,
  },
  brandInput: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    paddingVertical: 3,
  },
  brandHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 12,
  },
  brandHintText: {
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 14,
  },
  templateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 12,
  },
  templateChip: {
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
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
  },
  blackSplitSwatch: {
    backgroundColor: '#18181B',
    borderWidth: 1.5,
    overflow: 'hidden',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  blackSplitHalf: {
    width: '50%',
    height: '100%',
    backgroundColor: '#F5F3FF',
  },
  templateText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  previewWrap: {
    alignItems: 'center',
    marginBottom: 18,
  },
  previewFrame: {
    borderWidth: 1,
    borderRadius: 21,
    overflow: 'hidden',
  },
  packTabs: {
    flexDirection: 'row',
    borderRadius: 11,
    padding: 4,
    gap: 4,
    marginBottom: 10,
  },
  packTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  packTabText: {
    fontSize: 11,
    fontWeight: '800',
  },
  quickEditRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  quickEditBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  quickEditText: {
    fontSize: 11,
    fontWeight: '800',
  },
  actionsCol: {
    gap: 8,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  instagramBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  copyLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
  },
  copyLinkText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
