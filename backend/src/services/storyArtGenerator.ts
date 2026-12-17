import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const STORE_LABELS: Record<StoreId, { label: string; bg: string; fg: string }> = {
  shopee: { label: 'SHOPEE', bg: '#FFEDD5', fg: '#EA580C' },
  lomadee: { label: 'LOMADEE', bg: '#EDE9FE', fg: '#6D28D9' },
  mercadolivre: { label: 'MERCADO LIVRE', bg: '#FEF9C3', fg: '#A16207' },
  amazon: { label: 'AMAZON', bg: '#E2E8F0', fg: '#1E293B' },
  aliexpress: { label: 'ALIEXPRESS', bg: '#FEE2E2', fg: '#DC2626' },
};

const BOTTOM_PHRASES = [
  ['Aproveite esse achadinho', 'com praticidade e economia!'],
  ['Qualidade e o menor preço', 'selecionados para você!'],
  ['Oferta verificada hoje,', 'corra antes que acabe!'],
  ['O achadinho que você queria', 'pelo melhor preço do dia!'],
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxCharsPerLine = 17, maxLines = 2): string[] {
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

function pickBottomPhrase(seed: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  const pair = BOTTOM_PHRASES[hash % BOTTOM_PHRASES.length];
  return [pair[0], pair[1]];
}

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

/**
 * Desenha um coração estilizado (igual ao modelo de referência)
 */
function heartSvg(x: number, y: number, scale: number, strokeColor: string, rotate = 0): string {
  return `<g transform="translate(${x},${y}) rotate(${rotate}) scale(${scale})">
    <path d="M 0 10 C -22 -14, -42 12, 0 42 C 42 12, 22 -14, 0 10 Z"
      fill="none" stroke="${strokeColor}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  </g>`;
}

/**
 * Gera uma Arte Promocional 1080x1350 (formato 4:5 estilo Canva/Flyer Boutique)
 * fiel ao layout de 2 colunas da referência:
 * - Fundo lilás luminoso + faixas pinceladas em roxo vibrante/magenta
 * - Topo com marca OfertaPro + subtítulo em itálico + coração
 * - Esquerda: Foto GRANDE do produto em moldura brilhante + etiqueta de preço
 * - Direita: Título em faixa roxa pincelada + 3 checks + selo circular % OFF & estrelas +
 *            Bloco de preço "Por apenas: R$..." + faixa amarela "Garanta já o seu! ♥"
 * - Rodapé esquerdo: Frase de destaque em faixa roxa pincelada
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
  const titleLines = wrapTitle(offer.title, 18, 2);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;
  const [bottomLine1, bottomLine2] = pickBottomPhrase(offer.id || offer.title);

  // 3 destaques curtos e claros (para caber lindo na coluna direita igual à referência)
  const highlights: string[] = [];
  if (offer.rating && offer.rating >= 4) {
    highlights.push(`Avaliação ${offer.rating.toFixed(1)} estrelas`);
  } else {
    highlights.push(`Loja ${storeMeta.label}`);
  }

  if (offer.sales && offer.sales >= 50) {
    highlights.push(`+${offer.sales.toLocaleString('pt-BR')} vendidos`);
  } else if (offer.discountPercent >= 5) {
    highlights.push(`Desconto de ${offer.discountPercent}% OFF`);
  } else {
    highlights.push('Oferta verificada hoje');
  }

  if (offer.coupon) {
    highlights.push(`Cupom: ${offer.coupon.toUpperCase()}`);
  } else if (savings >= 5) {
    highlights.push(`Economize ${formatBRL(savings)}`);
  } else {
    highlights.push('Entrega rápida oficial');
  }

  const bgSvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="boutiqueBg" cx="45%" cy="40%" r="75%">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="48%" stop-color="#F5EBFF" />
        <stop offset="100%" stop-color="#DFC4FF" />
      </radialGradient>
      <linearGradient id="vividBrush" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#7C3AED" />
        <stop offset="55%" stop-color="#9333EA" />
        <stop offset="100%" stop-color="#C026D3" />
      </linearGradient>
      <linearGradient id="priceBrush" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#6D28D9" />
        <stop offset="50%" stop-color="#9333EA" />
        <stop offset="100%" stop-color="#C026D3" />
      </linearGradient>
      <linearGradient id="yellowRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FEF08A" />
        <stop offset="50%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#F59E0B" />
      </linearGradient>
      <filter id="softShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#4C1D95" flood-opacity="0.22" />
      </filter>
    </defs>

    <!-- Fundo luminoso lilás + flores/pétalas suaves nos cantos -->
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#boutiqueBg)" />
    <circle cx="40" cy="70" r="120" fill="#C084FC" fill-opacity="0.28" />
    <circle cx="110" cy="40" r="70" fill="#E879F9" fill-opacity="0.22" />
    <circle cx="1040" cy="90" r="110" fill="#A855F7" fill-opacity="0.18" />
    <circle cx="40" cy="1290" r="130" fill="#C084FC" fill-opacity="0.30" />
    <circle cx="1040" cy="1280" r="140" fill="#D8B4FE" fill-opacity="0.35" />

    <!-- TOPO: Faixa pincelada roxa vibrante "OfertaPro" + subtítulo + coração -->
    <g transform="rotate(-1.2 480 78)" filter="url(#softShadow)">
      <path d="M 120 34 Q 470 16 835 30 Q 860 72 825 118 Q 470 132 112 114 Q 88 74 120 34 Z" fill="url(#vividBrush)" />
      <text x="475" y="96" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="68" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="5" paint-order="stroke">OfertaPro</text>
    </g>
    ${heartSvg(905, 42, 1.35, '#3B0764', 12)}

    <text x="475" y="156" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="800" font-style="italic" fill="#3B0764">Tudo o que você precisa com o menor preço!</text>

    <!-- COLUNA ESQUERDA: Moldura grande brilhante da foto do produto -->
    <g filter="url(#softShadow)">
      <rect x="34" y="192" width="548" height="946" rx="38" fill="#FFFFFF" stroke="#C084FC" stroke-width="6" />
    </g>

    <!-- Selo da loja no topo direito da foto -->
    <rect x="366" y="212" width="196" height="46" rx="23" fill="${storeMeta.bg}" stroke="${storeMeta.fg}" stroke-width="2.5" />
    <text x="464" y="243" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="21" font-weight="900" fill="${storeMeta.fg}">${escapeXml(storeMeta.label)}</text>

    <!-- COLUNA DIREITA: Faixa pincelada do título do produto (igual "Kit Manicure com 3 peças!") -->
    <g transform="rotate(-2.5 825 292)" filter="url(#softShadow)">
      <path d="M 604 202 Q 825 184 1044 206 Q 1064 290 1038 378 Q 825 398 600 374 Q 584 288 604 202 Z" fill="url(#vividBrush)" />
      ${
        titleLines.length === 1
          ? `<text x="824" y="308" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="44" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="4" paint-order="stroke">${escapeXml(titleLines[0])}</text>`
          : `
        <text x="824" y="278" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="4" paint-order="stroke">${escapeXml(titleLines[0])}</text>
        <text x="824" y="336" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="4" paint-order="stroke">${escapeXml(titleLines[1])}</text>
      `
      }
      <!-- Sublinhado amarelo pincelado -->
      <path d="M 665 362 Q 825 350 985 360" fill="none" stroke="#FACC15" stroke-width="9" stroke-linecap="round" />
    </g>

    <!-- COLUNA DIREITA: 3 Pills com bolinha roxa + check branco (igual à referência!) -->
    ${highlights
      .map((item, idx) => {
        const y = 420 + idx * 72;
        return `
      <g filter="url(#softShadow)">
        <rect x="614" y="${y}" width="430" height="54" rx="27" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="2.5" />
        <circle cx="642" cy="${y + 27}" r="24" fill="url(#vividBrush)" />
        <path d="M 631 ${y + 27} L 639 ${y + 35} L 654 ${y + 19}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <text x="678" y="${y + 36}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="800" fill="#1E1B4B">${escapeXml(item)}</text>
      </g>
    `;
      })
      .join('')}

    <!-- COLUNA DIREITA: Selo circular de destaque (Desconto % OFF + Estrelas — no lugar do círculo da referência!) -->
    <g filter="url(#softShadow)">
      <circle cx="812" cy="775" r="126" fill="url(#priceBrush)" stroke="#FFFFFF" stroke-width="8" />
      <circle cx="812" cy="775" r="112" fill="none" stroke="#FACC15" stroke-width="4" stroke-dasharray="10 7" />
      ${
        offer.discountPercent > 0
          ? `
        <text x="812" y="766" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="68" font-weight="900" fill="#FFFFFF" stroke="#2E1065" stroke-width="4" paint-order="stroke">-${offer.discountPercent}%</text>
        <text x="812" y="812" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="32" font-weight="900" fill="#FDE047">OFF HOJE!</text>
      `
          : `
        <text x="812" y="764" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" fill="#FDE047">OFERTA</text>
        <text x="812" y="810" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" fill="#FFFFFF">EXCLUSIVA</text>
      `
      }
      <!-- Estrelinhas douradas dentro do círculo -->
      <text x="812" y="858" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="24" font-weight="900" fill="#FDE047">${offer.rating && offer.rating >= 4 ? `★ ${offer.rating.toFixed(1)} NOTA` : '★ VERIFICADA'}</text>
    </g>
    ${heartSvg(968, 708, 0.85, '#9333EA', 14)}
    ${heartSvg(992, 765, 0.65, '#C026D3', -10)}

    <!-- COLUNA DIREITA INFERIOR: Splash de Preço "Por apenas: R$ XX,XX" (igualzinho à referência!) -->
    <g transform="rotate(-2 828 1068)" filter="url(#softShadow)">
      <path d="M 600 946 Q 828 920 1054 948 Q 1074 1068 1046 1184 Q 828 1212 598 1180 Q 578 1064 600 946 Z" fill="url(#priceBrush)" />
      ${
        hasOldPrice
          ? `<text x="826" y="992" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="800" fill="#F3E8FF" text-decoration="line-through">De ${escapeXml(oldPriceText)}</text>`
          : ''
      }
      <text x="826" y="${hasOldPrice ? 1038 : 1018}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="3" paint-order="stroke">Por apenas:</text>
      <text x="826" y="${hasOldPrice ? 1138 : 1126}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="88" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="6" paint-order="stroke">${escapeXml(priceText)}</text>
      <!-- Traço amarelo embaixo do preço -->
      <path d="M 678 1164 Q 828 1152 980 1162" fill="none" stroke="#FACC15" stroke-width="10" stroke-linecap="round" />
    </g>

    <!-- Faixa amarela inferior direita: "Garanta já o seu! ♥" -->
    <g transform="rotate(-1.5 828 1265)" filter="url(#softShadow)">
      <rect x="612" y="1220" width="432" height="78" rx="39" fill="url(#yellowRibbon)" stroke="#FFFFFF" stroke-width="4" />
      <text x="808" y="1272" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" font-style="italic" fill="#2E1065">Garanta já o seu!</text>
    </g>
    ${heartSvg(992, 1236, 0.72, '#2E1065', 8)}

    <!-- RODAPÉ ESQUERDO: Faixa pincelada roxa com frase chamativa (igual "Cuide de suas unhas com praticidade e beleza!") -->
    <g transform="rotate(-1.8 308 1232)" filter="url(#softShadow)">
      <path d="M 38 1164 Q 308 1146 574 1166 Q 590 1232 568 1300 Q 308 1318 36 1296 Q 22 1232 38 1164 Z" fill="url(#vividBrush)" />
      <text x="306" y="1220" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="33" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="3" paint-order="stroke">${escapeXml(bottomLine1)}</text>
      <text x="306" y="1268" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="33" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="3" paint-order="stroke">${escapeXml(bottomLine2)}</text>
    </g>
  </svg>`;

  const overlays: OverlayOptions[] = [];

  if (productBuffer) {
    try {
      const resizedProduct = await sharp(productBuffer)
        .resize(504, 830, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();

      overlays.push({
        input: resizedProduct,
        top: 274,
        left: 56,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // Etiqueta fofa de desconto/preço no canto superior esquerdo da foto
  if (offer.discountPercent > 0) {
    const tagSvg = `
    <svg width="210" height="74" xmlns="http://www.w3.org/2000/svg">
      <g transform="rotate(-6 105 37)">
        <rect x="6" y="6" width="198" height="62" rx="18" fill="#16A34A" stroke="#FFFFFF" stroke-width="5" />
        <text x="105" y="48" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="32" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}% OFF</text>
      </g>
    </svg>`;
    overlays.push({
      input: Buffer.from(tagSvg),
      top: 204,
      left: 44,
    });
  }

  const finalJpeg = await sharp(Buffer.from(bgSvg))
    .composite(overlays)
    .jpeg({ quality: 92 })
    .toBuffer();

  return finalJpeg;
}
