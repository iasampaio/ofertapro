import { Router } from 'express';
import { dbStore } from '../db';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware';
import {
  exchangeMercadoLivreCode,
  getMercadoLivreRedirectUri,
} from '../providers/otherStores';
import { hashPassword, signToken, verifyPassword } from '../services/auth';

export const authRouter = Router();

/** POST /api/auth/register */
authRouter.post('/register', (req, res) => {
  const { name, email, password } = req.body as {
    name?: string;
    email?: string;
    password?: string;
  };

  if (!name || name.trim().length < 2) {
    res.status(400).json({ error: 'Informe seu nome completo.' });
    return;
  }
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  if (!password || password.length < 6) {
    res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
    return;
  }

  const existing = dbStore.getUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'Este e-mail já está cadastrado. Faça login.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const user = dbStore.createUser(name, email, passwordHash);
  const token = signToken({ id: user.id, email: user.email, name: user.name });

  res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.plan,
    },
  });
});

/** POST /api/auth/login */
authRouter.post('/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    res.status(400).json({ error: 'Informe e-mail e senha.' });
    return;
  }

  const user = dbStore.getUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    return;
  }

  const token = signToken({ id: user.id, email: user.email, name: user.name });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.plan,
    },
  });
});

/** GET /api/auth/me */
authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = dbStore.getUserById(req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.plan,
    },
  });
});

/**
 * GET /api/auth/mercadolivre/connect
 * Redireciona para a tela oficial de autorização OAuth 2.0 do Mercado Livre Brasil.
 */
authRouter.get('/mercadolivre/connect', (_req, res) => {
  const clientId = (process.env.MERCADOLIVRE_CLIENT_ID || '').trim();
  if (!clientId) {
    res
      .status(500)
      .type('html')
      .send(
        '<h2>MERCADOLIVRE_CLIENT_ID não configurado</h2><p>Adicione MERCADOLIVRE_CLIENT_ID e MERCADOLIVRE_CLIENT_SECRET nas variáveis de ambiente do Render.</p>'
      );
    return;
  }
  const redirectUri = getMercadoLivreRedirectUri();
  const authUrl = `https://auth.mercadolivre.com.br/authorization?response_type=code&client_id=${encodeURIComponent(
    clientId
  )}&redirect_uri=${encodeURIComponent(redirectUri)}`;
  res.redirect(authUrl);
});

/**
 * GET /api/auth/mercadolivre/callback
 * Redirect URI oficial cadastrada no Mercado Livre Developers:
 * https://ofertapro-api-iwca.onrender.com/api/auth/mercadolivre/callback
 */
authRouter.get('/mercadolivre/callback', async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const error = typeof req.query.error === 'string' ? req.query.error : '';

  if (error) {
    res
      .status(400)
      .type('html')
      .send(
        `<!DOCTYPE html><html lang="pt-BR"><body style="font-family:sans-serif;background:#0D0A14;color:#F5F3FF;padding:40px;text-align:center;">
          <h2>Autorização cancelada</h2>
          <p>O Mercado Livre retornou: <strong>${error}</strong></p>
        </body></html>`
      );
    return;
  }

  if (!code) {
    res
      .status(400)
      .type('html')
      .send(
        `<!DOCTYPE html><html lang="pt-BR"><body style="font-family:sans-serif;background:#0D0A14;color:#F5F3FF;padding:40px;text-align:center;">
          <h2>Callback OAuth do Mercado Livre ativo ✅</h2>
          <p>Nenhum parâmetro <code>code</code> recebido. Use esta URL como <strong>Redirect URI</strong> no painel do Mercado Livre Developers.</p>
        </body></html>`
      );
    return;
  }

  try {
    const tokens = await exchangeMercadoLivreCode(code);
    res
      .status(200)
      .type('html')
      .send(
        `<!DOCTYPE html><html lang="pt-BR"><body style="font-family:sans-serif;background:#0D0A14;color:#F5F3FF;padding:40px;text-align:center;">
          <div style="max-width:520px;margin:0 auto;background:#161122;border:1px solid #2E2445;border-radius:16px;padding:28px;">
            <h2 style="color:#34D399;margin-top:0;">Mercado Livre conectado ao OfertaPro! ✅</h2>
            <p style="color:#B8AED0;">Autorização concluída com sucesso${
              tokens.userId ? ` (Conta ID: ${tokens.userId})` : ''
            }. As ofertas ao vivo do Mercado Livre já estão liberadas.</p>
            ${
              tokens.refreshToken
                ? `<p style="font-size:12px;color:#82759E;margin-top:16px;">Dica (opcional): salve <code>MERCADOLIVRE_REFRESH_TOKEN</code> no Render para manter a conexão após reinícios:<br/><code style="display:inline-block;margin-top:8px;padding:8px 10px;background:#0D0A14;border-radius:8px;color:#C4B5FD;word-break:break-all;">${tokens.refreshToken}</code></p>`
                : ''
            }
          </div>
        </body></html>`
      );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    res
      .status(500)
      .type('html')
      .send(
        `<!DOCTYPE html><html lang="pt-BR"><body style="font-family:sans-serif;background:#0D0A14;color:#F5F3FF;padding:40px;text-align:center;">
          <h2 style="color:#FCA5A5;">Erro ao conectar Mercado Livre</h2>
          <p>${msg}</p>
        </body></html>`
      );
  }
});
