import cron from 'node-cron';
import { dbStore, DEFAULT_TEMPLATES, UserRecord } from '../db';
import { searchOffersAcrossStores } from '../providers';
import { renderOfferCaption } from './copyGenerator';
import { dispatchToChannels } from './dispatcher';
import { NicheId, StoreId } from '../types';

/**
 * Verifica se o horário atual em Brasília (America/Sao_Paulo) está entre 08:00 e 21:59.
 * Postagens automáticas só rodam de 08h às 22h!
 */
export function isWithinBrazilBusinessHours(date = new Date()): boolean {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    hour: 'numeric',
    hour12: false,
  }).format(date);
  const hour = parseInt(hourStr, 10);
  return hour >= 8 && hour < 22;
}

export function clampToBusinessHours(targetDate: Date): Date {
  const result = new Date(targetDate.getTime());
  for (let i = 0; i < 24; i++) {
    if (isWithinBrazilBusinessHours(result)) {
      return result;
    }
    result.setTime(result.getTime() + 60 * 60 * 1000);
  }
  return result;
}

function inferStoreFromOfferId(offerId?: string): StoreId | null {
  if (!offerId) return null;
  if (offerId.startsWith('shp-')) return 'shopee';
  if (offerId.startsWith('lom-')) return 'lomadee';
  if (offerId.startsWith('ml-')) return 'mercadolivre';
  if (offerId.startsWith('amz-')) return 'amazon';
  if (offerId.startsWith('ali-')) return 'aliexpress';
  return null;
}

/**
 * Executa 1 rodada do Piloto Automático Contínuo para um usuário PRO.
 * Busca ofertas novas (sem repetir as últimas 60 postadas) e alterna 1 de cada plataforma
 * (ex: Shopee -> Lomadee -> Shopee -> Lomadee) nos Grupos / Status / Ambos.
 */
export async function runContinuousAutopilotForUser(user: UserRecord): Promise<boolean> {
  const cfg = user.autopilotConfig;
  if (!cfg) return false;

  const niches: NicheId[] = cfg.niches.length > 0 ? cfg.niches : ['todos'];
  const includesAll = niches.includes('todos');
  const chosenNiche = includesAll
    ? 'todos'
    : niches[Math.floor(Math.random() * niches.length)];

  let userChannels = dbStore.listChannels(user.id).filter((c) => c.enabled);
  const whatsappAccounts = dbStore.listWhatsAppAccounts(user.id);
  const targetChannels: typeof userChannels = [];

  if (cfg.targetMode === 'groups' || cfg.targetMode === 'both') {
    const groupChannels = userChannels.filter((c) => c.type !== 'whatsapp_status');
    const matched =
      cfg.channelIds && cfg.channelIds.length > 0
        ? groupChannels.filter((c) => cfg.channelIds!.includes(c.id))
        : includesAll
        ? groupChannels
        : groupChannels.filter((c) => niches.includes(c.niche) || c.niche === 'todos');
    targetChannels.push(...matched);
  }

  if (cfg.targetMode === 'status' || cfg.targetMode === 'both') {
    const chosenAccounts =
      cfg.whatsappAccountIds.length > 0
        ? whatsappAccounts.filter((a) => cfg.whatsappAccountIds.includes(a.id))
        : whatsappAccounts;

    for (const acc of chosenAccounts) {
      let statusCh = userChannels.find(
        (c) => c.type === 'whatsapp_status' && c.whatsappAccountId === acc.id
      );
      if (!statusCh) {
        statusCh = dbStore.addChannel(user.id, {
          name: `Status — ${acc.label}`,
          type: 'whatsapp_status',
          niche: 'todos',
          whatsappAccountId: acc.id,
          targetId: 'status@broadcast',
        });
        userChannels = [...userChannels, statusCh];
      }
      targetChannels.push(statusCh);
    }
  }

  if (targetChannels.length === 0) return false;

  const chosenStores: StoreId[] =
    cfg.stores && cfg.stores.length > 0
      ? cfg.stores
      : ['shopee', 'lomadee', 'mercadolivre', 'amazon', 'aliexpress'];

  const searchRes = await searchOffersAcrossStores(
    '',
    chosenStores,
    user.credentials,
    chosenNiche
  );

  // Alterna estritamente 1 oferta de cada plataforma ativa (ex: Shopee -> Lomadee -> Shopee...)
  const lastPostedId =
    user.autopilotPostedIds.length > 0
      ? user.autopilotPostedIds[user.autopilotPostedIds.length - 1]
      : undefined;
  const lastStore = inferStoreFromOfferId(lastPostedId);

  const availableStores = chosenStores.filter((st) =>
    searchRes.offers.some((o) => o.store === st)
  );

  let orderedStores = availableStores;
  if (lastStore && availableStores.length > 1) {
    const lastIdx = availableStores.indexOf(lastStore);
    if (lastIdx >= 0) {
      orderedStores = [
        ...availableStores.slice(lastIdx + 1),
        ...availableStores.slice(0, lastIdx + 1),
      ];
    }
  }

  // Filtra pelo desconto mínimo, comissão estimada >= R$ 1,00 e evita repetir ofertas recentes
  // (na Lomadee muitos produtos reais vêm sem preço "de", então permitimos como fallback)
  const MIN_COMMISSION_BRL = 1.0;
  const estimatedCommissionBrl = (o: (typeof searchRes.offers)[number]) =>
    o.commissionRate && o.commissionRate > 0 ? o.price * (o.commissionRate / 100) : MIN_COMMISSION_BRL;
  const hasGoodCommission = (o: (typeof searchRes.offers)[number]) =>
    estimatedCommissionBrl(o) >= MIN_COMMISSION_BRL;

  let offer = undefined as (typeof searchRes.offers)[number] | undefined;

  // 1ª passada: prioriza ofertas inéditas com desconto mínimo E comissão estimada >= R$ 1,00
  for (const targetStore of orderedStores) {
    const storeOffers = searchRes.offers.filter((o) => o.store === targetStore);
    const freshHighCommission = storeOffers.find(
      (o) =>
        (o.discountPercent >= cfg.minDiscount ||
          (o.store === 'lomadee' && o.discountPercent === 0)) &&
        hasGoodCommission(o) &&
        !user.autopilotPostedIds.includes(o.id)
    );
    if (freshHighCommission) {
      offer = freshHighCommission;
      break;
    }
  }

  // 2ª passada (fallback): se nenhuma atingiu R$ 1,00, escolhe a inédita com maior comissão estimada
  if (!offer) {
    for (const targetStore of orderedStores) {
      const storeOffers = searchRes.offers
        .filter(
          (o) =>
            o.store === targetStore &&
            (o.discountPercent >= cfg.minDiscount ||
              (o.store === 'lomadee' && o.discountPercent === 0)) &&
            !user.autopilotPostedIds.includes(o.id)
        )
        .sort((a, b) => estimatedCommissionBrl(b) - estimatedCommissionBrl(a));
      if (storeOffers[0]) {
        offer = storeOffers[0];
        break;
      }
    }
  }

  // Se todas do lote já foram postadas recentemente, pega a próxima da loja da vez
  if (!offer && orderedStores.length > 0) {
    const nextStore = orderedStores[0];
    offer =
      searchRes.offers.find(
        (o) => o.store === nextStore && !user.autopilotPostedIds.includes(o.id)
      ) ||
      searchRes.offers.find((o) => o.store === nextStore) ||
      searchRes.offers[0];
  }

  if (!offer) return false;

  const template =
    DEFAULT_TEMPLATES.find((t) => t.id === user.activeTemplateId) || DEFAULT_TEMPLATES[0];
  const caption = renderOfferCaption(offer, template);

  const results = await dispatchToChannels(
    targetChannels,
    offer,
    caption,
    whatsappAccounts
  );

  const anySuccess = results.some((r) => r.success);
  // Só marca a rodada como concluída se pelo menos 1 envio deu certo
  // (se falhou por queda momentânea do WhatsApp, tenta de novo sem perder o ciclo!)
  if (anySuccess) {
    dbStore.recordAutopilotRun(user.id, offer.id);
    dbStore.incrementUsage(user.id);
  }

  // Registra também no histórico da Agenda para o usuário ver o que o Piloto postou
  const post = dbStore.addScheduledPost(user.id, {
    offer,
    caption,
    channelIds: targetChannels.map((c) => c.id),
    scheduledFor: new Date().toISOString(),
  });
  dbStore.markScheduledPostResult(
    post.id,
    anySuccess ? 'sent' : 'failed',
    anySuccess ? undefined : results.map((r) => `${r.channelName}: ${r.message}`).join(' | ')
  );

  console.log(
    `[Autopilot] Usuário ${user.email} [${offer.store.toUpperCase()}]: "${offer.title.slice(0, 40)}..." -> ${
      anySuccess ? 'ENVIADO' : 'FALHOU'
    }`
  );
  return anySuccess;
}

let autopilotLock = false;
let autopilotLockSince = 0;
const LOCK_MAX_AGE_MS = 2 * 60 * 1000; // Auto-libera trava de segurança após 2 minutos

/**
 * Verifica todos os assinantes PRO com Piloto Automático Contínuo ATIVADO
 * e dispara uma nova oferta sempre que o intervalo (em minutos) tiver passado (08h–22h Brasília).
 */
export async function processContinuousAutopilot(): Promise<number> {
  if (!isWithinBrazilBusinessHours()) return 0;

  if (autopilotLock) {
    if (Date.now() - autopilotLockSince < LOCK_MAX_AGE_MS) {
      return 0;
    }
    console.warn('[Autopilot] Lock anterior excedeu 2 min — liberando automaticamente.');
  }

  autopilotLock = true;
  autopilotLockSince = Date.now();
  try {
    const activeUsers = dbStore.listAutopilotActiveUsers();
    const now = Date.now();
    let executed = 0;

    for (const user of activeUsers) {
      const cfg = user.autopilotConfig;
      if (!cfg) continue;

      const intervalMs = Math.max(1, cfg.intervalMinutes) * 60 * 1000;
      const lastRunMs = user.autopilotLastRun ? new Date(user.autopilotLastRun).getTime() : 0;
      // Margem de 30s para não pular o ciclo quando o cron bate 5–10s antes de fechar o minuto exato
      const elapsedMs = lastRunMs ? now - lastRunMs : intervalMs;

      if (!lastRunMs || elapsedMs >= intervalMs - 30_000) {
        console.log(
          `[Autopilot] Disparando ciclo (${cfg.intervalMinutes} min) para ${user.email} (decorrido: ${Math.round(
            elapsedMs / 60000
          )} min)`
        );
        await runContinuousAutopilotForUser(user).catch((err) => {
          console.error(`[Autopilot] Erro no usuário ${user.email}:`, err);
        });
        executed += 1;
      }
    }

    return executed;
  } finally {
    autopilotLock = false;
    autopilotLockSince = 0;
  }
}

export async function processDueScheduledPosts(forceIgnoreWindow = false): Promise<number> {
  if (!forceIgnoreWindow && !isWithinBrazilBusinessHours()) {
    return 0;
  }

  const duePosts = dbStore.listDuePendingPosts(new Date().toISOString());
  let processed = 0;

  for (const post of duePosts) {
    const owner = dbStore.getUserById(post.userId);
    if (!owner) continue;

    const userChannels = dbStore.listChannels(post.userId);
    const whatsappAccounts = dbStore.listWhatsAppAccounts(post.userId);
    const targetChannels = userChannels.filter((c) => post.channelIds.includes(c.id));

    const results = await dispatchToChannels(
      targetChannels,
      post.offer,
      post.caption,
      whatsappAccounts
    );
    const anySuccess = results.some((r) => r.success);

    if (anySuccess) {
      dbStore.markScheduledPostResult(post.id, 'sent');
    } else {
      const errorMsg = results
        .map((r) => `${r.channelName}: ${r.message}`)
        .join(' | ');
      dbStore.markScheduledPostResult(post.id, 'failed', errorMsg);
    }

    processed += 1;
  }

  return processed;
}

export function startCloudScheduler(): void {
  cron.schedule('* * * * *', () => {
    processDueScheduledPosts(false).catch((err) => {
      console.error('[CloudScheduler] Erro fila manual:', err);
    });
    processContinuousAutopilot().catch((err) => {
      console.error('[CloudScheduler] Erro piloto contínuo:', err);
    });
  });

  console.log(
    '[CloudScheduler] Agendador + Piloto Automático Contínuo ativos (08h–22h Brasília).'
  );
}
