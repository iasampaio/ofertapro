import { DistributionChannel, Offer, WhatsAppAccount } from '../types';
import { renderStatusCaption } from './copyGenerator';
import {
  registerPublicStoryArt,
  sendEvolutionGroupMedia,
  sendEvolutionWhatsAppStatus,
} from './evolutionStatus';
import { generateOfferStoryArtBuffer } from './storyArtGenerator';
import { sendBaileysImage } from './whatsappBaileys';

export interface DispatchResult {
  channelId: string;
  channelName: string;
  success: boolean;
  message: string;
}

async function sendToTelegram(
  channel: DistributionChannel,
  offer: Offer,
  caption: string
): Promise<DispatchResult> {
  const token = channel.token || process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return {
      channelId: channel.id,
      channelName: channel.name,
      success: false,
      message: 'Token do Bot do Telegram não configurado.',
    };
  }

  const endpoint = `https://api.telegram.org/bot${token}/sendPhoto`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: channel.targetId,
      photo: offer.imageUrl,
      caption,
      parse_mode: 'Markdown',
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return {
      channelId: channel.id,
      channelName: channel.name,
      success: false,
      message: `Telegram HTTP ${res.status}: ${errText}`,
    };
  }

  return {
    channelId: channel.id,
    channelName: channel.name,
    success: true,
    message: 'Enviado com sucesso para o Telegram.',
  };
}

async function sendViaWhatsAppAccount(
  channel: DistributionChannel,
  account: WhatsAppAccount,
  offer: Offer,
  caption: string,
  storyArtBuffer?: Buffer
): Promise<DispatchResult> {
  // 1. Evolution API v2.3.8 explícita: envia grupo com arte 9:16 via URL pública HTTPS (zero "Aguardando mensagem")
  if (account.provider === 'evolution_webhook') {
    const evoRes = await sendEvolutionGroupMedia({
      groupJid: channel.targetId,
      imageUrl: offer.imageUrl,
      caption,
      storyArtBuffer,
      apiUrl: account.apiUrl || undefined,
      apiKey: account.apiToken || undefined,
      instanceName: account.instanceName || undefined,
      ownPhoneNumber: account.phoneNumber,
    });
    return {
      channelId: channel.id,
      channelName: `${channel.name} (${account.label})`,
      success: evoRes.success,
      message: evoRes.message,
    };
  }

  // 2. Contas baileys_native: tenta primeiro via Evolution API v2.3.8 se o mesmo número estiver aberto lá
  // (evita conflito de chaves criptográficas / "Aguardando mensagem" nos grupos!)
  if (account.provider === 'baileys_native' || (!account.apiUrl && account.provider !== 'cloud_api')) {
    const evoRes = await sendEvolutionGroupMedia({
      groupJid: channel.targetId,
      imageUrl: offer.imageUrl,
      caption,
      storyArtBuffer,
      ownPhoneNumber: account.phoneNumber,
    });
    if (evoRes.success) {
      return {
        channelId: channel.id,
        channelName: `${channel.name} (${account.label})`,
        success: true,
        message: evoRes.message,
      };
    }

    const res = await sendBaileysImage(
      account.id,
      account.phoneNumber,
      channel.targetId,
      offer.imageUrl,
      caption,
      storyArtBuffer
    );
    return {
      channelId: channel.id,
      channelName: `${channel.name} (${account.label})`,
      success: res.success,
      message: res.message,
    };
  }

  if (account.provider === 'cloud_api') {
    const phoneNumberId = account.instanceName || process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = account.apiToken || process.env.WHATSAPP_CLOUD_API_TOKEN;
    if (!token || !phoneNumberId) {
      return {
        channelId: channel.id,
        channelName: `${channel.name} (${account.label})`,
        success: false,
        message: 'WhatsApp Cloud API sem Token ou Phone Number ID.',
      };
    }

    const url = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: channel.targetId,
        type: 'image',
        image: { link: offer.imageUrl, caption },
      }),
    });

    if (!res.ok) {
      return {
        channelId: channel.id,
        channelName: `${channel.name} (${account.label})`,
        success: false,
        message: `Meta Cloud API HTTP ${res.status}: ${await res.text()}`,
      };
    }

    return {
      channelId: channel.id,
      channelName: `${channel.name} (${account.label})`,
      success: true,
      message: `Enviado via ${account.label} (${account.phoneNumber}).`,
    };
  }

  // Z-API / Webhook genérico na nuvem
  const baseUrl = account.apiUrl.replace(/\/+$/, '');
  if (!baseUrl) {
    return {
      channelId: channel.id,
      channelName: `${channel.name} (${account.label})`,
      success: false,
      message: `Configure a URL da instância no WhatsApp "${account.label}".`,
    };
  }

  const endpoint = baseUrl;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (account.apiToken) {
    headers['apikey'] = account.apiToken;
    headers['Authorization'] = `Bearer ${account.apiToken}`;
    headers['Client-Token'] = account.apiToken;
  }

  const mediaUrl =
    storyArtBuffer && storyArtBuffer.length > 0
      ? registerPublicStoryArt(storyArtBuffer)
      : offer.imageUrl;

  const payload = {
    phone: channel.targetId,
    image: mediaUrl,
    caption,
    link: offer.affiliateUrl,
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    return {
      channelId: channel.id,
      channelName: `${channel.name} (${account.label})`,
      success: false,
      message: `WhatsApp (${account.label}) HTTP ${res.status}: ${await res.text()}`,
    };
  }

  return {
    channelId: channel.id,
    channelName: `${channel.name} (${account.label})`,
    success: true,
    message: `Enviado no grupo via ${account.label} (${account.phoneNumber}).`,
  };
}

export async function sendWhatsAppStatus(
  account: WhatsAppAccount,
  offer: Offer,
  caption: string,
  storyArtBuffer?: Buffer
): Promise<DispatchResult> {
  // Garante a Arte 9:16 pronta antes de publicar no Status
  let artBuf = storyArtBuffer;
  if (!artBuf) {
    try {
      artBuf = await generateOfferStoryArtBuffer(offer);
    } catch (err) {
      console.warn('[Dispatcher] Fallback p/ foto original no Status:', err);
    }
  }

  // 1. Evolution API v2.3.8 (regra oficial: URL pública HTTPS, allContacts: false, até 12 contatos, timeout 45s, 2 tentativas)
  if (account.provider === 'evolution_webhook') {
    const evoRes = await sendEvolutionWhatsAppStatus({
      imageUrl: offer.imageUrl,
      caption,
      storyArtBuffer: artBuf,
      apiUrl: account.apiUrl || undefined,
      apiKey: account.apiToken || undefined,
      instanceName: account.instanceName || undefined,
      ownPhoneNumber: account.phoneNumber,
    });
    return {
      channelId: `status-${account.id}`,
      channelName: `Status (${account.label})`,
      success: evoRes.success,
      message: evoRes.message,
    };
  }

  // 2. Para contas Baileys nativas, tenta primeiro via Evolution API v2.3.8 configurada (mais confiável p/ Status)
  if (account.provider === 'baileys_native' || !account.apiUrl) {
    const evoRes = await sendEvolutionWhatsAppStatus({
      imageUrl: offer.imageUrl,
      caption,
      storyArtBuffer: artBuf,
      ownPhoneNumber: account.phoneNumber,
    });
    if (evoRes.success) {
      return {
        channelId: `status-${account.id}`,
        channelName: `Status (${account.label})`,
        success: true,
        message: evoRes.message,
      };
    }

    console.warn(
      `[Dispatcher] Evolution Status não disponível (${evoRes.message}), tentando Baileys nativo...`
    );
    const res = await sendBaileysImage(
      account.id,
      account.phoneNumber,
      'status@broadcast',
      offer.imageUrl,
      caption,
      artBuf
    );
    return {
      channelId: `status-${account.id}`,
      channelName: `Status (${account.label})`,
      success: res.success,
      message: res.message,
    };
  }

  // 3. Z-API / Webhook genérico de Status
  const baseUrl = account.apiUrl.replace(/\/+$/, '');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (account.apiToken) {
    headers['apikey'] = account.apiToken;
    headers['Authorization'] = `Bearer ${account.apiToken}`;
    headers['Client-Token'] = account.apiToken;
  }

  const endpoint = baseUrl.includes('send-image-status')
    ? baseUrl
    : `${baseUrl}/send-image-status`;
  const payload = {
    image: offer.imageUrl,
    caption,
    link: offer.affiliateUrl,
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    return {
      channelId: `status-${account.id}`,
      channelName: `Status (${account.label})`,
      success: false,
      message: `Status (${account.label}) HTTP ${res.status}: ${await res.text()}`,
    };
  }

  return {
    channelId: `status-${account.id}`,
    channelName: `Status (${account.label})`,
    success: true,
    message: `Publicado no Status do WhatsApp ${account.label} (${account.phoneNumber})!`,
  };
}

export async function dispatchToChannels(
  channels: DistributionChannel[],
  offer: Offer,
  caption: string,
  whatsappAccounts: WhatsAppAccount[] = []
): Promise<DispatchResult[]> {
  // Remove duplicados pelo mesmo destino (ex: mesmo grupo salvo em vários nichos) — NUNCA posta 2x/3x no mesmo grupo!
  const seenTargets = new Set<string>();
  const enabledChannels = channels.filter((c) => {
    if (!c.enabled) return false;
    const dedupeKey = `${c.type}:${c.whatsappAccountId || 'default'}:${c.targetId}`;
    if (seenTargets.has(dedupeKey)) return false;
    seenTargets.add(dedupeKey);
    return true;
  });

  if (enabledChannels.length === 0) {
    return [
      {
        channelId: 'none',
        channelName: 'Nenhum grupo/canal selecionado',
        success: false,
        message: 'Cadastre ou ative pelo menos um grupo para este nicho na aba Canais.',
      },
    ];
  }

  // Gera a Arte Story 1080x1920 (9:16) uma única vez para todos os Grupos e Status!
  let storyArtBuffer: Buffer | undefined;
  try {
    storyArtBuffer = await generateOfferStoryArtBuffer(offer);
  } catch (err) {
    console.warn('[Dispatcher] Falha ao gerar Arte Story, usando foto original:', err);
  }

  const groupAndOtherChannels = enabledChannels.filter(
    (c) => c.type !== 'whatsapp_status'
  );
  const statusChannels = enabledChannels.filter((c) => c.type === 'whatsapp_status');

  const dispatchSingle = async (
    channel: DistributionChannel
  ): Promise<DispatchResult> => {
    try {
      if (channel.type === 'telegram') {
        return await sendToTelegram(channel, offer, caption);
      }

      const account =
        whatsappAccounts.find((a) => a.id === channel.whatsappAccountId) ||
        whatsappAccounts[0];

      if (channel.type === 'whatsapp_status') {
        if (!account) {
          return {
            channelId: channel.id,
            channelName: channel.name,
            success: false,
            message: 'Conecte um WhatsApp na aba Canais para postar no Status.',
          };
        }
        // Status usa legenda curta otimizada (dentro do limite de caracteres do WhatsApp Status)
        const statusCaption = renderStatusCaption(offer);
        return await sendWhatsAppStatus(account, offer, statusCaption, storyArtBuffer);
      }

      if (account) {
        return await sendViaWhatsAppAccount(
          channel,
          account,
          offer,
          caption,
          storyArtBuffer
        );
      }

      return {
        channelId: channel.id,
        channelName: channel.name,
        success: false,
        message:
          'Nenhum WhatsApp conectado vinculado a este grupo. Conecte um WhatsApp na aba Canais.',
      };
    } catch (err) {
      return {
        channelId: channel.id,
        channelName: channel.name,
        success: false,
        message: err instanceof Error ? err.message : 'Erro desconhecido no envio',
      };
    }
  };

  // 1. Primeiro posta nos Grupos (e Telegram)
  const groupResults = await Promise.all(groupAndOtherChannels.map(dispatchSingle));

  // 2. Assim que postar no grupo, aguarda 2s e posta AUTOMATICAMENTE no Status do mesmo WhatsApp!
  const statusResults: DispatchResult[] = [];
  const postedStatusAccountIds = new Set<string>();

  if (statusChannels.length > 0) {
    if (groupAndOtherChannels.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    for (const stChannel of statusChannels) {
      if (stChannel.whatsappAccountId) {
        postedStatusAccountIds.add(stChannel.whatsappAccountId);
      }
      statusResults.push(await dispatchSingle(stChannel));
    }
  }

  // Se postou em algum Grupo de WhatsApp e ainda não disparou Status para essa conta, dispara agora!
  const anyGroupPosted = groupResults.some((r) => r.success);
  if (anyGroupPosted && statusChannels.length === 0) {
    const usedAccounts = new Map<string, WhatsAppAccount>();
    for (const ch of groupAndOtherChannels) {
      if (ch.type === 'telegram') continue;
      const acc =
        whatsappAccounts.find((a) => a.id === ch.whatsappAccountId) ||
        whatsappAccounts[0];
      if (acc && !postedStatusAccountIds.has(acc.id)) {
        usedAccounts.set(acc.id, acc);
      }
    }

    if (usedAccounts.size > 0) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const statusCaption = renderStatusCaption(offer);
      for (const acc of usedAccounts.values()) {
        try {
          const stRes = await sendWhatsAppStatus(acc, offer, statusCaption, storyArtBuffer);
          statusResults.push(stRes);
        } catch (err) {
          console.warn('[Dispatcher] Erro ao espelhar grupo -> Status:', err);
        }
      }
    }
  }

  return [...groupResults, ...statusResults];
}
