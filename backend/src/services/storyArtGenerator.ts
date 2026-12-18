import fs from 'fs';
import path from 'path';
import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const TEMPLATE_BG_PATH = path.join(__dirname, '..', '..', 'assets', 'flyer-center-bg.jpg');

const STORE_NAMES: Record<StoreId, { upper: string; title: string }> = {
  shopee: { upper: 'SHOPEE', title: 'Shopee' },
  lomadee: { upper: 'LOMADEE', title: 'Lomadee' },
  mercadolivre: { upper: 'MERCADO LIVRE', title: 'Mercado Livre' },
  amazon: { upper: 'AMAZON', title: 'Amazon' },
  aliexpress: { upper: 'ALIEXPRESS', title: 'AliExpress' },
};

const SUBTITLES = [
  'ACHADINHO IMPERDÍVEL',
  'OFERTA SELECIONADA',
  'PREÇO EM QUEDA HOJE',
  'DESTAQUE DO DIA',
  'OPORTUNIDADE VERIFICADA',
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Quebra o título em no máximo `maxLines` linhas SEMPRE por palavra inteira
 * (nunca corta no meio da palavra nem deixa espaço antes de "...").
 */
function wrapTitleWholeWords(
  title: string,
  maxCharsPerLine = 38,
  maxLines = 2
): string[] {
  const words = title.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const candidate = current ? `${current} ${w}` : w;

    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else if (lines.length < maxLines - 1) {
      if (current) lines.push(current);
      current = w;
    } else {
      // Última linha: mantém apenas palavras inteiras antes de "..."
      const trimmed = current ? current.trimEnd() : w.slice(0, maxCharsPerLine - 3);
      lines.push(`${trimmed}...`);
      return lines;
    }
  }

  if (current) {
    lines.push(current.trimEnd());
  }
  return lines.slice(0, maxLines);
}

function pickSubtitle(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return SUBTITLES[hash % SUBTITLES.length];
}

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

export interface StoryArtOptions {
  brandName?: string;
  mode?: 'group' | 'story';
  customSubtitle?: string;
}

/**
 * Novo Layout Editorial Floral 9:16 (1080x1920) para Instagram Stories,
 * Status do WhatsApp e Grupos — zonas de segurança 8%+ topo / 10%+ base,
 * apenas ícones vetoriais SVG, zero duplicação de dados e corte por palavra inteira.
 */
export async function generateOfferStoryArtBuffer(
  offer: Offer,
  rawImageBuffer?: Buffer,
  options: StoryArtOptions = {}
): Promise<Buffer> {
  const WIDTH = 1080;
  const HEIGHT = 1920;

  let productBuffer = rawImageBuffer;
  if (!productBuffer && offer.imageUrl) {
    const res = await fetch(offer.imageUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36',
      },
    });
    if (res.ok) {
      productBuffer = Buffer.from(await res.arrayBuffer());
    }
  }

  const store = STORE_NAMES[offer.store] || STORE_NAMES.shopee;
  const brand = options.brandName?.trim() || 'OfertaPro';
  const subtitle = (options.customSubtitle || pickSubtitle(offer.id || offer.title)).toUpperCase();
  const titleLines = wrapTitleWholeWords(offer.title, 36, 2);

  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;

  // Coluna esquerda: exatamente 3 destaques SEM repetir "Economize R$..."
  const highlights: string[] = [
    `Loja oficial ${store.title}`,
    offer.discountPercent > 0
      ? `Desconto de ${offer.discountPercent}% OFF`
      : 'Oferta em destaque',
    offer.rating && offer.rating >= 4
      ? `Avaliação ${offer.rating.toFixed(1)} ★`
      : 'Oferta por tempo limitado',
  ];

  const subCtaText =
    options.mode === 'story'
      ? 'TOQUE NO LINK DO STORY PARA COMPRAR'
      : 'TOQUE NO LINK DA MENSAGEM PARA COMPRAR';

  const footerText = `${brand}  •  Achadinhos & Cupons  •  Preço sujeito à alteração`;

  // 1. Camada base floral com centro suavizado em gradiente branco-lavanda (#F7F3FC -> #EEE7F8)
  const centerVeilSvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="editorialBg" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#F7F3FC" stop-opacity="0.88" />
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.96" />
        <stop offset="100%" stop-color="#EEE7F8" stop-opacity="0.86" />
      </linearGradient>
      <radialGradient id="centerGlow" cx="50%" cy="46%" r="55%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.98" />
        <stop offset="72%" stop-color="#F7F3FC" stop-opacity="0.72" />
        <stop offset="100%" stop-color="#EEE7F8" stop-opacity="0.18" />
      </radialGradient>
      <linearGradient id="goldCta" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FDE047" />
        <stop offset="55%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#F59E0B" />
      </linearGradient>
      <filter id="cardShadow" x="-8%" y="-8%" width="116%" height="116%">
        <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#4C1D95" flood-opacity="0.12" />
      </filter>
      <filter id="pillShadow" x="-8%" y="-12%" width="116%" height="128%">
        <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#4C1D95" flood-opacity="0.10" />
      </filter>
      <filter id="ctaShadow" x="-8%" y="-12%" width="116%" height="132%">
        <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#D97706" flood-opacity="0.28" />
      </filter>
    </defs>

    <!-- Véu branco-lavanda suave (mantém as flores nos 4 cantos e limpa totalmente o centro/topo) -->
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#editorialBg)" />
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#centerGlow)" />

    <!-- ========================================================== -->
    <!-- 1. CABEÇALHO EDITORIAL (ZONA SEGURA TOPO >= 8% = y >= 155) -->
    <!-- ========================================================== -->

    <!-- Coroa dourada vetorial centralizada acima da marca -->
    <g transform="translate(508, 152)">
      <path d="M 6 38 L 2 12 L 18 24 L 32 6 L 46 24 L 62 12 L 58 38 Z"
            fill="#F59E0B" stroke="#D97706" stroke-width="2.5" stroke-linejoin="round" />
      <rect x="6" y="42" width="52" height="6" rx="3" fill="#D97706" />
    </g>

    <!-- Marca em fonte serifada/elegante roxo profundo (#4C1D95), sem contorno preto -->
    <text x="540" y="274" text-anchor="middle"
          font-family="Georgia, 'Times New Roman', DejaVu Serif, serif"
          font-size="80" font-weight="700" fill="#4C1D95" letter-spacing="1">${escapeXml(brand)}</text>

    <!-- Pequeno coração traçado roxo escuro no canto superior direito próximo ao cabeçalho -->
    <g transform="translate(888, 220) rotate(12)">
      <path d="M 0 10 C -14 -8, -28 8, 0 28 C 28 8, 14 -8, 0 10 Z"
            fill="none" stroke="#4C1D95" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
    </g>

    <!-- Subtítulo espaçado em caixa alta com 2 brilhos dourados laterais -->
    <g transform="translate(260, 303)">
      <path d="M 10 0 L 12.5 7.5 L 20 10 L 12.5 12.5 L 10 20 L 7.5 12.5 L 0 10 L 7.5 7.5 Z" fill="#D97706" />
    </g>
    <text x="540" y="320" text-anchor="middle"
          font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
          font-size="22" font-weight="800" fill="#6D28D9" letter-spacing="5">${escapeXml(subtitle)}</text>
    <g transform="translate(800, 303)">
      <path d="M 10 0 L 12.5 7.5 L 20 10 L 12.5 12.5 L 10 20 L 7.5 12.5 L 0 10 L 7.5 7.5 Z" fill="#D97706" />
    </g>

    <!-- ========================================================== -->
    <!-- 2. CARD PRINCIPAL DO PRODUTO (BLOCO CENTRAL)               -->
    <!-- ========================================================== -->
    <g filter="url(#cardShadow)">
      <rect x="64" y="358" width="952" height="786" rx="28" fill="#FFFFFF" stroke="#C4B5FD" stroke-width="2.5" />
    </g>

    <!-- Faixa de título lavanda claro dentro da base do card -->
    <rect x="92" y="1008" width="896" height="112" rx="20" fill="#F3EEFB" stroke="#C4B5FD" stroke-width="2" />
    ${
      titleLines.length === 1
        ? `<text x="540" y="1075" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="33" font-weight="700" fill="#1E1B4B">${escapeXml(titleLines[0])}</text>`
        : `
      <text x="540" y="1054" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="31" font-weight="700" fill="#1E1B4B">${escapeXml(titleLines[0])}</text>
      <text x="540" y="1096" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="31" font-weight="700" fill="#1E1B4B">${escapeXml(titleLines[1])}</text>
    `
    }

    <!-- ========================================================== -->
    <!-- 3. BLOCO DE DESTAQUES (46%) E PREÇO (54%) — 2 COLUNAS      -->
    <!-- ========================================================== -->

    <!-- Linha vertical divisória fina (#D8CCF0) -->
    <line x1="518" y1="1184" x2="518" y2="1450" stroke="#D8CCF0" stroke-width="2.5" />

    <!-- Coluna esquerda (46%): 3 pílulas brancas com check circular roxo -->
    ${highlights
      .map((item, idx) => {
        const y = 1192 + idx * 86;
        return `
      <g filter="url(#pillShadow)">
        <rect x="64" y="${y}" width="430" height="68" rx="34" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="1.5" />
        <circle cx="100" cy="${y + 34}" r="22" fill="#6D28D9" />
        <path d="M 90 ${y + 34} L 97 ${y + 41} L 111 ${y + 27}"
              fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
        <text x="136" y="${y + 43}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
              font-size="24" font-weight="700" fill="#1E1B4B">${escapeXml(item)}</text>
      </g>
    `;
      })
      .join('')}

    <!-- Coluna direita (54%), centralizada em x=778 -->
    ${
      hasOldPrice
        ? `<text x="778" y="1226" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="600" fill="#64748B">De <tspan text-decoration="line-through">${escapeXml(oldPriceText)}</tspan></text>`
        : ''
    }
    <text x="778" y="${hasOldPrice ? 1270 : 1252}" text-anchor="middle"
          font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
          font-size="24" font-weight="800" fill="#1E1B4B" letter-spacing="2">POR APENAS:</text>

    <text x="778" y="${hasOldPrice ? 1366 : 1354}" text-anchor="middle"
          font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
          font-size="${priceText.length > 9 ? 74 : 90}" font-weight="900" fill="#4C1D95">${escapeXml(priceText)}</text>

    ${
      savings >= 1
        ? `
      <rect x="598" y="1392" width="360" height="58" rx="29" fill="#D1FAE5" />
      <text x="778" y="1430" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
            font-size="26" font-weight="800" fill="#065F46">ECONOMIZE ${escapeXml(formatBRL(savings))}</text>
    `
        : ''
    }

    <!-- ========================================================== -->
    <!-- 4. CTA DOURADO + SUB-FAIXA + RODAPÉ (ZONA SEGURA BASE >=10%) -->
    <!-- ========================================================== -->

    <!-- Botão principal dourado/âmbar em linha única + ícone SVG coração -->
    <g filter="url(#ctaShadow)">
      <rect x="114" y="1496" width="852" height="96" rx="48" fill="url(#goldCta)" />
      <text x="518" y="1558" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
            font-size="38" font-weight="900" fill="#1E1B4B" letter-spacing="1">GARANTA JÁ O SEU!</text>
      <g transform="translate(762, 1528)">
        <path d="M 16 28 C 16 28 2 18 2 9 C 2 4 6 0 11 0 C 13.8 0 16 1.8 16 4 C 16 1.8 18.2 0 21 0 C 26 0 30 4 30 9 C 30 18 16 28 16 28 Z"
              fill="#1E1B4B" />
      </g>
    </g>

    <!-- Faixa branca pílula com seta vetorial -->
    <g filter="url(#pillShadow)">
      <rect x="114" y="1612" width="852" height="62" rx="31" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="1.5" />
      <g transform="translate(154, 1631)">
        <path d="M 4 12 L 20 12 M 13 5 L 20 12 L 13 19" fill="none" stroke="#6D28D9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
      </g>
      <text x="552" y="1652" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
            font-size="23" font-weight="800" fill="#4C1D95" letter-spacing="0.6">${escapeXml(subCtaText)}</text>
    </g>

    <!-- Rodapé discreto em linha única (acima dos 10% inferiores = y=1726) -->
    <text x="540" y="1726" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
          font-size="22" font-weight="600" fill="#665B80">${escapeXml(footerText)}</text>
  </svg>`;

  const overlays: OverlayOptions[] = [
    {
      input: Buffer.from(centerVeilSvg),
      top: 0,
      left: 0,
    },
  ];

  // Foto do produto centralizada dentro do card branco com respiro uniforme e fit: 'contain'
  if (productBuffer) {
    try {
      const resizedProduct = await sharp(productBuffer)
        .resize(840, 560, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();

      overlays.push({
        input: resizedProduct,
        top: 428,
        left: 120,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // Badges posicionadas DENTRO da área superior do card (inset de 20px = top: 378)
  const badgesOverlaySvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    ${
      offer.discountPercent > 0
        ? `
      <rect x="84" y="378" width="212" height="58" rx="29" fill="#EA580C" />
      <text x="190" y="417" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
            font-size="29" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}% OFF</text>
    `
        : ''
    }

    <!-- Pílula roxa da loja com ícone vetorial de sacola à direita (inset 20px) -->
    <rect x="748" y="378" width="248" height="58" rx="29" fill="#6D28D9" />
    <g transform="translate(772, 392)">
      <path d="M 4 9 L 22 9 L 24 27 L 2 27 Z" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M 8 9 C 8 4 18 4 18 9" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" />
    </g>
    <text x="886" y="416" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"
          font-size="24" font-weight="900" fill="#FFFFFF">${escapeXml(store.upper)}</text>
  </svg>`;

  overlays.push({
    input: Buffer.from(badgesOverlaySvg),
    top: 0,
    left: 0,
  });

  // Usa o fundo floral aquarela por trás do véu suave (mantendo flores nos cantos)
  const baseImage = fs.existsSync(TEMPLATE_BG_PATH)
    ? sharp(TEMPLATE_BG_PATH).resize(WIDTH, HEIGHT, { fit: 'fill' })
    : sharp({
        create: {
          width: WIDTH,
          height: HEIGHT,
          channels: 4,
          background: { r: 247, g: 243, b: 252, alpha: 1 },
        },
      });

  const finalJpeg = await baseImage
    .composite(overlays)
    .jpeg({ quality: 93 })
    .toBuffer();

  return finalJpeg;
}
