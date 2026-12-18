import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { SelectDropdown } from '../components/SelectModal';
import {
  api,
  AutomationSettings,
  ChannelType,
  getApiBaseUrl,
  NICHES,
  NicheId,
  setApiBaseUrl,
  WhatsAppProviderType,
} from '../services/api';
import { useTheme } from '../theme';

interface ChannelsScreenProps {
  settings: AutomationSettings | null;
  onRefreshSettings: () => void;
  onOpenPro: () => void;
}

export function ChannelsScreen({
  settings,
  onRefreshSettings,
  onOpenPro,
}: ChannelsScreenProps) {
  const { colors } = useTheme();
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());

  const [shopeeAppId, setShopeeAppId] = useState('');
  const [shopeeAppSecret, setShopeeAppSecret] = useState('');
  const [showShopeeSecret, setShowShopeeSecret] = useState(false);
  const [amazonTag, setAmazonTag] = useState('');
  const [mlTag, setMlTag] = useState('');
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);

  const [waLabel, setWaLabel] = useState('');
  const [waPhone, setWaPhone] = useState('');
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairingResult, setPairingResult] = useState<{
    code: string;
    phone: string;
    mode: 'live' | 'demo';
    instructions: string;
  } | null>(null);
  const [showAdvancedWa, setShowAdvancedWa] = useState(false);
  const [waProvider, setWaProvider] = useState<WhatsAppProviderType>('evolution_webhook');
  const [waApiUrl, setWaApiUrl] = useState('');
  const [waToken, setWaToken] = useState('');
  const [waInstance, setWaInstance] = useState('');

  const [channelType, setChannelType] = useState<ChannelType>('whatsapp_group');
  const [channelName, setChannelName] = useState('');
  const [channelNiches, setChannelNiches] = useState<NicheId[]>(['todos']);
  const [selectedWaIds, setSelectedWaIds] = useState<string[]>([]);
  const [targetId, setTargetId] = useState('');
  const [telegramToken, setTelegramToken] = useState('');
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [fetchedGroups, setFetchedGroups] = useState<
    Array<{ id: string; name: string; participantsCount: number }>
  >([]);
  const [showSavedGroups, setShowSavedGroups] = useState(false);

  const primaryWaId = selectedWaIds[0] || settings?.whatsappAccounts[0]?.id || '';
  const primaryNiche: NicheId = channelNiches[0] || 'todos';

  useEffect(() => {
    if (settings) {
      setShopeeAppId(settings.credentials.shopeeAppId || '');
      setShopeeAppSecret(settings.credentials.shopeeAppSecret || '');
      setAmazonTag(settings.credentials.amazonTag || '');
      setMlTag(settings.credentials.mercadoLivreTag || '');
      if (selectedWaIds.length === 0 && settings.whatsappAccounts.length > 0) {
        setSelectedWaIds([settings.whatsappAccounts[0].id]);
      }
      setServerOnline(true);
    }
  }, [settings]);

  // Busca os grupos do WhatsApp AUTOMATICAMENTE sempre que um WhatsApp estiver selecionado
  useEffect(() => {
    if (channelType === 'whatsapp_group' && primaryWaId) {
      handleFetchWhatsAppGroups(true);
    }
  }, [primaryWaId, channelType, settings?.whatsappAccounts.length]);

  async function handlePairByPhone() {
    if (!waPhone.trim()) {
      Alert.alert('Atenção', 'Digite o número de celular com DDD (ex: 11999998888).');
      return;
    }

    setPairingLoading(true);
    try {
      const res = await api.pairWhatsAppByPhone(
        waLabel.trim() || `WhatsApp ${waPhone.replace(/\D/g, '').slice(-4)}`,
        waPhone.trim()
      );
      setPairingResult({
        code: res.pairingCode,
        phone: res.account.phoneNumber,
        mode: res.mode,
        instructions: res.instructions,
      });
      setWaLabel('');
      setWaPhone('');
      setSelectedWaIds((prev) =>
        prev.includes(res.account.id) ? prev : [...prev, res.account.id]
      );
      onRefreshSettings();
    } catch (err: any) {
      if (err?.code === 'PRO_REQUIRED') {
        Alert.alert('Múltiplos WhatsApps (PRO)', err.message, [
          { text: 'Depois', style: 'cancel' },
          { text: 'Ver Plano PRO', onPress: onOpenPro },
        ]);
      } else {
        Alert.alert('Erro', err?.message || 'Não foi possível gerar o código.');
      }
    } finally {
      setPairingLoading(false);
    }
  }

  async function handleAddWhatsApp() {
    if (!waLabel.trim() || !waPhone.trim()) {
      Alert.alert('Atenção', 'Informe um nome (ex: WhatsApp Casa) e o número.');
      return;
    }

    try {
      const created = await api.addWhatsAppAccount({
        label: waLabel.trim(),
        phoneNumber: waPhone.trim(),
        provider: waProvider,
        apiUrl: waApiUrl.trim(),
        apiToken: waToken.trim(),
        instanceName: waInstance.trim() || undefined,
      });
      setWaLabel('');
      setWaPhone('');
      setWaApiUrl('');
      setWaToken('');
      setWaInstance('');
      setSelectedWaIds((prev) =>
        prev.includes(created.id) ? prev : [...prev, created.id]
      );
      onRefreshSettings();
      Alert.alert(
        'WhatsApp conectado! 📱',
        `"${created.label}" salvo. Agora você pode vincular grupos e Status a este número.`
      );
    } catch (err: any) {
      if (err?.code === 'PRO_REQUIRED') {
        Alert.alert('Múltiplos WhatsApps (PRO)', err.message, [
          { text: 'Depois', style: 'cancel' },
          { text: 'Ver Plano PRO', onPress: onOpenPro },
        ]);
      } else {
        Alert.alert('Erro', err?.message || 'Não foi possível conectar o WhatsApp.');
      }
    }
  }

  async function handleSaveCredentials() {
    try {
      await api.saveCredentials({
        shopeeAppId,
        shopeeAppSecret,
        amazonTag,
        mercadoLivreTag: mlTag,
      });
      Alert.alert('Salvo! ✅', 'Suas chaves oficiais de afiliado foram atualizadas.');
      onRefreshSettings();
    } catch (err: any) {
      Alert.alert('Erro', err?.message || 'Não foi possível salvar.');
    }
  }

  async function handleFetchWhatsAppGroups(silent = false) {
    const accountId = primaryWaId;
    if (!accountId) {
      if (!silent) {
        Alert.alert(
          'Conecte um WhatsApp primeiro',
          'Conecte pelo menos 1 número acima para buscar seus grupos automaticamente.'
        );
      }
      return;
    }

    setLoadingGroups(true);
    try {
      const res = await api.getWhatsAppGroups(accountId);
      setFetchedGroups(res.groups);
      if (!silent && res.groups.length === 0) {
        Alert.alert(
          'Nenhum grupo encontrado ainda',
          res.connected
            ? 'Este WhatsApp ainda não participa de nenhum grupo.'
            : 'Este WhatsApp ainda está sincronizando ou precisa ser pareado com o código de 8 dígitos acima. Tente novamente em alguns segundos.'
        );
      }
    } catch (err: any) {
      if (!silent) {
        Alert.alert('Erro', err?.message || 'Não foi possível buscar os grupos.');
      }
    } finally {
      setLoadingGroups(false);
    }
  }

  async function handleQuickAddGroup(group: { id: string; name: string }) {
    const waIds = selectedWaIds.length > 0 ? selectedWaIds : primaryWaId ? [primaryWaId] : [];
    const nichesToSave: NicheId[] = channelNiches.length > 0 ? channelNiches : ['todos'];
    try {
      for (const niche of nichesToSave) {
        await api.addChannel({
          name: nichesToSave.length > 1 ? `${group.name} (${getNicheLabel(niche)})` : group.name,
          type: 'whatsapp_group',
          niche,
          whatsappAccountId: waIds[0],
          targetId: group.id,
        });
      }
      onRefreshSettings();
      Alert.alert(
        'Grupo salvo! ✅',
        `"${group.name}" vinculado a ${nichesToSave.length} nicho(s).`
      );
    } catch (err: any) {
      if (err?.code === 'PRO_REQUIRED') {
        Alert.alert('Limite do Plano Grátis', err.message, [
          { text: 'Depois', style: 'cancel' },
          { text: 'Ver Plano PRO', onPress: onOpenPro },
        ]);
      } else {
        Alert.alert('Erro', err?.message || 'Não foi possível salvar este grupo.');
      }
    }
  }

  async function handleAddChannel() {
    const isStatus = channelType === 'whatsapp_status';
    const effectiveTarget = isStatus ? 'status@broadcast' : targetId.trim();

    if (!channelName.trim() || !effectiveTarget) {
      Alert.alert('Atenção', 'Preencha o nome do canal/grupo e o ID de destino.');
      return;
    }

    if (
      (channelType === 'whatsapp_group' || isStatus) &&
      (!settings?.whatsappAccounts || settings.whatsappAccounts.length === 0)
    ) {
      Alert.alert(
        'Conecte um WhatsApp primeiro',
        'Adicione pelo menos 1 número na seção "Meus WhatsApps Conectados" acima.'
      );
      return;
    }

    try {
      await api.addChannel({
        name: channelName.trim(),
        type: channelType,
        niche: primaryNiche,
        whatsappAccountId:
          channelType === 'whatsapp_group' || isStatus ? primaryWaId : undefined,
        targetId: effectiveTarget,
        token: channelType === 'telegram' ? telegramToken.trim() || undefined : undefined,
      });
      setChannelName('');
      setTargetId('');
      setTelegramToken('');
      onRefreshSettings();
      Alert.alert(
        isStatus ? 'Status salvo! 🟢' : 'Grupo salvo! ✅',
        'Já está pronto para disparos automáticos e agendados.'
      );
    } catch (err: any) {
      if (err?.code === 'PRO_REQUIRED') {
        Alert.alert('Limite do Plano Grátis', err.message, [
          { text: 'Depois', style: 'cancel' },
          { text: 'Ver Plano PRO', onPress: onOpenPro },
        ]);
      } else {
        Alert.alert('Erro', err?.message || 'Não foi possível adicionar grupo.');
      }
    }
  }

  function formatBrPhone(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 13 && digits.startsWith('55')) {
      return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
    }
    if (digits.length === 12 && digits.startsWith('55')) {
      return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
    }
    if (digits.length === 11) {
      return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    return raw;
  }

  function formatFriendlyLabel(raw: string): string {
    return raw
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .replace(/\bWhatsapp\b/gi, 'WhatsApp');
  }

  function formatPhoneInput(raw: string): string {
    const d = raw.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  function getNicheLabel(id: NicheId): string {
    const found = NICHES.find((n) => n.id === id);
    return found ? found.label : 'Todos';
  }

  function getWhatsAppLabel(accountId?: string): string {
    if (!accountId) return '';
    const acc = settings?.whatsappAccounts.find((a) => a.id === accountId);
    return acc ? formatFriendlyLabel(acc.label) : '';
  }

  const inputThemeStyle = {
    backgroundColor: colors.inputBg,
    borderColor: colors.border,
    color: colors.text,
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: 56 }}
    >
      <Text style={[styles.headerTitle, { color: colors.text }]}>
        Canais, WhatsApps & APIs
      </Text>
      <Text style={[styles.headerSub, { color: colors.textMuted }]}>
        Conecte seus números de WhatsApp e organize seus grupos por nicho.
      </Text>

      {/* 1. CONECTAR MÚLTIPLOS WHATSAPPS */}
      <View
        style={[
          styles.section,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.sectionHeaderRow}>
          <Ionicons name="logo-whatsapp" size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
            Meus WhatsApps ({settings?.whatsappAccounts.length || 0})
          </Text>
        </View>
        <Text style={[styles.helperText, { color: colors.textMuted, marginTop: 6 }]}>
          Conecte mais de um número para dividir seus grupos por nicho e evitar bloqueios.
        </Text>

        {settings?.whatsappAccounts.map((acc) => (
          <View
            key={acc.id}
            style={[styles.waRow, { borderBottomColor: colors.border }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={[styles.statusDot, { backgroundColor: colors.success }]} />
                <Text style={[styles.channelName, { color: colors.text }]}>
                  {formatFriendlyLabel(acc.label)}
                </Text>
              </View>
              <Text style={[styles.channelMeta, { color: colors.textMuted }]}>
                Conectado • {formatBrPhone(acc.phoneNumber)}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.trashBtn, { backgroundColor: colors.dangerSoft }]}
              onPress={() => {
                Alert.alert(
                  'Desconectar WhatsApp?',
                  `Tem certeza que deseja desconectar "${formatFriendlyLabel(acc.label)}"?`,
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Remover',
                      style: 'destructive',
                      onPress: async () => {
                        await api.deleteWhatsAppAccount(acc.id);
                        onRefreshSettings();
                      },
                    },
                  ]
                );
              }}
            >
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
            </TouchableOpacity>
          </View>
        ))}

        <Text style={[styles.label, { color: colors.textMuted, marginTop: 10 }]}>
          Conectar novo WhatsApp pelo número de celular:
        </Text>

        <TextInput
          style={[styles.input, inputThemeStyle]}
          placeholderTextColor={colors.textMuted}
          value={waLabel}
          onChangeText={setWaLabel}
          placeholder="Apelido (Ex: WhatsApp Comercial)"
        />
        <TextInput
          style={[styles.input, inputThemeStyle]}
          placeholderTextColor={colors.textMuted}
          value={waPhone}
          onChangeText={(txt) => setWaPhone(formatPhoneInput(txt))}
          placeholder="Número com DDD (Ex: (11) 99999-8888)"
          keyboardType="phone-pad"
          maxLength={15}
        />

        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          onPress={handlePairByPhone}
          disabled={pairingLoading}
        >
          {pairingLoading ? (
            <View style={styles.btnInnerRow}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.primaryBtnText}>Gerando código...</Text>
            </View>
          ) : (
            <View style={styles.btnInnerRow}>
              <Ionicons name="key-outline" size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>
                Conectar pelo Número (Gerar Código)
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {pairingResult ? (
          <View
            style={[
              styles.pairingBox,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
          >
            <Text style={[styles.pairingTitle, { color: colors.primaryDark }]}>
              📲 Código de Pareamento ({pairingResult.phone})
            </Text>
            <Text style={[styles.pairingCode, { color: colors.text }]}>
              {pairingResult.code}
            </Text>
            <Text style={[styles.pairingHint, { color: colors.textMuted }]}>
              {pairingResult.instructions}
            </Text>
            {pairingResult.mode === 'demo' ? (
              <Text style={[styles.pairingDemoNote, { color: colors.warning }]}>
                ⚠️ Modo teste: para parear no WhatsApp real, adicione EVOLUTION_API_URL e EVOLUTION_API_KEY no backend/.env.
              </Text>
            ) : null}
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.save, marginTop: 8 }]}
              onPress={async () => {
                await Clipboard.setStringAsync(pairingResult.code.replace('-', ''));
                Alert.alert('Código copiado! ✅', 'Agora cole no seu WhatsApp em Aparelhos Conectados.');
              }}
            >
              <Text style={styles.primaryBtnText}>📋 Copiar Código</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <TouchableOpacity
          style={{
            marginTop: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
          onPress={() => setShowAdvancedWa((v) => !v)}
        >
          <Ionicons
            name={showAdvancedWa ? 'chevron-up' : 'settings-outline'}
            size={15}
            color="#A78BFA"
          />
          <Text style={[styles.label, { color: colors.primaryAccent, marginBottom: 0 }]}>
            {showAdvancedWa ? 'Ocultar API própria (avançado)' : 'Configurar API própria (avançado)'}
          </Text>
        </TouchableOpacity>

        {showAdvancedWa ? (
          <View style={{ marginTop: 6 }}>
            <View style={styles.typeRow}>
              {(
                [
                  { id: 'evolution_webhook', label: 'Evolution API' },
                  { id: 'zapi_webhook', label: 'Z-API' },
                  { id: 'cloud_api', label: 'Meta Oficial' },
                ] as const
              ).map((p) => {
                const active = waProvider === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[
                      styles.typeChip,
                      {
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active ? colors.primarySoft : colors.inputBg,
                      },
                    ]}
                    onPress={() => setWaProvider(p.id)}
                  >
                    <Text
                      style={[
                        styles.typeChipText,
                        { color: active ? colors.primaryDark : colors.textMuted },
                      ]}
                    >
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              style={[styles.input, inputThemeStyle]}
              placeholderTextColor={colors.textMuted}
              value={waApiUrl}
              onChangeText={setWaApiUrl}
              placeholder="URL da instância (Ex: https://api.suaevolution.com)"
              autoCapitalize="none"
            />
            <TextInput
              style={[styles.input, inputThemeStyle]}
              placeholderTextColor={colors.textMuted}
              value={waInstance}
              onChangeText={setWaInstance}
              placeholder="Nome da instância ou Phone Number ID"
              autoCapitalize="none"
            />
            <TextInput
              style={[styles.input, inputThemeStyle]}
              placeholderTextColor={colors.textMuted}
              value={waToken}
              onChangeText={setWaToken}
              placeholder="API Key / Token"
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.save }]}
              onPress={handleAddWhatsApp}
            >
              <Text style={styles.primaryBtnText}>✅ Salvar Conexão Avançada</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* 2. CADASTRAR GRUPOS POR NICHO */}
      <View
        style={[
          styles.section,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.sectionHeaderRow}>
          <Ionicons name="radio-outline" size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
            Cadastrar Grupo / Status por Nicho
          </Text>
        </View>
        <View style={[styles.typeRow, { marginTop: 10 }]}>
          {(
            [
              { id: 'whatsapp_group', label: 'Grupo WA', icon: 'people-outline' },
              { id: 'whatsapp_status', label: 'Status WA', icon: 'radio-button-on-outline' },
              { id: 'telegram', label: 'Telegram', icon: 'paper-plane-outline' },
            ] as const
          ).map((t) => {
            const active = channelType === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.typeChip,
                  {
                    flexDirection: 'row',
                    justifyContent: 'center',
                    gap: 5,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.inputBg,
                  },
                ]}
                onPress={() => setChannelType(t.id)}
              >
                <Ionicons
                  name={t.icon}
                  size={14}
                  color={active ? colors.primaryDark : colors.textMuted}
                />
                <Text
                  style={[
                    styles.typeChipText,
                    { color: active ? colors.primaryDark : colors.textMuted },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {(channelType === 'whatsapp_group' || channelType === 'whatsapp_status') &&
        settings &&
        settings.whatsappAccounts.length > 0 ? (
          <SelectDropdown
            title="Quais WhatsApps vão postar?"
            placeholder="Selecione 1 ou mais WhatsApps..."
            multiSelect
            options={settings.whatsappAccounts.map((acc) => ({
              id: acc.id,
              label: formatFriendlyLabel(acc.label),
              subtitle: formatBrPhone(acc.phoneNumber),
            }))}
            selectedIds={selectedWaIds}
            onChange={(ids) => {
              if (ids.length > 0) setSelectedWaIds(ids);
            }}
          />
        ) : null}

        <SelectDropdown
          title="Nichos deste destino"
          placeholder="Todos os Nichos"
          multiSelect
          options={NICHES.map((n) => ({
            id: n.id,
            label: n.label,
          }))}
          selectedIds={channelNiches}
          onChange={(ids) => {
            setChannelNiches(ids.length > 0 ? (ids as NicheId[]) : ['todos']);
          }}
        />

        {channelType === 'whatsapp_group' ? (
          <View style={{ marginBottom: 12 }}>
            <TouchableOpacity
              style={[
                styles.saveBtn,
                { backgroundColor: colors.primary, marginBottom: 12 },
              ]}
              onPress={() => handleFetchWhatsAppGroups(false)}
              disabled={loadingGroups}
            >
              {loadingGroups ? (
                <View style={styles.btnInnerRow}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={styles.primaryBtnText}>Buscando grupos...</Text>
                </View>
              ) : (
                <View style={styles.btnInnerRow}>
                  <Ionicons name="refresh" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    Atualizar Meus Grupos do WhatsApp
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {fetchedGroups.length > 0 ? (
              <SelectDropdown
                title={`Escolher Grupo (${fetchedGroups.length} encontrados)`}
                placeholder="Toque para abrir a lista e salvar um grupo..."
                options={fetchedGroups.map((g) => ({
                  id: g.id,
                  label: g.name,
                  subtitle: `${g.participantsCount} participantes`,
                  badge: settings?.channels.some((c) => c.targetId === g.id)
                    ? 'Salvo'
                    : '+ Salvar',
                }))}
                selectedIds={[]}
                onChange={(ids) => {
                  const chosen = fetchedGroups.find((g) => g.id === ids[0]);
                  if (chosen) handleQuickAddGroup(chosen);
                }}
              />
            ) : !loadingGroups ? (
              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                Conecte seu WhatsApp acima e toque em "Atualizar Meus Grupos" para carregar sua lista.
              </Text>
            ) : null}
          </View>
        ) : channelType === 'whatsapp_status' ? (
          <View>
            <Text style={[styles.helperText, { color: colors.textMuted }]}>
              Ative a postagem automática no Status dos WhatsApps selecionados ({selectedWaIds.length}) para {channelNiches.length} nicho(s).
            </Text>
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.save }]}
              onPress={async () => {
                const chosenAccounts = (settings?.whatsappAccounts || []).filter((a) =>
                  selectedWaIds.includes(a.id)
                );
                if (chosenAccounts.length === 0) {
                  Alert.alert('Conecte um WhatsApp', 'Conecte e selecione pelo menos 1 número acima.');
                  return;
                }
                try {
                  for (const acc of chosenAccounts) {
                    await api.addChannel({
                      name: `Status — ${acc.label}`,
                      type: 'whatsapp_status',
                      niche: primaryNiche,
                      whatsappAccountId: acc.id,
                      targetId: 'status@broadcast',
                    });
                  }
                  onRefreshSettings();
                  Alert.alert(
                    'Status ativado! 🟢',
                    `Ativado para ${chosenAccounts.length} WhatsApp(s)!`
                  );
                } catch (err: any) {
                  Alert.alert('Aviso', err?.message || 'Não foi possível ativar o Status.');
                }
              }}
            >
              <Text style={styles.primaryBtnText}>
                ✅ Ativar Status dos WhatsApps Selecionados
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            <TextInput
              style={[styles.input, inputThemeStyle]}
              placeholderTextColor={colors.textMuted}
              value={channelName}
              onChangeText={setChannelName}
              placeholder="Nome do canal Telegram (Ex: Ofertas VIP)"
            />
            <TextInput
              style={[styles.input, inputThemeStyle]}
              placeholderTextColor={colors.textMuted}
              value={targetId}
              onChangeText={setTargetId}
              placeholder="Chat ID (-100...) ou @seucanal"
              autoCapitalize="none"
            />
            <TextInput
              style={[styles.input, inputThemeStyle]}
              placeholderTextColor={colors.textMuted}
              value={telegramToken}
              onChangeText={setTelegramToken}
              placeholder="Token do Bot (@BotFather)"
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.save }]}
              onPress={handleAddChannel}
            >
              <Text style={styles.primaryBtnText}>✅ Salvar Canal Telegram</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* 3. LISTA DE GRUPOS (RECOLHÍVEL PARA NÃO POLUIR A TELA) */}
      <View
        style={[
          styles.section,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
          onPress={() => setShowSavedGroups((v) => !v)}
        >
          <View style={styles.sectionHeaderRow}>
            <Ionicons name="list-outline" size={18} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
              Grupos e Status Salvos ({settings?.channels.length || 0})
            </Text>
          </View>
          <Ionicons
            name={showSavedGroups ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.primary}
          />
        </TouchableOpacity>

        {showSavedGroups ? (
          <View style={{ marginTop: 10 }}>
            {settings?.channels.length ? (
              settings.channels.map((c) => (
                <View
                  key={c.id}
                  style={[styles.channelRow, { borderBottomColor: colors.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.channelName, { color: colors.text }]}>
                      {c.name}
                    </Text>
                    <Text style={[styles.channelMeta, { color: colors.textMuted }]}>
                      {getNicheLabel(c.niche)}
                      {c.whatsappAccountId
                        ? ` • ${getWhatsAppLabel(c.whatsappAccountId)}`
                        : ''}
                    </Text>
                  </View>
                  <Switch
                    value={c.enabled}
                    trackColor={{ false: colors.border, true: colors.save }}
                    thumbColor="#FFFFFF"
                    onValueChange={async (val) => {
                      await api.toggleChannel(c.id, val);
                      onRefreshSettings();
                    }}
                  />
                  <TouchableOpacity
                    style={[styles.trashBtn, { backgroundColor: colors.dangerSoft }]}
                    onPress={() => {
                      Alert.alert('Excluir destino?', `Remover "${c.name}"?`, [
                        { text: 'Cancelar', style: 'cancel' },
                        {
                          text: 'Excluir',
                          style: 'destructive',
                          onPress: async () => {
                            await api.deleteChannel(c.id);
                            onRefreshSettings();
                          },
                        },
                      ]);
                    }}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Nenhum grupo cadastrado ainda.
              </Text>
            )}
          </View>
        ) : null}
      </View>

      {/* 4. CREDENCIAIS SHOPEE E OUTRAS LOJAS */}
      <View
        style={[
          styles.section,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeaderRow, { marginBottom: 8 }]}>
          <Ionicons name="storefront-outline" size={18} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
            APIs de Afiliado
          </Text>
        </View>
        <Text style={[styles.label, { color: colors.textMuted }]}>
          Shopee Open API — App ID
        </Text>
        <TextInput
          style={[styles.input, inputThemeStyle]}
          placeholderTextColor={colors.textMuted}
          value={shopeeAppId}
          onChangeText={setShopeeAppId}
          placeholder="Ex: 18345670001"
          autoCapitalize="none"
        />
        <Text style={[styles.label, { color: colors.textMuted }]}>
          Shopee Open API — Secret
        </Text>
        <View style={[styles.secretWrap, inputThemeStyle]}>
          <TextInput
            style={[styles.secretInput, { color: colors.text }]}
            placeholderTextColor={colors.textMuted}
            value={shopeeAppSecret}
            onChangeText={setShopeeAppSecret}
            placeholder="Sua chave secreta da Shopee"
            secureTextEntry={!showShopeeSecret}
            autoCapitalize="none"
          />
          <TouchableOpacity
            onPress={() => setShowShopeeSecret((v) => !v)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={showShopeeSecret ? 'eye-off-outline' : 'eye-outline'}
              size={19}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>
        <Text style={[styles.label, { color: colors.textMuted }]}>
          Tag de Associado Amazon (opcional)
        </Text>
        <TextInput
          style={[styles.input, inputThemeStyle]}
          placeholderTextColor={colors.textMuted}
          value={amazonTag}
          onChangeText={setAmazonTag}
          placeholder="Ex: ofertapro-20"
          autoCapitalize="none"
        />
        <Text style={[styles.label, { color: colors.textMuted }]}>
          Tag Mercado Livre (opcional)
        </Text>
        <TextInput
          style={[styles.input, inputThemeStyle]}
          placeholderTextColor={colors.textMuted}
          value={mlTag}
          onChangeText={setMlTag}
          placeholder="Ex: meu_canal_ofertas"
          autoCapitalize="none"
        />
        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          onPress={handleSaveCredentials}
        >
          <View style={styles.btnInnerRow}>
            <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Salvar Credenciais</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* 5. SERVIDOR NA NUVEM — Visual mais discreto + indicador Online/Offline (apenas conta da dona) */}
      {settings?.user?.email?.toLowerCase() === 'iasampaio.2014@gmail.com' ? (
        <View
          style={[
            styles.section,
            {
              backgroundColor: colors.inputBg,
              borderColor: colors.border,
            },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="cloud-outline" size={17} color={colors.textMuted} />
              <Text style={[styles.adminTitle, { color: colors.textMuted }]}>
                Servidor na Nuvem (Admin)
              </Text>
            </View>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor:
                    serverOnline === false ? colors.dangerSoft : colors.successSoft,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDotSmall,
                  {
                    backgroundColor:
                      serverOnline === false ? colors.danger : colors.success,
                  },
                ]}
              />
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '800',
                  color: serverOnline === false ? colors.danger : colors.success,
                }}
              >
                {serverOnline === false ? 'Offline' : 'Online'}
              </Text>
            </View>
          </View>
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
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="https://ofertapro-api-iwca.onrender.com"
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={[
              styles.outlineBtn,
              { borderColor: colors.primary },
            ]}
            onPress={() => {
              setApiBaseUrl(serverUrl);
              onRefreshSettings();
              Alert.alert('Servidor salvo', serverUrl);
            }}
          >
            <Ionicons name="sync-outline" size={15} color={colors.primary} />
            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
              Salvar e Conectar Servidor
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 13,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotSmall: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  trashBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secretWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  secretInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
  },
  adminTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 10,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  section: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
  },
  helperText: {
    fontSize: 12,
    marginBottom: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginBottom: 10,
  },
  saveBtn: {
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  typeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  typeChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  nicheChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 6,
  },
  nicheChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  waRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  channelName: {
    fontSize: 13,
    fontWeight: '700',
  },
  channelMeta: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  channelIdSmall: {
    fontSize: 10,
  },
  deleteText: {
    fontWeight: '700',
    fontSize: 12,
  },
  emptyText: {
    fontSize: 13,
  },
  pairingBox: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 14,
    alignItems: 'center',
  },
  pairingTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 6,
  },
  pairingCode: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 3,
    marginVertical: 4,
  },
  pairingHint: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
  pairingDemoNote: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
    fontWeight: '600',
  },
});
