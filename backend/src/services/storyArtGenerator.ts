import fs from 'fs';
import path from 'path';
import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const TEMPLATE_BG_PATH = path.join(__dirname, '..', '..', 'assets', 'flyer-center-bg.jpg');

const STORE_LABELS: Record<StoreId, { label: string; bg: string; fg: string }> = {
  shopee: { label: 'SHOPEE', bg: '#EA580C', fg: '#FFFFFF' },
  lomadee: { label: 'LOMADEE', bg: '#7C3AED', fg: '#FFFFFF' },
  mercadolivre: { label: 'MERCADO LIVRE', bg: '#FACC15', fg: '#1E1B4B' },
  amazon: { label: 'AMAZON', bg: '#1E293B', fg: '#FACC15' },
  aliexpress: { label: 'ALIEXPRESS', bg: '#DC2626', fg: '#FFFFFF' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxCharsPerLine = 22, maxLines = 2): string[] {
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

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

/**
 * Gera a Arte Promocional 1080x1080 com:
 * - Topo: Fundo floral aquarela + pincelada roxa "OfertaPro" + coração
 * - Centro: Foto GRANDE do produto centralizada (700x472, 100% preenchida, ZERO espaço branco!)
 *   com selo -XX% OFF, selo da loja e selo de avaliação ★
 * - Rodapé (lado a lado — 2 colunas):
 *   • Esquerda: Título do produto + 3 pílulas de benefícios com check roxo ✓
 *   • Direita: Bloco de preço "De R$... / Por apenas: R$ XX,XX" + faixa amarela "Garanta já o seu!"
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
  const titleLines = wrapTitle(offer.title, 22, 2);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;

  const highlights: string[] = [
    offer.rating && offer.rating >= 4
      ? `Avaliação ${offer.rating.toFixed(1)} estrelas`
      : `Loja oficial ${storeMeta.label}`,
    offer.sales && offer.sales >= 50
      ? `+${offer.sales.toLocaleString('pt-BR')} unidades vendidas`
      : offer.discountPercent >= 5
      ? `Desconto de ${offer.discountPercent}% OFF`
      : 'Oferta verificada hoje',
    offer.coupon
      ? `Cupom: ${offer.coupon.toUpperCase()}`
      : savings >= 5
      ? `Economize ${formatBRL(savings)} hoje`
      : 'Link oficial com entrega rápida',
  ];

  const overlays: OverlayOptions[] = [];

  // 1. Foto GRANDE do produto bem no CENTRO (700x472 com fit: 'cover' e cantos arredondados — ZERO espaço branco!)
  const photoW = 700;
  const photoH = 472;
  const photoLeft = 190;
  const photoTop = 236;

  if (productBuffer) {
    try {
      const roundedMask = Buffer.from(
        `<svg width="${photoW}" height="${photoH}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${photoW}" height="${photoH}" rx="36" fill="#FFFFFF"/></svg>`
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
        top: photoTop,
        left: photoLeft,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // 2. Camada SVG: Topo + Moldura + Selos sobre a foto + Rodapé lado a lado (Esquerda: info / Direita: preço + CTA)
  const textOverlaySvg = `
  <svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="purpleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#6D28D9" />
        <stop offset="55%" stop-color="#9333EA" />
        <stop offset="100%" stop-color="#C026D3" />
      </linearGradient>
      <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FEF08A" />
        <stop offset="50%" stop-color="#FACC15" />
        <stop offset="100%" stop-color="#F59E0B" />
      </linearGradient>
      <filter id="softShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#2E1065" flood-opacity="0.32" />
      </filter>
    </defs>

    <!-- TOPO: Nome na pincelada roxa superior -->
    <g transform="rotate(-1.5 512 152)" filter="url(#softShadow)">
      <text x="512" y="175" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="68" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="7" paint-order="stroke">OfertaPro</text>
    </g>

    <!-- Moldura elegante ao redor da foto central -->
    <rect x="${photoLeft}" y="${photoTop}" width="${photoW}" height="${photoH}" rx="36" fill="none" stroke="#FFFFFF" stroke-width="10" />
    <rect x="${photoLeft}" y="${photoTop}" width="${photoW}" height="${photoH}" rx="36" fill="none" stroke="#9333EA" stroke-width="3.5" />

    <!-- Selo % OFF inclinado no canto superior esquerdo da foto -->
    ${
      offer.discountPercent > 0
        ? `
      <g transform="rotate(-6 286 276)" filter="url(#softShadow)">
        <rect x="198" y="246" width="186" height="60" rx="20" fill="#16A34A" stroke="#FDE047" stroke-width="4.5" />
        <text x="291" y="287" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="32" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}% OFF</text>
      </g>
    `
        : ''
    }

    <!-- Selo da loja no canto superior direito da foto -->
    <g filter="url(#softShadow)">
      <rect x="698" y="252" width="176" height="46" rx="23" fill="${storeMeta.bg}" stroke="#FFFFFF" stroke-width="3.5" />
      <text x="786" y="283" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="21" font-weight="900" fill="${storeMeta.fg}">${escapeXml(storeMeta.label)}</text>
    </g>

    <!-- Selo de avaliação em estrelas no canto inferior direito da foto -->
    ${
      offer.rating && offer.rating >= 4
        ? `
      <g filter="url(#softShadow)">
        <rect x="720" y="644" width="154" height="48" rx="24" fill="#2E1065" stroke="#FDE047" stroke-width="3.5" />
        <text x="797" y="677" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="900" fill="#FDE047">★ ${offer.rating.toFixed(1)}</text>
      </g>
    `
        : ''
    }

    <!-- ================================================================== -->
    <!-- RODAPÉ LADO A LADO (2 COLUNAS: ESQUERDA = INFO | DIREITA = PREÇO)  -->
    <!-- ================================================================== -->

    <!-- COLUNA ESQUERDA DO RODAPÉ: Título do produto + 3 pílulas com ✓ -->
    <g filter="url(#softShadow)">
      <rect x="36" y="732" width="496" height="106" rx="28" fill="url(#purpleGrad)" stroke="#FFFFFF" stroke-width="4" />
      ${
        titleLines.length === 1
          ? `<text x="284" y="796" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="31" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="3.5" paint-order="stroke">${escapeXml(titleLines[0])}</text>`
          : `
        <text x="284" y="775" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="29" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="3.5" paint-order="stroke">${escapeXml(titleLines[0])}</text>
        <text x="284" y="814" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="28" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="3.5" paint-order="stroke">${escapeXml(titleLines[1])}</text>
      `
      }
    </g>

    ${highlights
      .map((item, idx) => {
        const y = 852 + idx * 62;
        return `
      <g filter="url(#softShadow)">
        <rect x="36" y="${y}" width="496" height="52" rx="26" fill="#FFFFFF" fill-opacity="0.95" stroke="#D8B4FE" stroke-width="2.5" />
        <circle cx="63" cy="${y + 26}" r="21" fill="url(#purpleGrad)" />
        <path d="M 53 ${y + 26} L 60 ${y + 33} L 73 ${y + 19}" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
        <text x="96" y="${y + 35}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="23" font-weight="800" fill="#1E1B4B">${escapeXml(item)}</text>
      </g>
    `;
      })
      .join('')}

    <!-- COLUNA DIREITA DO RODAPÉ: Bloco de Preço "Por apenas: R$ XX,XX" + Faixa Amarela -->
    <g filter="url(#softShadow)">
      <rect x="552" y="732" width="492" height="214" rx="34" fill="url(#purpleGrad)" stroke="#FDE047" stroke-width="5" />
      ${
        hasOldPrice
          ? `<text x="798" y="776" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="800" fill="#F3E8FF" text-decoration="line-through">De ${escapeXml(oldPriceText)}</text>`
          : ''
      }
      <text x="798" y="${hasOldPrice ? 816 : 796}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="3.5" paint-order="stroke">Por apenas:</text>
      <text x="798" y="${hasOldPrice ? 904 : 892}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${priceText.length > 9 ? 66 : 82}" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="6" paint-order="stroke">${escapeXml(priceText)}</text>
      <path d="M 642 924 Q 798 914 954 924" fill="none" stroke="#FACC15" stroke-width="8" stroke-linecap="round" />
    </g>

    <!-- Faixa amarela CTA "Garanta já o seu! ♥" -->
    <g filter="url(#softShadow)">
      <rect x="552" y="962" width="492" height="68" rx="34" fill="url(#goldGrad)" stroke="#FFFFFF" stroke-width="4" />
      <text x="798" y="1008" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" font-style="italic" fill="#2E1065">Garanta já o seu! ♥</text>
    </g>
  </svg>`;

  overlays.push({
    input: Buffer.from(textOverlaySvg),
    top: 0,
    left: 0,
  });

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
