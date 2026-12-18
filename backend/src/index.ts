import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import {
  backupToCloudNow,
  getCloudPersistenceStatus,
  restoreFromCloud,
} from './services/cloudPersistence';
import { getPublicStoryArt } from './services/evolutionStatus';

const PORT = Number(process.env.PORT) || 3333;

async function bootstrap() {
  // 1. Restaura banco SQLite + sessões WhatsApp do Neon PostgreSQL ANTES de abrir o SQLite
  await restoreFromCloud();

  // 2. Importa rotas e agendador somente após a restauração concluída
  const [
    { authRouter },
    { offersRouter },
    { automationRouter },
    { billingRouter },
    { processContinuousAutopilot, startCloudScheduler },
  ] = await Promise.all([
    import('./routes/auth'),
    import('./routes/offers'),
    import('./routes/automation'),
    import('./routes/billing'),
    import('./services/scheduler'),
  ]);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  /** Página pública oficial do OfertaPro (Landing Page + Download do APK) */
  app.get('/', (_req, res) => {
    const landingPath = path.join(__dirname, '..', 'public', 'landing.html');
    const apkUrl =
      process.env.APK_DOWNLOAD_URL ||
      'https://expo.dev/accounts/iasampaio/projects/ofertapro/builds';
    if (fs.existsSync(landingPath)) {
      const html = fs
        .readFileSync(landingPath, 'utf-8')
        .replace(/\{\{APK_DOWNLOAD_URL\}\}/g, apkUrl);
      res.type('html').send(html);
      return;
    }
    res.redirect('/health');
  });

  let lastEvoPingAt = 0;
  app.get('/health', (_req, res) => {
    // Dispara verificação do Piloto Automático sempre que o cron-job.org bater no /health
    processContinuousAutopilot().catch(() => {});

    // Mantém a Evolution API acordada 24h automaticamente a cada 4 min (evita cold start/502 no Status!)
    const now = Date.now();
    if (now - lastEvoPingAt >= 4 * 60 * 1000) {
      lastEvoPingAt = now;
      const evoUrl = (
        process.env.EVOLUTION_API_URL || 'https://evolution-diva-2.onrender.com'
      ).replace(/\/+$/, '');
      fetch(`${evoUrl}/`, { method: 'GET' }).catch(() => {});
    }

    res.json({
      status: 'ok',
      service: 'OfertaPro Cloud API (Multi-Usuário + Neon Sync)',
      cloudPersistence: getCloudPersistenceStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  /** Página de Política de Privacidade pronta para informar na Google Play Console */
  app.get('/privacy', (_req, res) => {
    const htmlPath = path.join(__dirname, '..', '..', 'playstore', 'privacy-policy.html');
    if (fs.existsSync(htmlPath)) {
      res.sendFile(htmlPath);
      return;
    }
    res
      .type('html')
      .send('<h1>Política de Privacidade - OfertaPro</h1><p>Contato: suporte@ofertapro.app</p>');
  });

  /** Serve artes 9:16 geradas em URL pública HTTPS p/ Evolution API v2.3.8 (NUNCA Base64) */
  app.get('/public/story-art/:file', (req, res) => {
    const token = String(req.params.file || '').replace(/\.jpg$/i, '');
    const buffer = getPublicStoryArt(token);
    if (!buffer) {
      res.status(404).send('Art not found or expired');
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(buffer);
  });

  app.use('/api/auth', authRouter);
  app.use('/api/offers', offersRouter);
  app.use('/api/automation', automationRouter);
  app.use('/api/billing', billingRouter);

  app.listen(PORT, () => {
    console.log(`🚀 OfertaPro Backend rodando em http://localhost:${PORT}`);
    startCloudScheduler();
  });

  // Backup de segurança periódico + antes de encerrar o processo no Render
  setInterval(() => {
    backupToCloudNow().catch(() => {});
  }, 5 * 60 * 1000);

  const gracefulFlush = async () => {
    await backupToCloudNow().catch(() => {});
    process.exit(0);
  };
  process.on('SIGTERM', gracefulFlush);
  process.on('SIGINT', gracefulFlush);
}

bootstrap().catch((err) => {
  console.error('Erro fatal ao iniciar OfertaPro Backend:', err);
  process.exit(1);
});
