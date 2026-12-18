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

function wrapTitle(title: string, maxCharsPerLine = 21, maxLines = 2): string[] {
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
      const base = (current || w.slice(0, maxCharsPerLine - 3)).trimEnd();
      lines.push(`${base.slice(0, maxCharsPerLine - 3).trimEnd()}...`);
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
 * Gera a Arte Promocional na proporção OFICIAL de Instagram Stories & WhatsApp Status:
 * 1080 x 1920 (9:16), com:
 * - Margem segura no topo (p/ não cobrir com o nome do perfil no Story)
 * - Topo floral aquarela + pincelada roxa "OfertaPro" + coração
 * - Centro: Foto QUADRADA GIGANTE (920x920, 100% preenchida, ZERO cortes e ZERO espaço branco!)
 *   com selo -XX% OFF, selo da loja e selo de avaliação ★
 * - Rodapé lado a lado (2 colunas com margem segura inferior p/ não cobrir com a barra do Story):
 *   • Esquerda: Título do produto + 3 pílulas com check roxo ✓
 *   • Direita: Bloco de preço "De R$... / Por apenas: R$ XX,XX" + faixa amarela "Garanta já o seu! ♥"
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
  const titleLines = wrapTitle(offer.title, 21, 2);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;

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
      : 'Entrega rápida oficial',
  ];

  const overlays: OverlayOptions[] = [];

  // 1. Foto QUADRADA GIGANTE bem no CENTRO (920x920 — encaixe perfeito p/ fotos 1:1 da Shopee/Lomadee!)
  const photoW = 920;
  const photoH = 920;
  const photoLeft = 80;
  const photoTop = 344;

  if (productBuffer) {
    try {
      const roundedMask = Buffer.from(
        `<svg width="${photoW}" height="${photoH}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${photoW}" height="${photoH}" rx="42" fill="#FFFFFF"/></svg>`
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

  // 2. Camada SVG: Topo + Moldura + Selos sobre a foto + Rodapé lado a lado (1080x1920)
  const textOverlaySvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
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
        <feDropShadow dx="0" dy="7" stdDeviation="8" flood-color="#2E1065" flood-opacity="0.34" />
      </filter>
    </defs>

    <!-- TOPO (com margem segura para barra do Story): Nome na pincelada roxa superior -->
    <g transform="rotate(-1.5 512 222)" filter="url(#softShadow)">
      <text x="512" y="248" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="76" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="8" paint-order="stroke">OfertaPro</text>
    </g>

    <!-- Moldura elegante ao redor da foto central 920x920 -->
    <rect x="${photoLeft}" y="${photoTop}" width="${photoW}" height="${photoH}" rx="42" fill="none" stroke="#FFFFFF" stroke-width="12" />
    <rect x="${photoLeft}" y="${photoTop}" width="${photoW}" height="${photoH}" rx="42" fill="none" stroke="#9333EA" stroke-width="4" />

    <!-- Selo % OFF inclinado no canto superior esquerdo da foto -->
    ${
      offer.discountPercent > 0
        ? `
      <g transform="rotate(-6 196 392)" filter="url(#softShadow)">
        <rect x="96" y="358" width="218" height="72" rx="24" fill="#16A34A" stroke="#FDE047" stroke-width="5" />
        <text x="205" y="407" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}% OFF</text>
      </g>
    `
        : ''
    }

    <!-- Selo da loja no canto superior direito da foto -->
    <g filter="url(#softShadow)">
      <rect x="780" y="366" width="198" height="54" rx="27" fill="${storeMeta.bg}" stroke="#FFFFFF" stroke-width="4" />
      <text x="879" y="402" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="24" font-weight="900" fill="${storeMeta.fg}">${escapeXml(storeMeta.label)}</text>
    </g>

    <!-- Selo de avaliação em estrelas no canto inferior direito da foto -->
    ${
      offer.rating && offer.rating >= 4
        ? `
      <g filter="url(#softShadow)">
        <rect x="804" y="1186" width="174" height="56" rx="28" fill="#2E1065" stroke="#FDE047" stroke-width="4" />
        <text x="891" y="1224" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="29" font-weight="900" fill="#FDE047">★ ${offer.rating.toFixed(1)}</text>
      </g>
    `
        : ''
    }

    <!-- ====================================================================== -->
    <!-- RODAPÉ LADO A LADO (2 COLUNAS — COM MARGEM SEGURA PARA BARRA DO STORY) -->
    <!-- ====================================================================== -->

    <!-- COLUNA ESQUERDA DO RODAPÉ: Título do produto + 3 pílulas com ✓ -->
    <g filter="url(#softShadow)">
      <rect x="36" y="1306" width="496" height="134" rx="30" fill="url(#purpleGrad)" stroke="#FFFFFF" stroke-width="4.5" />
      ${
        titleLines.length === 1
          ? `<text x="284" y="1386" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="4" paint-order="stroke">${escapeXml(titleLines[0])}</text>`
          : `
        <text x="284" y="1362" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="32" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="4" paint-order="stroke">${escapeXml(titleLines[0])}</text>
        <text x="284" y="1408" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="31" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="4" paint-order="stroke">${escapeXml(titleLines[1])}</text>
      `
      }
    </g>

    ${highlights
      .map((item, idx) => {
        const y = 1460 + idx * 78;
        return `
      <g filter="url(#softShadow)">
        <rect x="36" y="${y}" width="496" height="64" rx="32" fill="#FFFFFF" fill-opacity="0.96" stroke="#D8B4FE" stroke-width="3" />
        <circle cx="68" cy="${y + 32}" r="24" fill="url(#purpleGrad)" />
        <path d="M 57 ${y + 32} L 65 ${y + 40} L 80 ${y + 24}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <text x="106" y="${y + 42}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="800" fill="#1E1B4B">${escapeXml(item)}</text>
      </g>
    `;
      })
      .join('')}

    <!-- COLUNA DIREITA DO RODAPÉ: Bloco de Preço "Por apenas: R$ XX,XX" + Faixa Amarela -->
    <g filter="url(#softShadow)">
      <rect x="552" y="1306" width="492" height="274" rx="36" fill="url(#purpleGrad)" stroke="#FDE047" stroke-width="6" />
      ${
        hasOldPrice
          ? `<text x="798" y="1364" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="800" fill="#F3E8FF" text-decoration="line-through">De ${escapeXml(oldPriceText)}</text>`
          : ''
      }
      <text x="798" y="${hasOldPrice ? 1416 : 1390}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="42" font-weight="900" font-style="italic" fill="#FDE047" stroke="#2E1065" stroke-width="4" paint-order="stroke">Por apenas:</text>
      <text x="798" y="${hasOldPrice ? 1522 : 1510}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${priceText.length > 9 ? 70 : 88}" font-weight="900" font-style="italic" fill="#FFFFFF" stroke="#2E1065" stroke-width="7" paint-order="stroke">${escapeXml(priceText)}</text>
      <path d="M 636 1546 Q 798 1534 960 1546" fill="none" stroke="#FACC15" stroke-width="9" stroke-linecap="round" />
    </g>

    <!-- Faixa amarela CTA "Garanta já o seu! ♥" -->
    <g filter="url(#softShadow)">
      <rect x="552" y="1600" width="492" height="80" rx="40" fill="url(#goldGrad)" stroke="#FFFFFF" stroke-width="4.5" />
      <text x="798" y="1653" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" font-style="italic" fill="#2E1065">Garanta já o seu! ♥</text>
    </g>

    <!-- Rodapé discreto (acima da área do teclado/mensagem do Story) -->
    <text x="540" y="1760" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="800" fill="#5B21B6">Toque no link do Story ou da legenda  •  Preço sujeito à alteração</text>
  </svg>`;

  overlays.push({
    input: Buffer.from(textOverlaySvg),
    top: 0,
    left: 0,
  });

  // Estica suavemente o fundo floral aquarela para 1080x1920 (mantendo pincelada no topo e flores nos cantos)
  const baseImage = fs.existsSync(TEMPLATE_BG_PATH)
    ? sharp(TEMPLATE_BG_PATH).resize(WIDTH, HEIGHT, { fit: 'fill' })
    : sharp({
        create: {
          width: WIDTH,
          height: HEIGHT,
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
