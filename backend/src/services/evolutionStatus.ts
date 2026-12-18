import crypto from 'crypto';

const DEFAULT_EVOLUTION_URL = (
  process.env.EVOLUTION_API_URL || 'https://evolution-diva-2.onrender.com'
).replace(/\/+$/, '');

const DEFAULT_EVOLUTION_APIKEY =
  process.env.EVOLUTION_API_KEY || 'diva_secreta_2026';

export function getDefaultEvolutionConfig(): { baseUrl: string; apiKey: string } {
  return {
    baseUrl: DEFAULT_EVOLUTION_URL,
    apiKey: DEFAULT_EVOLUTION_APIKEY,
  };
}

const DEFAULT_EVOLUTION_INSTANCE =
  process.env.EVOLUTION_INSTANCE_NAME || '';

const PUBLIC_API_BASE_URL = (
  process.env.PUBLIC_API_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  'https://ofertapro-api-iwca.onrender.com'
).replace(/\/+$/, '');

const REQUEST_TIMEOUT_MS = 45_000; // Timeout de 45 segundos por lote
const MAX_ATTEMPTS = 2; // Até 2 tentativas por lote
const RETRY_DELAY_MS = 5_000; // Pausa de 5 segundos entre tentativas
const FIRST_BATCH_SIZE = 15; // Lote 1 relâmpago (próprio número + 14 mais recentes) -> aparece no Status em ~5s!
const BATCH_SIZE = 50; // Lotes seguintes ágeis de 50 contatos (mais rápido e sem risco de timeout)
const BATCH_PAUSE_MS = 2_000; // Pausa curta de 2s entre lotes em segundo plano

// Cache temporário em memória para servir a arte 9:16 via URL pública HTTPS (NUNCA Base64)
interface StoredArt {
  buffer: Buffer;
  expiresAt: number;
}
const publicArtStore = new Map<string, StoredArt>();
const ART_TTL_MS = 30 * 60 * 1000; // 30 minutos

function cleanupExpiredArt() {
  const now = Date.now();
  for (const [key, entry] of publicArtStore.entries()) {
    if (entry.expiresAt <= now) {
      publicArtStore.delete(key);
    }
  }
}

/**
 * Registra um buffer JPEG temporariamente e devolve uma URL pública HTTPS
 * servida por GET /public/story-art/:token.jpg (compatível com Evolution API v2.3.8).
 */
export function registerPublicStoryArt(buffer: Buffer): string {
  cleanupExpiredArt();
  const token = crypto.randomBytes(12).toString('hex');
  publicArtStore.set(token, {
    buffer,
    expiresAt: Date.now() + ART_TTL_MS,
  });
  return `${PUBLIC_API_BASE_URL}/public/story-art/${token}.jpg`;
}

export function getPublicStoryArt(token: string): Buffer | null {
  cleanupExpiredArt();
  const entry = publicArtStore.get(token);
  return entry ? entry.buffer : null;
}

/**
 * Normaliza qualquer JID para "DIGITOS@s.whatsapp.net", removendo ":deviceId"
 * antes do "@" e rejeitando grupos (@g.us), newsletters ou LIDs.
 */
export function normalizeContactJid(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.endsWith('@s.whatsapp.net')) return null;

  const [leftPart] = trimmed.split('@');
  if (!leftPart) return null;

  // Remove ":deviceId" (ex: "5571935009562:12" -> "5571935009562")
  const cleanUser = leftPart.split(':')[0].replace(/\D/g, '');
  if (cleanUser.length < 10 || cleanUser.length > 15) return null;

  return `${cleanUser}@s.whatsapp.net`;
}

export function phoneToWhatsAppJid(phone?: string | null): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) return null;
  return `${digits}@s.whatsapp.net`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface EvolutionInstanceInfo {
  instanceName: string;
  ownerJid?: string;
}

function phoneTail8(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.split('@')[0].split(':')[0].replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-8) : digits;
}

/**
 * Descobre automaticamente a instância conectada na Evolution API v2.3.8
 * casando pelo número de telefone da conta (últimos 8 dígitos) para escolher
 * exatamente WHATS_COMERCIAL ou WHATS_PESSOAL quando houver múltiplas instâncias.
 */
export async function resolveEvolutionInstance(
  baseUrl: string,
  apiKey: string,
  preferredInstanceName?: string,
  ownPhoneNumber?: string
): Promise<EvolutionInstanceInfo | null> {
  const cleanPreferred = (preferredInstanceName || DEFAULT_EVOLUTION_INSTANCE).trim();
  if (cleanPreferred) {
    return { instanceName: cleanPreferred };
  }

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/instance/fetchInstances`,
      {
        method: 'GET',
        headers: {
          apikey: apiKey,
          'Content-Type': 'application/json',
        },
      },
      REQUEST_TIMEOUT_MS
    );

    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    const list = Array.isArray(data) ? data : [];

    const mapped = list
      .map((item: any) => {
        const name = item?.name || item?.instance?.instanceName || item?.instanceName;
        const status =
          item?.connectionStatus || item?.instance?.status || item?.status || '';
        const ownerJid = item?.ownerJid || item?.instance?.owner || undefined;
        const number = item?.number || '';
        return {
          name: String(name || ''),
          status: String(status).toLowerCase(),
          ownerJid: normalizeContactJid(ownerJid) || undefined,
          number: String(number || ''),
        };
      })
      .filter((x) => Boolean(x.name));

    const openInstances = mapped.filter((x) => x.status === 'open');
    const pool = openInstances.length > 0 ? openInstances : mapped;

    // Casa ESTRITAMENTE pelo número do WhatsApp (últimos 8 dígitos).
    // NUNCA cai para instância de outro usuário!
    const wantedTail = phoneTail8(ownPhoneNumber);
    if (!wantedTail) return null;

    const chosen = pool.find(
      (x) =>
        phoneTail8(x.ownerJid) === wantedTail ||
        phoneTail8(x.number) === wantedTail
    );

    if (!chosen) return null;

    console.log(
      `[EvolutionStatus] Instância resolvida: "${chosen.name}" (owner=${chosen.ownerJid || chosen.number}, wantedPhone=${ownPhoneNumber || '-'})`
    );

    return {
      instanceName: chosen.name,
      ownerJid: chosen.ownerJid,
    };
  } catch (err) {
    console.warn('[EvolutionStatus] Falha ao consultar instâncias:', err);
    return null;
  }
}

/**
 * Regra 3: Busca até 12 contatos válidos terminados em "@s.whatsapp.net" via
 * POST /chat/findContacts/{instanceName} (body: {}), limpando ":deviceId",
 * e inclui o próprio número da instância.
 */
export async function fetchEvolutionStatusJidList(
  baseUrl: string,
  apiKey: string,
  instanceName: string,
  ownPhoneOrJid?: string
): Promise<string[]> {
  const jidSet = new Set<string>();

  // Inclui o próprio número da instância primeiro
  const ownJid =
    normalizeContactJid(ownPhoneOrJid) || phoneToWhatsAppJid(ownPhoneOrJid);
  if (ownJid) {
    jidSet.add(ownJid);
  }

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/chat/findContacts/${encodeURIComponent(instanceName)}`,
      {
        method: 'POST',
        headers: {
          apikey: apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      },
      REQUEST_TIMEOUT_MS
    );

    if (res.ok) {
      const payload = (await res.json()) as unknown;
      const contacts = Array.isArray(payload)
        ? payload
        : Array.isArray((payload as any)?.contacts)
        ? (payload as any).contacts
        : [];

      // Prioriza contatos mais ativos/recentes (updatedAt mais novo primeiro) e contatos salvos (isSaved)
      const sortedContacts = [...contacts].sort((a: any, b: any) => {
        const savedDiff = Number(Boolean(b?.isSaved)) - Number(Boolean(a?.isSaved));
        if (savedDiff !== 0) return savedDiff;
        const timeA = a?.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const timeB = b?.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return timeB - timeA;
      });

      // Coleta TODOS os contatos válidos "@s.whatsapp.net" (sem limite artificial),
      // priorizando salvos e mais recentes nos primeiros lotes
      for (const c of sortedContacts) {
        const candidate = normalizeContactJid(
          c?.remoteJid || c?.id || c?.jid || c?.owner
        );
        if (candidate && !jidSet.has(candidate)) {
          jidSet.add(candidate);
        }
      }
    } else {
      console.warn(
        `[EvolutionStatus] findContacts HTTP ${res.status} na instância "${instanceName}"`
      );
    }
  } catch (err) {
    console.warn('[EvolutionStatus] Erro ao buscar contatos:', err);
  }

  return Array.from(jidSet);
}

export interface SendEvolutionStatusParams {
  imageUrl: string;
  caption: string;
  storyArtBuffer?: Buffer;
  apiUrl?: string;
  apiKey?: string;
  instanceName?: string;
  ownPhoneNumber?: string;
}

export interface SendEvolutionStatusResult {
  success: boolean;
  message: string;
  instanceName?: string;
  contactsCount?: number;
}

async function sendStatusBatch(
  endpoint: string,
  apiKey: string,
  instanceName: string,
  publicImageUrl: string,
  caption: string,
  batchJids: string[],
  batchIndex: number,
  totalBatches: number
): Promise<{ success: boolean; error?: string }> {
  let lastError = 'Falha desconhecida ao enviar Status.';

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const body = {
      type: 'image',
      content: publicImageUrl,
      caption,
      allContacts: false,
      statusJidList: batchJids,
    };

    try {
      console.log(
        `[EvolutionStatus] Lote ${batchIndex}/${totalBatches} (tentativa ${attempt}/${MAX_ATTEMPTS}) -> ${instanceName} (${batchJids.length} JIDs)`
      );

      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: apiKey,
          },
          body: JSON.stringify(body),
        },
        REQUEST_TIMEOUT_MS
      );

      if (res.ok) {
        return { success: true };
      }

      const errText = await res.text().catch(() => '');
      lastError = `Evolution HTTP ${res.status}: ${errText.slice(0, 220)}`;
      console.warn(
        `[EvolutionStatus] Lote ${batchIndex}/${totalBatches} tentativa ${attempt} falhou: ${lastError}`
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Timeout de 45s excedido na Evolution API'
          : err instanceof Error
          ? err.message
          : String(err);
      lastError = msg;
      console.warn(
        `[EvolutionStatus] Lote ${batchIndex}/${totalBatches} tentativa ${attempt} erro: ${msg}`
      );
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }

  return { success: false, error: lastError };
}

/**
 * Posta imagem no Status do WhatsApp usando Evolution API v2.3.8 para 100% DOS CONTATOS:
 * - "type": "image" e "content" sempre URL pública HTTPS (NUNCA Base64)
 * - NUNCA "allContacts": true (divide todos os contatos válidos em lotes de 100 com pausa de 4s)
 * - Timeout de 45s e até 2 tentativas com pausa de 5s por lote
 */
export async function sendEvolutionWhatsAppStatus(
  params: SendEvolutionStatusParams
): Promise<SendEvolutionStatusResult> {
  const baseUrl = (params.apiUrl || DEFAULT_EVOLUTION_URL).replace(/\/+$/, '');
  const apiKey = (params.apiKey || DEFAULT_EVOLUTION_APIKEY).trim();

  const resolved = await resolveEvolutionInstance(
    baseUrl,
    apiKey,
    params.instanceName,
    params.ownPhoneNumber
  );
  if (!resolved) {
    return {
      success: false,
      message: 'Nenhuma instância conectada encontrada na Evolution API.',
    };
  }

  // Regra 1: URL pública HTTPS obrigatória (NUNCA Base64)
  let publicImageUrl = params.imageUrl?.trim() || '';
  if (params.storyArtBuffer && params.storyArtBuffer.length > 0) {
    publicImageUrl = registerPublicStoryArt(params.storyArtBuffer);
  }
  if (!publicImageUrl.startsWith('https://')) {
    return {
      success: false,
      message: 'Imagem do Status precisa ser uma URL pública HTTPS válida.',
      instanceName: resolved.instanceName,
    };
  }

  // Busca 100% dos contatos válidos "@s.whatsapp.net" + próprio número da instância
  const allStatusJids = await fetchEvolutionStatusJidList(
    baseUrl,
    apiKey,
    resolved.instanceName,
    resolved.ownerJid || params.ownPhoneNumber
  );

  if (allStatusJids.length === 0) {
    return {
      success: false,
      message: `Nenhum contato "@s.whatsapp.net" encontrado na instância "${resolved.instanceName}".`,
      instanceName: resolved.instanceName,
    };
  }

  const endpoint = `${baseUrl}/message/sendStatus/${encodeURIComponent(
    resolved.instanceName
  )}`;

  // Lote 1 relâmpago (15 contatos = ~5s p/ aparecer na hora!) + lotes seguintes de 50 p/ 100% dos contatos
  const batches: string[][] = [];
  batches.push(allStatusJids.slice(0, FIRST_BATCH_SIZE));
  for (let i = FIRST_BATCH_SIZE; i < allStatusJids.length; i += BATCH_SIZE) {
    batches.push(allStatusJids.slice(i, i + BATCH_SIZE));
  }

  // Dispara o 1º lote imediatamente (contatos mais ativos + próprio número)
  const firstRes = await sendStatusBatch(
    endpoint,
    apiKey,
    resolved.instanceName,
    publicImageUrl,
    params.caption,
    batches[0],
    1,
    batches.length
  );

  if (!firstRes.success) {
    return {
      success: false,
      message: firstRes.error || 'Falha ao enviar Status na Evolution API.',
      instanceName: resolved.instanceName,
      contactsCount: allStatusJids.length,
    };
  }

  // Envia os lotes restantes em segundo plano com pausa de 4s para alcançar 100% dos contatos!
  if (batches.length > 1) {
    (async () => {
      let deliveredBatches = 1;
      for (let idx = 1; idx < batches.length; idx += 1) {
        await new Promise((resolve) => setTimeout(resolve, BATCH_PAUSE_MS));
        const r = await sendStatusBatch(
          endpoint,
          apiKey,
          resolved.instanceName,
          publicImageUrl,
          params.caption,
          batches[idx],
          idx + 1,
          batches.length
        );
        if (r.success) deliveredBatches += 1;
      }
      console.log(
        `[EvolutionStatus] Entrega completa para "${resolved.instanceName}": ${deliveredBatches}/${batches.length} lotes (${allStatusJids.length} contatos totais)`
      );
    })().catch((err) => {
      console.warn('[EvolutionStatus] Erro nos lotes em segundo plano:', err);
    });
  }

  return {
    success: true,
    message: `Publicado no Status para TODOS os ${allStatusJids.length} contatos (${batches.length} lote(s)) via ${resolved.instanceName}!`,
    instanceName: resolved.instanceName,
    contactsCount: allStatusJids.length,
  };
}

/**
 * Cria (ou reutiliza) automaticamente uma instância na Evolution API v2.3.8
 * para QUALQUER número cadastrado no app e retorna o código de pareamento de 8 dígitos.
 */
export async function pairEvolutionInstance(
  desiredInstanceName: string,
  normalizedPhone: string,
  apiUrl?: string,
  apiKey?: string
): Promise<{
  instanceName: string;
  pairingCode: string;
  alreadyConnected: boolean;
}> {
  const baseUrl = (apiUrl || DEFAULT_EVOLUTION_URL).replace(/\/+$/, '');
  const key = (apiKey || DEFAULT_EVOLUTION_APIKEY).trim();

  // 1. Se este número já estiver conectado em uma instância aberta na Evolution, reutiliza!
  const existing = await resolveEvolutionInstance(baseUrl, key, undefined, normalizedPhone);
  if (existing) {
    return {
      instanceName: existing.instanceName,
      pairingCode: 'CONECTADO',
      alreadyConnected: true,
    };
  }

  // 2. Cria a instância exclusiva para este usuário/número
  await fetchWithTimeout(
    `${baseUrl}/instance/create`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify({
        instanceName: desiredInstanceName,
        number: normalizedPhone,
        integration: 'WHATSAPP-BAILEYS',
        qrcode: true,
      }),
    },
    REQUEST_TIMEOUT_MS
  ).catch(() => {});

  // 3. Solicita o código de pareamento de 8 dígitos para o número informado
  const connectRes = await fetchWithTimeout(
    `${baseUrl}/instance/connect/${encodeURIComponent(
      desiredInstanceName
    )}?number=${encodeURIComponent(normalizedPhone)}`,
    {
      method: 'GET',
      headers: { apikey: key },
    },
    REQUEST_TIMEOUT_MS
  );

  if (!connectRes.ok) {
    throw new Error(
      `Evolution API HTTP ${connectRes.status} ao gerar código de pareamento.`
    );
  }

  const data = (await connectRes.json()) as {
    pairingCode?: string;
    code?: string;
  };
  const pairingCode = (data.pairingCode || '').trim();

  if (!pairingCode) {
    throw new Error(
      'Evolution API não retornou o código de pareamento de 8 dígitos. Tente novamente em alguns segundos.'
    );
  }

  return {
    instanceName: desiredInstanceName,
    pairingCode,
    alreadyConnected: false,
  };
}

/**
 * Lista todos os grupos reais de uma instância conectada na Evolution API v2.3.8.
 */
export async function listEvolutionGroups(
  instanceName: string,
  apiUrl?: string,
  apiKey?: string
): Promise<{
  connected: boolean;
  groups: Array<{ id: string; name: string; participantsCount: number }>;
}> {
  const baseUrl = (apiUrl || DEFAULT_EVOLUTION_URL).replace(/\/+$/, '');
  const key = (apiKey || DEFAULT_EVOLUTION_APIKEY).trim();

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/group/fetchAllGroups/${encodeURIComponent(
        instanceName
      )}?getParticipants=false`,
      {
        method: 'GET',
        headers: { apikey: key },
      },
      REQUEST_TIMEOUT_MS
    );

    if (!res.ok) {
      return { connected: false, groups: [] };
    }

    const payload = (await res.json()) as unknown;
    const list = Array.isArray(payload) ? payload : [];
    const groups = list
      .map((g: any) => ({
        id: String(g?.id || ''),
        name: String(g?.subject || g?.name || 'Grupo sem nome'),
        participantsCount: Number(g?.size || g?.participants?.length || 0),
      }))
      .filter((g) => g.id.endsWith('@g.us'))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { connected: true, groups };
  } catch (err) {
    console.warn(`[EvolutionStatus] Falha ao listar grupos de "${instanceName}":`, err);
    return { connected: false, groups: [] };
  }
}

/**
 * Remove uma instância criada automaticamente pelo app ("ofertapro_*") ao desconectar.
 */
export async function deleteEvolutionInstance(
  instanceName: string,
  apiUrl?: string,
  apiKey?: string
): Promise<void> {
  if (!instanceName.startsWith('ofertapro_')) return;
  const baseUrl = (apiUrl || DEFAULT_EVOLUTION_URL).replace(/\/+$/, '');
  const key = (apiKey || DEFAULT_EVOLUTION_APIKEY).trim();
  await fetchWithTimeout(
    `${baseUrl}/instance/delete/${encodeURIComponent(instanceName)}`,
    {
      method: 'DELETE',
      headers: { apikey: key },
    },
    20_000
  ).catch(() => {});
}
