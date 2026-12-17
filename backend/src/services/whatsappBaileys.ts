import fs from 'fs';
import path from 'path';
import { scheduleCloudBackup } from './cloudPersistence';

const SESSIONS_ROOT = path.join(__dirname, '..', '..', 'data', 'wa_sessions');
if (!fs.existsSync(SESSIONS_ROOT)) {
  fs.mkdirSync(SESSIONS_ROOT, { recursive: true });
}

interface ActiveSession {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sock: any;
  connected: boolean;
  phoneNumber: string;
  contactJids: Set<string>;
  lastError?: string;
}

const sessions = new Map<string, ActiveSession>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function loadBaileys(): Promise<{ baileys: any; pino: any }> {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const dynamicImport = new Function('m', 'return import(m)') as (m: string) => Promise<unknown>;
  const baileys = await dynamicImport('@whiskeysockets/baileys');
  const pinoMod = (await dynamicImport('pino')) as { default?: unknown };
  const pino = pinoMod.default || pinoMod;
  return { baileys, pino };
}

function getSessionDir(accountId: string): string {
  const dir = path.join(SESSIONS_ROOT, accountId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Inicia uma sessão real do WhatsApp via Baileys, aguarda o WebSocket ficar pronto
 * (evento `qr`) e solicita o código oficial de 8 dígitos.
 */
export async function requestBaileysPairingCode(
  accountId: string,
  phoneNumber: string
): Promise<{ pairingCode: string; connected: boolean }> {
  const { baileys, pino } = await loadBaileys();
  const makeWASocket = baileys.default || baileys.makeWASocket;
  const { useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason } = baileys;

  const sessionDir = getSessionDir(accountId);
  const existing = sessions.get(accountId);
  if (existing?.sock) {
    try {
      existing.sock.end(undefined);
    } catch {
      // ignora
    }
    sessions.delete(accountId);
  }
  try {
    fs.rmSync(sessionDir, { recursive: true, force: true });
    fs.mkdirSync(sessionDir, { recursive: true });
  } catch {
    // ignora
  }

  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const { version } = await fetchLatestBaileysVersion();
  const logger = pino({ level: 'silent' });

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    // Tupla oficial recomendada pelo Baileys para Pareamento por Número de Telefone
    browser: ['Ubuntu', 'Chrome', '20.0.04'],
    markOnlineOnConnect: false,
    syncFullHistory: false,
    connectTimeoutMs: 30000,
    keepAliveIntervalMs: 15000,
  });

  const entry: ActiveSession = {
    sock,
    connected: false,
    phoneNumber,
    contactJids: new Set<string>(),
  };
  sessions.set(accountId, entry);

  sock.ev.on('creds.update', async () => {
    await saveCreds();
    scheduleCloudBackup();
  });

  // Coleta contatos reais da agenda para o Status do WhatsApp
  sock.ev.on('contacts.upsert', (contacts: Array<{ id?: string }>) => {
    for (const c of contacts || []) {
      if (c.id && c.id.endsWith('@s.whatsapp.net')) {
        entry.contactJids.add(c.id);
      }
    }
  });
  sock.ev.on('messaging-history.set', (data: { contacts?: Array<{ id?: string }> }) => {
    for (const c of data?.contacts || []) {
      if (c.id && c.id.endsWith('@s.whatsapp.net')) {
        entry.contactJids.add(c.id);
      }
    }
  });

  const cleanPhone = phoneNumber.replace(/\D/g, '');

  const pairingCode = await new Promise<string>((resolve, reject) => {
    let requested = false;
    const timeout = setTimeout(() => {
      reject(new Error('Tempo esgotado aguardando o WhatsApp iniciar. Tente novamente.'));
    }, 25000);

    sock.ev.on(
      'connection.update',
      async (update: {
        connection?: string;
        qr?: string;
        lastDisconnect?: { error?: { output?: { statusCode?: number }; message?: string } };
      }) => {
        const { connection, qr, lastDisconnect } = update;

        if (qr && !requested) {
          requested = true;
          try {
            const rawCode: string = await sock.requestPairingCode(cleanPhone);
            clearTimeout(timeout);
            const formatted =
              rawCode.length === 8
                ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}`
                : rawCode;
            console.log(`[Baileys] Código gerado para ${cleanPhone}: ${formatted}`);
            resolve(formatted);
          } catch (err) {
            clearTimeout(timeout);
            reject(err);
          }
        }

        if (connection === 'open') {
          entry.connected = true;
          entry.lastError = undefined;
          console.log(`[Baileys] WhatsApp ${cleanPhone} (${accountId}) CONECTADO!`);
        } else if (connection === 'close') {
          entry.connected = false;
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          entry.lastError = lastDisconnect?.error?.message || `Code ${statusCode}`;
          console.log(`[Baileys] Conexão fechada (${cleanPhone}): statusCode=${statusCode}`);

          // Código 515 = restart obrigatório logo após o pareamento (reconecta automaticamente!)
          const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
          if (shouldReconnect && entry.sock) {
            setTimeout(() => {
              reconnectBaileysSession(accountId, cleanPhone).catch(() => {});
            }, 2000);
          } else {
            sessions.delete(accountId);
          }
        }
      }
    );
  });

  return { pairingCode, connected: entry.connected };
}

export async function reconnectBaileysSession(
  accountId: string,
  phoneNumber: string
): Promise<ActiveSession | null> {
  const sessionDir = getSessionDir(accountId);
  if (!fs.existsSync(path.join(sessionDir, 'creds.json'))) {
    return null;
  }

  const { baileys, pino } = await loadBaileys();
  const makeWASocket = baileys.default || baileys.makeWASocket;
  const { useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason } = baileys;

  const prev = sessions.get(accountId);
  if (prev?.connected && prev.sock) {
    return prev;
  }

  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const { version } = await fetchLatestBaileysVersion();
  const logger = pino({ level: 'silent' });

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '20.0.04'],
    markOnlineOnConnect: false,
    syncFullHistory: false,
    connectTimeoutMs: 30000,
    keepAliveIntervalMs: 15000,
  });

  const entry: ActiveSession = {
    sock,
    connected: false,
    phoneNumber,
    contactJids: prev?.contactJids || new Set<string>(),
  };
  sessions.set(accountId, entry);

  sock.ev.on('creds.update', async () => {
    await saveCreds();
    scheduleCloudBackup();
  });

  // Coleta contatos reais da agenda para o Status do WhatsApp
  sock.ev.on('contacts.upsert', (contacts: Array<{ id?: string }>) => {
    for (const c of contacts || []) {
      if (c.id && c.id.endsWith('@s.whatsapp.net')) {
        entry.contactJids.add(c.id);
      }
    }
  });
  sock.ev.on('messaging-history.set', (data: { contacts?: Array<{ id?: string }> }) => {
    for (const c of data?.contacts || []) {
      if (c.id && c.id.endsWith('@s.whatsapp.net')) {
        entry.contactJids.add(c.id);
      }
    }
  });

  // Aguarda realmente a conexão abrir (até 18s) antes de tentar enviar imagem!
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve();
      }
    };
    const timer = setTimeout(done, 18000);

    sock.ev.on(
      'connection.update',
      (update: {
        connection?: string;
        lastDisconnect?: { error?: { output?: { statusCode?: number } } };
      }) => {
        if (update.connection === 'open') {
          entry.connected = true;
          console.log(`[Baileys] Reconectado com sucesso: ${phoneNumber}`);
          done();
        } else if (update.connection === 'close') {
          entry.connected = false;
          const code = update.lastDisconnect?.error?.output?.statusCode;
          const loggedOut = code === DisconnectReason.loggedOut || code === 401;
          if (loggedOut) {
            sessions.delete(accountId);
            done();
          }
        }
      }
    );
  });

  return entry.connected ? entry : null;
}

export async function sendBaileysImage(
  accountId: string,
  phoneNumber: string,
  targetJid: string,
  imageUrl: string,
  caption: string,
  preRenderedBuffer?: Buffer
): Promise<{ success: boolean; message: string }> {
  let entry: ActiveSession | null | undefined = sessions.get(accountId);
  if (!entry || !entry.connected) {
    entry = await reconnectBaileysSession(accountId, phoneNumber);
  }
  if (!entry || !entry.sock) {
    return {
      success: false,
      message:
        'WhatsApp ainda não está pareado. Gere o código de 8 dígitos na aba Canais e digite no seu WhatsApp.',
    };
  }

  const jid =
    targetJid === 'status@broadcast' || targetJid.includes('@')
      ? targetJid
      : `${targetJid.replace(/\D/g, '')}@s.whatsapp.net`;

  // Usa a Arte Story 9:16 já renderizada (pronta p/ WhatsApp e Instagram) ou baixa a foto original como fallback
  let imagePayload: { url: string } | Buffer = preRenderedBuffer || { url: imageUrl };
  if (!preRenderedBuffer) {
    try {
      const imgRes = await fetch(imageUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
        },
      });
      if (imgRes.ok) {
        imagePayload = Buffer.from(await imgRes.arrayBuffer());
      }
    } catch {
      // Fallback para URL direta
    }
  }

  if (jid === 'status@broadcast') {
    const myRawId = entry.sock.user?.id || '';
    const myRawLid = entry.sock.user?.lid || '';
    const myDigits = myRawId
      ? myRawId.split(':')[0].split('@')[0].replace(/\D/g, '')
      : phoneNumber.replace(/\D/g, '');
    const myJid = `${myDigits}@s.whatsapp.net`;
    const myLid = myRawLid
      ? `${myRawLid.split(':')[0].split('@')[0]}@lid`
      : null;

    // Normaliza qualquer JID removendo o sufixo ":device"
    const normalizeUserJid = (raw?: string): string | null => {
      if (!raw || typeof raw !== 'string') return null;
      if (raw.endsWith('@s.whatsapp.net')) {
        const digits = raw.split(':')[0].split('@')[0].replace(/\D/g, '');
        return digits.length >= 10 ? `${digits}@s.whatsapp.net` : null;
      }
      return null;
    };

    // Coleta contatos reais dos grupos caso o cache esteja pequeno
    if (entry.contactJids.size < 10) {
      try {
        const groupsObj = (await entry.sock.groupFetchAllParticipating()) as Record<
          string,
          { participants?: Array<{ id?: string; phoneNumber?: string }> }
        >;
        for (const g of Object.values(groupsObj || {})) {
          for (const p of g.participants || []) {
            const candidate =
              normalizeUserJid(p.phoneNumber) || normalizeUserJid(p.id);
            if (candidate && candidate !== myJid) {
              entry.contactJids.add(candidate);
            }
            if (entry.contactJids.size >= 40) break;
          }
          if (entry.contactJids.size >= 40) break;
        }
      } catch (err) {
        console.warn('[Baileys] Aviso ao coletar contatos para Status:', err);
      }
    }

    // Mantém statusJidList enxuta (seu JID + seu LID limpo + até 25 contatos) para não dar timeout na criptografia
    const statusJidSet = new Set<string>([myJid]);
    if (myLid) statusJidSet.add(myLid);
    for (const cJid of entry.contactJids) {
      const clean = normalizeUserJid(cJid);
      if (clean) statusJidSet.add(clean);
      if (statusJidSet.size >= 27) break;
    }

    const statusJidList = Array.from(statusJidSet);
    const shortCaption = caption.slice(0, 650);

    console.log(
      `[Baileys] Postando Status com Arte 9:16: ${statusJidList.length} destinos (myJid=${myJid}, myLid=${myLid || 'none'})`
    );

    const sent = await entry.sock.sendMessage(
      'status@broadcast',
      {
        image: imagePayload,
        mimetype: 'image/jpeg',
        caption: shortCaption,
      },
      {
        broadcast: true,
        statusJidList,
      }
    );

    console.log(
      `[Baileys] Status enviado! msgId=${sent?.key?.id || 'ok'} (${statusJidList.length} destinos)`
    );

    return {
      success: true,
      message: `Publicado no Status do WhatsApp com Arte (${statusJidList.length} contato(s))!`,
    };
  }

  await entry.sock.sendMessage(jid, {
    image: imagePayload,
    mimetype: 'image/jpeg',
    caption,
  });

  return { success: true, message: 'Enviado no WhatsApp com foto!' };
}

export async function listBaileysGroups(
  accountId: string,
  phoneNumber = ''
): Promise<Array<{ id: string; name: string; participantsCount: number }>> {
  let entry: ActiveSession | null | undefined = sessions.get(accountId);
  if (!entry || !entry.connected) {
    entry = await reconnectBaileysSession(accountId, phoneNumber);
  }
  if (!entry || !entry.sock) {
    return [];
  }
  const groupsObj = (await entry.sock.groupFetchAllParticipating()) as Record<
    string,
    { id: string; subject?: string; participants?: unknown[] }
  >;
  return Object.values(groupsObj)
    .map((g) => ({
      id: g.id,
      name: g.subject || g.id,
      participantsCount: g.participants?.length || 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function isBaileysConnected(accountId: string): boolean {
  return Boolean(sessions.get(accountId)?.connected);
}
