import fs from 'fs';
import path from 'path';
import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const TEMPLATE_BG_PATH = path.join(__dirname, '..', '..', 'assets', 'flyer-template-bg.jpg');

const STORE_LABELS: Record<StoreId, { label: string; bg: string; fg: string }> = {
  shopee: { label: 'SHOPEE', bg: '#EA580C', fg: '#FFFFFF' },
  lomadee: { label: 'LOMADEE', bg: '#7C3AED', fg: '#FFFFFF' },
  mercadolivre: { label: 'MERCADO LIVRE', bg: '#FACC15', fg: '#1E1B4B' },
  amazon: { label: 'AMAZON', bg: '#1E293B', fg: '#FACC15' },
  aliexpress: { label: 'ALIEXPRESS', bg: '#DC2626', fg: '#FFFFFF' },
};

const BOTTOM_PHRASES: Array<[string, string]> = [
  ['Aproveite esse achadinho', 'com praticidade e economia!'],
  ['Qualidade e menor preço', 'selecionados para você!'],
  ['Oferta verificada hoje,', 'corra antes que acabe!'],
  ['O achadinho que você ama', 'pelo melhor preço do dia!'],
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
  return BOTTOM_PHRASES[hash % BOTTOM_PHRASES.length];
}

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

/**
 * Gera a Arte Promocional 1080x1080 fiel ao modelo boutique com flores em aquarela
 * e pinceladas reais nas cores roxo/lilás/amarelo, foto 100% preenchida (sem espaço branco),
 * selo % OFF, avaliação em estrelas, 3 checks e bloco de preço em destaque.
 */
export async function generateOfferStoryArtBuffer(
  offer: Offer,
  rawImageBuffer?: Buffer
): Promise<Buffer> {
  const SIZE = 1080;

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
  const titleLines = wrapTitle(offer.title, 16, 2);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;
  const [bottomLine1, bottomLine2] = pickBottomPhrase(offer.id || offer.title);

  const highlights: string[] = [
    offer.rating && offer.rating >= 4
      ? `Avaliação ${offer.rating.toFixed(1)} estrelas`
      : `Loja oficial ${storeMeta.label}`,
    offer.sales && offer.sales >= 50
      ? `+${offer.sales.toLocaleString('pt-BR')} vendidos`
      : offer.discountPercent >= 5
      ? `Desconto de ${offer.discountPercent}% OFF`
      : 'Oferta verificada hoje',
    offer.coupon
      ? `Cupom: ${offer.coupon.toUpperCase()}`
      : savings >= 5
      ? `Economize ${formatBRL(savings)}`
      : 'Entrega rápida garantida',
  ];

  const overlays: OverlayOptions[] = [];

  // 1. Foto do produto GRANDE na coluna esquerda (584x690 com fit: 'cover' e cantos arredondados — ZERO espaço branco!)
  if (productBuffer) {
    try {
      const photoW = 584;
      const photoH = 690;
      const roundedMask = Buffer.from(
        `<svg width="${photoW}" height="${photoH}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${photoW}" height="${photoH}" rx="34" fill="#FFFFFF"/></svg>`
      );

      const fullBleedPhoto = await sharp(productBuffer)
        .resize(photoW, photoH, {
          fit: 'cover',
          position: 'centre',
        })
        .composite([{ input: roundedMask, blend: 'dest-in' }])
        .png()
        .toBuffer();

      overlays.push({
        input: fullBleedPhoto,
        top: 214,
        left: 18,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // 2. Camada SVG com moldura da foto, textos alinhados às pinceladas reais, 3 checks, selo circular % OFF e estrelas
  const textOverlaySvg = `
  <svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <filter id="txtShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#2E1065" flood-opacity="0.35" />
      </filter>
    </defs>

    <!-- TOPO: Nome na pincelada roxa superior + subtítulo -->
    <g transform="rotate(-1.2 490 132)" filter="url(#txtShadow)">
      <text x="490" y="152" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="68" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="7" paint-order="stroke">OfertaPro</text>
    </g>
    <text x="495" y="206" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="28" font-weight="800" font-style="italic" fill="#2E1065">Tudo o que você precisa com o menor preço!</text>

    <!-- Moldura elegante ao redor da foto GRANDE (sem fundo branco) -->
    <rect x="18" y="214" width="584" height="690" rx="34" fill="none" stroke="#FFFFFF" stroke-width="8" />
    <rect x="18" y="214" width="584" height="690" rx="34" fill="none" stroke="#A855F7" stroke-width="3" />

    <!-- Selo da loja no canto superior direito da foto -->
    <rect x="410" y="230" width="178" height="44" rx="22" fill="${storeMeta.bg}" stroke="#FFFFFF" stroke-width="3.5" />
    <text x="499" y="260" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="21" font-weight="900" fill="${storeMeta.fg}">${escapeXml(storeMeta.label)}</text>

    <!-- Selo % OFF inclinado no canto superior esquerdo da foto -->
    ${
      offer.discountPercent > 0
        ? `
      <g transform="rotate(-6 120 256)" filter="url(#txtShadow)">
        <rect x="30" y="226" width="184" height="58" rx="18" fill="#16A34A" stroke="#FDE047" stroke-width="4" />
        <text x="122" y="266" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="31" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}% OFF</text>
      </g>
    `
        : ''
    }

    <!-- COLUNA DIREITA: Título alinhado sobre a pincelada roxa superior direita (inclinada -5°) -->
    <g transform="rotate(-5 812 316)" filter="url(#txtShadow)">
      ${
        titleLines.length === 1
          ? `<text x="812" y="330" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="6" paint-order="stroke">${escapeXml(titleLines[0])}</text>`
          : `
        <text x="812" y="302" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="6" paint-order="stroke">${escapeXml(titleLines[0])}</text>
        <text x="812" y="348" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="6" paint-order="stroke">${escapeXml(titleLines[1])}</text>
      `
      }
    </g>

    <!-- COLUNA DIREITA: 3 pílulas com bolinha roxa + check branco (igual à referência!) -->
    ${highlights
      .map((item, idx) => {
        const y = 426 + idx * 58;
        return `
      <rect x="614" y="${y}" width="428" height="46" rx="23" fill="#FFFFFF" fill-opacity="0.92" stroke="#E9D5FF" stroke-width="2" />
      <circle cx="637" cy="${y + 23}" r="20" fill="#7C3AED" />
      <path d="M 628 ${y + 23} L 635 ${y + 30} L 647 ${y + 16}" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
      <text x="668" y="${y + 31}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="22" font-weight="800" fill="#1E1B4B">${escapeXml(item)}</text>
    `;
      })
      .join('')}

    <!-- COLUNA DIREITA: Selo circular de destaque (% OFF + Avaliação em estrelas) -->
    <g filter="url(#txtShadow)">
      <circle cx="812" cy="664" r="64" fill="#7C3AED" stroke="#FFFFFF" stroke-width="6" />
      <circle cx="812" cy="664" r="55" fill="none" stroke="#FDE047" stroke-width="3" stroke-dasharray="7 5" />
      ${
        offer.discountPercent > 0
          ? `
        <text x="812" y="660" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}%</text>
        <text x="812" y="685" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="18" font-weight="900" fill="#FDE047">OFF HOJE</text>
      `
          : `
        <text x="812" y="662" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="22" font-weight="900" fill="#FDE047">OFERTA</text>
        <text x="812" y="686" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="20" font-weight="900" fill="#FFFFFF">EXCLUSIVA</text>
      `
      }
      <text x="812" y="707" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="16" font-weight="900" fill="#FDE047">${offer.rating && offer.rating >= 4 ? `★ ${offer.rating.toFixed(1)}` : '★★★★★'}</text>
    </g>

    <!-- COLUNA DIREITA: Preço "Por apenas: R$ XX,XX" sobre a pincelada roxa inferior direita (inclinada -5°) -->
    <g transform="rotate(-5 816 822)" filter="url(#txtShadow)">
      ${
        hasOldPrice
          ? `<text x="816" y="772" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="23" font-weight="800" fill="#F3E8FF" text-decoration="line-through">De ${escapeXml(oldPriceText)}</text>`
          : ''
      }
      <text x="816" y="806" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="4" paint-order="stroke">Por apenas:</text>
      <text x="816" y="874" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${priceText.length > 9 ? 62 : 76}" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="7" paint-order="stroke">${escapeXml(priceText)}</text>
    </g>

    <!-- FAIXA AMARELA INFERIOR DIREITA: "Garanta já o seu!" -->
    <g transform="rotate(-1.5 804 1006)">
      <text x="804" y="1020" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" font-style="italic" fill="#2E1065">Garanta já o seu!</text>
    </g>

    <!-- PINCELADA ROXA INFERIOR ESQUERDA: Frase de destaque -->
    <g transform="rotate(-5 280 980)" filter="url(#txtShadow)">
      <text x="280" y="968" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="4.5" paint-order="stroke">${escapeXml(bottomLine1)}</text>
      <text x="280" y="1002" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="4.5" paint-order="stroke">${escapeXml(bottomLine2)}</text>
    </g>
  </svg>`;

  overlays.push({
    input: Buffer.from(textOverlaySvg),
    top: 0,
    left: 0,
  });

  // Usa o fundo artístico real com flores em aquarela e pinceladas texturizadas
  const baseImage = fs.existsSync(TEMPLATE_BG_PATH)
    ? sharp(TEMPLATE_BG_PATH).resize(SIZE, SIZE, { fit: 'cover' })
    : sharp({
        create: {
          width: SIZE,
          height: SIZE,
          channels: 4,
          background: { r: 243, g: 232, b: 255, alpha: 1 },
        },
      });

  const finalJpeg = await baseImage
    .composite(overlays)
    .jpeg({ quality: 93 })
    .toBuffer();

  return finalJpeg;
}
