import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const STORE_LABELS: Record<StoreId, { label: string; bg: string; fg: string }> = {
  shopee: { label: 'SHOPEE OFICIAL', bg: '#EA580C', fg: '#FFFFFF' },
  lomadee: { label: 'LOMADEE OFICIAL', bg: '#7C3AED', fg: '#FFFFFF' },
  mercadolivre: { label: 'MERCADO LIVRE', bg: '#EAB308', fg: '#1E1B4B' },
  amazon: { label: 'AMAZON', bg: '#0F172A', fg: '#FACC15' },
  aliexpress: { label: 'ALIEXPRESS', bg: '#DC2626', fg: '#FFFFFF' },
};

const HEADLINES = [
  'SUPER OFERTA DO DIA!',
  'PREÇO DESPENCOU!',
  'LIQUIDAÇÃO RELÂMPAGO!',
  'ACHADINHO IMPERDÍVEL!',
  'QUEIMA DE ESTOQUE!',
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxCharsPerLine = 19, maxLines = 3): string[] {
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

/** Estrela promocional estilo encarte de supermercado (18 pontas) */
function buildStarburstPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 18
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

/** Raios explosivos coloridos radiando do centro (efeito encarte super chamativo) */
function buildSunburstRays(cx: number, cy: number, radius: number, count = 20): string {
  const rays: string[] = [];
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i += 1) {
    const a1 = i * step;
    const a2 = a1 + step * 0.45;
    const x1 = (cx + radius * Math.cos(a1)).toFixed(1);
    const y1 = (cy + radius * Math.sin(a1)).toFixed(1);
    const x2 = (cx + radius * Math.cos(a2)).toFixed(1);
    const y2 = (cy + radius * Math.sin(a2)).toFixed(1);
    const color = i % 2 === 0 ? '#FDE047' : '#F0ABFC';
    rays.push(
      `<polygon points="${cx},${cy} ${x1},${y1} ${x2},${y2}" fill="${color}" fill-opacity="0.16" />`
    );
  }
  return rays.join('');
}

/**
 * Gera uma Arte Promocional 1080x1350 ESTILO ENCARTE SUPER CHAMATIVO:
 * - Foto QUADRADA (560x560) preenchida 100% (fit: 'cover', ZERO bordas brancas sobrando!)
 * - Fundo explosivo roxo vibrante + magenta + raios dourados + confetes coloridos
 * - Selo estrelado explosivo "-XX% OFF!" vermelho/amarelo/verde
 * - Selo de avaliação 5 estrelas + selo da loja
 * - Bloco de preço GIGANTE estilo encarte de supermercado ("POR APENAS R$ XX,XX")
 * - Faixa dourada inferior "GARANTA JÁ O SEU!"
 */
export async function generateOfferStoryArtBuffer(
  offer: Offer,
  rawImageBuffer?: Buffer
): Promise<Buffer> {
  const WIDTH = 1080;
  const HEIGHT = 1350;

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
  const titleLines = wrapTitle(offer.title, 19, 3);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;

  // 3 benefícios coloridos (cada um com bolinha de cor viva diferente!)
  const highlights: Array<{ text: string; color: string }> = [
    offer.rating && offer.rating >= 4
      ? { text: `Nota ${offer.rating.toFixed(1)} estrelas`, color: '#F59E0B' }
      : { text: `Loja ${storeMeta.label}`, color: '#F59E0B' },
    offer.sales && offer.sales >= 50
      ? { text: `+${offer.sales.toLocaleString('pt-BR')} vendidos`, color: '#EC4899' }
      : offer.discountPercent >= 5
      ? { text: `${offer.discountPercent}% de desconto`, color: '#EC4899' }
      : { text: 'Destaque do dia', color: '#EC4899' },
    offer.coupon
      ? { text: `Cupom: ${offer.coupon.toUpperCase()}`, color: '#16A34A' }
      : savings >= 5
      ? { text: `Economize ${formatBRL(savings)}`, color: '#16A34A' }
      : { text: 'Entrega rápida BR', color: '#16A34A' },
  ];

  const sunburst = buildSunburstRays(330, 520, 1450, 20);

  const bgSvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="encarteBg" cx="38%" cy="38%" r="78%">
        <stop offset="0%" stop-color="#D946EF" />
        <stop offset="45%" stop-color="#7C3AED" />
        <stop offset="100%" stop-color="#3B0764" />
      </radialGradient>
      <linearGradient id="goldBar" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FEF08A" />
        <stop offset="50%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#F97316" />
      </linearGradient>
      <linearGradient id="hotPrice" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FACC15" />
        <stop offset="55%" stop-color="#F59E0B" />
        <stop offset="100%" stop-color="#EA580C" />
      </linearGradient>
      <linearGradient id="purpleCard" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#6D28D9" />
        <stop offset="100%" stop-color="#C026D3" />
      </linearGradient>
      <filter id="dropShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#1E0538" flood-opacity="0.45" />
      </filter>
    </defs>

    <!-- Fundo colorido explosivo com raios de luz -->
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#encarteBg)" />
    ${sunburst}

    <!-- Confetes e brilhos coloridos estilo encarte -->
    <circle cx="70" cy="180" r="16" fill="#FDE047" />
    <circle cx="1015" cy="170" r="18" fill="#4ADE80" />
    <circle cx="990" cy="840" r="15" fill="#FDE047" />
    <circle cx="60" cy="860" r="14" fill="#F472B6" />
    <rect x="960" y="240" width="24" height="10" rx="5" fill="#FACC15" transform="rotate(35 972 245)" />
    <rect x="85" y="920" width="26" height="10" rx="5" fill="#4ADE80" transform="rotate(-25 98 925)" />

    <!-- FAIXA TOPO GIGANTE ESTILO ENCARTE -->
    <g transform="rotate(-1.8 540 94)" filter="url(#dropShadow)">
      <rect x="44" y="34" width="992" height="114" rx="57" fill="url(#goldBar)" stroke="#FFFFFF" stroke-width="7" />
      <text x="540" y="112" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="58" font-weight="900" fill="#2E1065" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">${escapeXml(headline)}</text>
    </g>

    <!-- Selo OfertaPro + Loja logo abaixo do topo -->
    <rect x="255" y="168" width="570" height="48" rx="24" fill="#1E0538" fill-opacity="0.82" stroke="#FDE047" stroke-width="3" />
    <text x="540" y="201" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="900" fill="#FFFFFF">OFERTAPRO  •  ${escapeXml(storeMeta.label)}</text>

    <!-- MOLDURA QUADRADA (560x560) DA FOTO DO PRODUTO — SEM ESPAÇO BRANCO SOBRANDO! -->
    <g filter="url(#dropShadow)">
      <rect x="42" y="242" width="564" height="564" rx="40" fill="#FFFFFF" stroke="#FDE047" stroke-width="10" />
    </g>

    <!-- COLUNA DIREITA: Título colorido vibrante em até 3 linhas -->
    <g transform="rotate(-1.2 835 375)" filter="url(#dropShadow)">
      <rect x="626" y="244" width="414" height="252" rx="34" fill="url(#purpleCard)" stroke="#FFFFFF" stroke-width="5" />
      ${titleLines
        .map((line, idx) => {
          const baseY =
            titleLines.length === 1 ? 384 : titleLines.length === 2 ? 350 + idx * 58 : 322 + idx * 54;
          const color = idx === 1 ? '#FDE047' : '#FFFFFF';
          return `<text x="833" y="${baseY}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" fill="${color}" stroke="#2E1065" stroke-width="4" paint-order="stroke">${escapeXml(line)}</text>`;
        })
        .join('')}
      <rect x="700" y="472" width="266" height="9" rx="4.5" fill="#FACC15" />
    </g>

    <!-- COLUNA DIREITA: 3 selos coloridos de benefício (Avaliação, Vendidos, Economia/Cupom) -->
    ${highlights
      .map((item, idx) => {
        const y = 524 + idx * 78;
        return `
      <g filter="url(#dropShadow)">
        <rect x="628" y="${y}" width="412" height="62" rx="31" fill="#FFFFFF" stroke="#FDE047" stroke-width="3" />
        <circle cx="660" cy="${y + 31}" r="24" fill="${item.color}" />
        <path d="M 649 ${y + 31} L 657 ${y + 39} L 672 ${y + 23}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <text x="698" y="${y + 41}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="900" fill="#1E1B4B">${escapeXml(item.text)}</text>
      </g>
    `;
      })
      .join('')}

    <!-- Selo de avaliação 5 estrelas douradas na coluna direita -->
    <g filter="url(#dropShadow)">
      <rect x="628" y="758" width="412" height="52" rx="26" fill="#2E1065" stroke="#FDE047" stroke-width="3.5" />
      <text x="834" y="793" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="900" fill="#FDE047">★★★★★  ${offer.rating && offer.rating >= 4 ? `AVALIAÇÃO ${offer.rating.toFixed(1)}` : 'OFERTA VERIFICADA'}</text>
    </g>

    <!-- BLOCO DE PREÇO GIGANTE ESTILO ENCARTE DE SUPERMERCADO (LARGURA TOTAL!) -->
    <g transform="rotate(-1.2 540 1005)" filter="url(#dropShadow)">
      <rect x="44" y="852" width="992" height="294" rx="46" fill="url(#hotPrice)" stroke="#FFFFFF" stroke-width="8" />

      <!-- Lado esquerdo do preço: DE R$ + Economia -->
      ${
        hasOldPrice
          ? `<text x="275" y="948" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" fill="#3B0764" text-decoration="line-through">DE ${escapeXml(oldPriceText)}</text>`
          : `<text x="275" y="950" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" fill="#3B0764">OFERTA ESPECIAL</text>`
      }

      ${
        savings >= 5
          ? `
        <rect x="76" y="978" width="396" height="72" rx="36" fill="#16A34A" stroke="#FFFFFF" stroke-width="5" />
        <text x="274" y="1025" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="900" fill="#FFFFFF">ECONOMIZE ${escapeXml(formatBRL(savings))}!</text>
      `
          : `
        <rect x="76" y="978" width="396" height="72" rx="36" fill="#6D28D9" stroke="#FFFFFF" stroke-width="5" />
        <text x="274" y="1025" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="900" fill="#FFFFFF">PREÇO PROMOCIONAL!</text>
      `
      }

      <text x="274" y="1098" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="900" fill="#2E1065">ESTOQUE LIMITADO HOJE</text>

      <!-- Lado direito: POR APENAS + PREÇO GIGANTE -->
      <rect x="504" y="882" width="504" height="234" rx="36" fill="#3B0764" stroke="#FDE047" stroke-width="5" />
      <text x="756" y="944" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" font-style="italic" fill="#FDE047">POR APENAS:</text>
      <text x="756" y="1062" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${priceText.length > 9 ? 76 : 94}" font-weight="900" fill="#FFFFFF" stroke="#16A34A" stroke-width="6" paint-order="stroke">${escapeXml(priceText)}</text>
    </g>

    <!-- FAIXA INFERIOR VERDE NEON "GARANTA JÁ O SEU!" -->
    <g filter="url(#dropShadow)">
      <rect x="62" y="1178" width="956" height="96" rx="48" fill="#16A34A" stroke="#FDE047" stroke-width="6" />
      <text x="540" y="1239" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" fill="#FFFFFF">GARANTA JÁ O SEU!  •  LINK NA LEGENDA</text>
    </g>

    <!-- Rodapé -->
    <text x="540" y="1318" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="24" font-weight="800" fill="#F3E8FF">OfertaPro  •  Preço sujeito à alteração pela loja</text>
  </svg>`;

  const overlays: OverlayOptions[] = [];

  if (productBuffer) {
    try {
      // Foto QUADRADA 544x544 com fit: 'cover' e cantos arredondados — ZERO espaço branco sobrando!
      const roundedMask = Buffer.from(
        `<svg width="544" height="544" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="544" height="544" rx="32" fill="#FFFFFF"/></svg>`
      );

      const fullBleedProduct = await sharp(productBuffer)
        .resize(544, 544, {
          fit: 'cover',
          position: 'centre',
        })
        .composite([{ input: roundedMask, blend: 'dest-in' }])
        .png()
        .toBuffer();

      overlays.push({
        input: fullBleedProduct,
        top: 252,
        left: 52,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // Selo EXPLOSIVO (Starburst 18 pontas) "-XX% OFF!" vermelho/amarelo estilo encarte de supermercado!
  if (offer.discountPercent > 0) {
    const starPoints = buildStarburstPoints(126, 126, 120, 92, 18);
    const starburstSvg = `
    <svg width="252" height="252" xmlns="http://www.w3.org/2000/svg">
      <g transform="rotate(-10 126 126)">
        <polygon points="${starPoints}" fill="#DC2626" stroke="#FDE047" stroke-width="7" />
        <text x="126" y="124" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="56" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}%</text>
        <text x="126" y="166" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" fill="#FDE047">OFF!</text>
      </g>
    </svg>`;
    overlays.push({
      input: Buffer.from(starburstSvg),
      top: 196,
      left: 16,
    });
  }

  // Selo da loja colorido no canto superior direito da foto
  const storeBadgeSvg = `
  <svg width="240" height="56" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="232" height="48" rx="24" fill="${storeMeta.bg}" stroke="#FFFFFF" stroke-width="4" />
    <text x="120" y="36" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="21" font-weight="900" fill="${storeMeta.fg}">${escapeXml(storeMeta.label)}</text>
  </svg>`;
  overlays.push({
    input: Buffer.from(storeBadgeSvg),
    top: 260,
    left: 356,
  });

  const finalJpeg = await sharp(Buffer.from(bgSvg))
    .composite(overlays)
    .jpeg({ quality: 92 })
    .toBuffer();

  return finalJpeg;
}
