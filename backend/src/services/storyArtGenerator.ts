import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const STORE_LABELS: Record<StoreId, { label: string; bg: string; fg: string }> = {
  shopee: { label: 'SHOPEE OFICIAL', bg: '#FFEDD5', fg: '#EA580C' },
  lomadee: { label: 'LOMADEE OFICIAL', bg: '#EDE9FE', fg: '#6D28D9' },
  mercadolivre: { label: 'MERCADO LIVRE', bg: '#FEF9C3', fg: '#A16207' },
  amazon: { label: 'AMAZON', bg: '#E2E8F0', fg: '#1E293B' },
  aliexpress: { label: 'ALIEXPRESS', bg: '#FEE2E2', fg: '#DC2626' },
};

const HEADLINES = [
  'OFERTA IMPERDÍVEL!',
  'PREÇO DESPENCOU!',
  'ACHADINHO DO DIA!',
  'SUPER PROMOÇÃO!',
  'CORRE QUE ACABA!',
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxCharsPerLine = 32, maxLines = 2): string[] {
  const clean = title.replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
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
      // Última linha: adiciona reticências se sobrarem palavras
      const base = current || w.slice(0, maxCharsPerLine - 3);
      lines.push(`${base.slice(0, maxCharsPerLine - 3)}...`);
      return lines;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function pickHeadline(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return HEADLINES[hash % HEADLINES.length];
}

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

/** Gera pontos de uma estrela promocional explosiva (starburst) de 16 pontas */
function buildStarburstPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 16
): string {
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    const x = (cx + r * Math.cos(angle)).toFixed(1);
    const y = (cy + r * Math.sin(angle)).toFixed(1);
    coords.push(`${x},${y}`);
  }
  return coords.join(' ');
}

/** Gera raios de luz radiando do centro (efeito promocional super chamativo) */
function buildSunburstRays(cx: number, cy: number, radius: number, count = 18): string {
  const rays: string[] = [];
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i += 1) {
    const a1 = i * step;
    const a2 = a1 + step * 0.42;
    const x1 = (cx + radius * Math.cos(a1)).toFixed(1);
    const y1 = (cy + radius * Math.sin(a1)).toFixed(1);
    const x2 = (cx + radius * Math.cos(a2)).toFixed(1);
    const y2 = (cy + radius * Math.sin(a2)).toFixed(1);
    rays.push(
      `<polygon points="${cx},${cy} ${x1},${y1} ${x2},${y2}" fill="#C084FC" fill-opacity="0.13" />`
    );
  }
  return rays.join('');
}

/**
 * Arte Story 1080x1920 SUPER CHAMATIVA nas cores da marca
 * (Roxo Vibrante, Violeta/Magenta, Amarelo Ouro, Branco e Verde Neon),
 * com raios de luz, selo explosivo % OFF, estrelas de avaliacao,
 * faixas inclinadas dinamicas, checklist e bloco de preco gigante.
 */
export async function generateOfferStoryArtBuffer(
  offer: Offer,
  rawImageBuffer?: Buffer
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

  const storeMeta = STORE_LABELS[offer.store] || STORE_LABELS.shopee;
  const headline = pickHeadline(offer.id || offer.title);
  const titleLines = wrapTitle(offer.title, 32, 2);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;

  const highlights: string[] = [];
  if (offer.rating && offer.rating >= 4) {
    highlights.push(`Avaliação ${offer.rating.toFixed(1)} estrelas — Nota máxima`);
  } else {
    highlights.push(`Produto verificado • ${storeMeta.label}`);
  }

  if (offer.sales && offer.sales >= 50) {
    highlights.push(`+${offer.sales.toLocaleString('pt-BR')} unidades vendidas`);
  } else if (offer.discountPercent >= 5) {
    highlights.push(`Super desconto de ${offer.discountPercent}% OFF hoje`);
  } else {
    highlights.push('Destaque especial selecionado hoje');
  }

  if (offer.coupon) {
    highlights.push(`Cupom ativo: ${offer.coupon.toUpperCase()}`);
  } else if (savings >= 5) {
    highlights.push(`Economia real de ${formatBRL(savings)}`);
  } else {
    highlights.push('Link oficial com entrega rapida');
  }

  const sunburstRays = buildSunburstRays(540, 620, 1450, 18);

  const bgSvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="vividBg" cx="50%" cy="35%" r="72%">
        <stop offset="0%" stop-color="#A855F7" />
        <stop offset="45%" stop-color="#6D28D9" />
        <stop offset="100%" stop-color="#2E1065" />
      </radialGradient>
      <linearGradient id="magentaSplash" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#9333EA" />
        <stop offset="50%" stop-color="#C026D3" />
        <stop offset="100%" stop-color="#7C3AED" />
      </linearGradient>
      <linearGradient id="goldRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FDE047" />
        <stop offset="50%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#F59E0B" />
      </linearGradient>
    </defs>

    <!-- Fundo roxo vibrante com explosao de raios de luz -->
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#vividBg)" />
    ${sunburstRays}

    <!-- Brilhos decorativos (estrelinhas brancas/amarelas) -->
    <circle cx="95" cy="180" r="14" fill="#FDE047" fill-opacity="0.85" />
    <circle cx="985" cy="150" r="18" fill="#FFFFFF" fill-opacity="0.7" />
    <circle cx="80" cy="1340" r="16" fill="#FDE047" fill-opacity="0.8" />
    <circle cx="1005" cy="1460" r="14" fill="#FFFFFF" fill-opacity="0.75" />

    <!-- Faixa topo inclinada chamativa (Amarelo Ouro + Roxo Escuro) -->
    <g transform="rotate(-2 540 105)">
      <rect x="64" y="50" width="952" height="106" rx="53" fill="url(#goldRibbon)" stroke="#FFFFFF" stroke-width="6" />
      <text x="540" y="121" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="52" font-weight="900" fill="#2E1065">${escapeXml(headline)}</text>
    </g>

    <!-- Subtitulo OfertaPro + Loja -->
    <rect x="260" y="176" width="560" height="48" rx="24" fill="#1E1B4B" fill-opacity="0.78" stroke="#E9D5FF" stroke-width="2" />
    <text x="540" y="209" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="900" fill="#FFFFFF">OFERTAPRO  •  ${escapeXml(storeMeta.label)}</text>

    <!-- Palco branco brilhante com borda dupla dourada para a foto do produto -->
    <rect x="64" y="246" width="952" height="684" rx="46" fill="#FFFFFF" stroke="#FACC15" stroke-width="8" />

    <!-- Faixa inclinada do nome do produto (Magenta/Roxo eletrico) -->
    <g transform="rotate(1.2 540 1018)">
      <rect x="54" y="950" width="972" height="136" rx="34" fill="url(#magentaSplash)" stroke="#FFFFFF" stroke-width="5" />
      ${
        titleLines.length === 1
          ? `<text x="540" y="1034" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="42" font-weight="900" fill="#FFFFFF">${escapeXml(titleLines[0])}</text>`
          : `
        <text x="540" y="1008" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" fill="#FFFFFF">${escapeXml(titleLines[0])}</text>
        <text x="540" y="1060" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" fill="#FDE047">${escapeXml(titleLines[1])}</text>
      `
      }
    </g>

    <!-- 3 Pills de destaque com check verde neon -->
    ${highlights
      .map((item, idx) => {
        const y = 1114 + idx * 74;
        return `
      <rect x="86" y="${y}" width="908" height="60" rx="30" fill="#FFFFFF" stroke="#D8B4FE" stroke-width="3" />
      <circle cx="122" cy="${y + 30}" r="22" fill="#16A34A" />
      <path d="M112 ${y + 30} L119 ${y + 37} L133 ${y + 22}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
      <text x="160" y="${y + 40}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="29" font-weight="900" fill="#1E1B4B">${escapeXml(item)}</text>
    `;
      })
      .join('')}

    <!-- Bloco de Preco GIGANTE inclinado (super chamativo!) -->
    <g transform="rotate(-1.5 540 1495)">
      <rect x="68" y="1352" width="944" height="286" rx="46" fill="url(#magentaSplash)" stroke="#FDE047" stroke-width="8" />
      ${
        hasOldPrice
          ? `<text x="540" y="1408" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="800" fill="#F3E8FF" text-decoration="line-through">DE ${escapeXml(oldPriceText)}</text>`
          : ''
      }
      <text x="540" y="${hasOldPrice ? 1462 : 1438}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" font-style="italic" fill="#FDE047">POR APENAS:</text>
      <text x="540" y="${hasOldPrice ? 1584 : 1568}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="116" font-weight="900" fill="#FFFFFF" stroke="#2E1065" stroke-width="6">${escapeXml(priceText)}</text>
    </g>

    ${
      savings >= 5
        ? `
      <rect x="255" y="1618" width="570" height="58" rx="29" fill="#16A34A" stroke="#FFFFFF" stroke-width="4" />
      <text x="540" y="1657" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="29" font-weight="900" fill="#FFFFFF">ECONOMIZE ${escapeXml(formatBRL(savings))} AGORA!</text>
    `
        : ''
    }

    <!-- Faixa CTA Amarelo Ouro gigante "GARANTA JÁ O SEU!" -->
    <rect x="92" y="1700" width="896" height="106" rx="53" fill="url(#goldRibbon)" stroke="#FFFFFF" stroke-width="6" />
    <text x="540" y="1768" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="46" font-weight="900" fill="#2E1065">GARANTA JÁ O SEU!</text>

    <!-- Rodape -->
    <text x="540" y="1862" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="800" fill="#F3E8FF">TOQUE NO LINK NA LEGENDA OU NO STORY</text>
  </svg>`;

  const overlays: OverlayOptions[] = [];

  if (productBuffer) {
    try {
      const resizedProduct = await sharp(productBuffer)
        .resize(840, 620, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();

      overlays.push({
        input: resizedProduct,
        top: 278,
        left: 120,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // Selo EXPLOSIVO (Starburst 16 pontas) "-XX% OFF" verde neon + borda amarela!
  if (offer.discountPercent > 0) {
    const starPoints = buildStarburstPoints(135, 135, 128, 98, 16);
    const starburstSvg = `
    <svg width="270" height="270" xmlns="http://www.w3.org/2000/svg">
      <g transform="rotate(-10 135 135)">
        <polygon points="${starPoints}" fill="#16A34A" stroke="#FDE047" stroke-width="7" />
        <text x="135" y="132" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="56" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}%</text>
        <text x="135" y="174" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" fill="#FDE047">OFF!</text>
      </g>
    </svg>`;
    overlays.push({
      input: Buffer.from(starburstSvg),
      top: 215,
      left: 38,
    });
  }

  // Selo de avaliacao 5 estrelas no canto inferior direito da foto
  if (offer.rating && offer.rating >= 4) {
    const ratingSvg = `
    <svg width="260" height="72" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="252" height="64" rx="32" fill="#2E1065" stroke="#FDE047" stroke-width="5" />
      <polygon points="44,18 49,30 62,30 52,38 56,50 44,42 32,50 36,38 26,30 39,30" fill="#FDE047" />
      <text x="150" y="47" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="32" font-weight="900" fill="#FFFFFF">${offer.rating.toFixed(1)} NOTA</text>
    </svg>`;
    overlays.push({
      input: Buffer.from(ratingSvg),
      top: 842,
      left: 744,
    });
  }

  const finalJpeg = await sharp(Buffer.from(bgSvg))
    .composite(overlays)
    .jpeg({ quality: 92 })
    .toBuffer();

  return finalJpeg;
}
