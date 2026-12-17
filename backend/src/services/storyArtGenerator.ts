import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const STORE_LABELS: Record<StoreId, { label: string; bg: string; fg: string }> = {
  shopee: { label: 'SHOPEE', bg: '#FFEDD5', fg: '#EA580C' },
  lomadee: { label: 'LOMADEE', bg: '#EDE9FE', fg: '#6D28D9' },
  mercadolivre: { label: 'MERCADO LIVRE', bg: '#FEF9C3', fg: '#A16207' },
  amazon: { label: 'AMAZON', bg: '#E2E8F0', fg: '#1E293B' },
  aliexpress: { label: 'ALIEXPRESS', bg: '#FEE2E2', fg: '#DC2626' },
};

const HEADLINES = [
  'ACHADINHO DO DIA',
  'PRECO DESPENCOU',
  'OFERTA RELAMPAGO',
  'CORRE QUE ACABA',
  'SUPER DESCONTO',
  'IMPERDIVEL HOJE',
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxCharsPerLine = 36, maxLines = 2): string[] {
  const clean = title.replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (last.length > maxCharsPerLine) {
      lines[maxLines - 1] = `${last.slice(0, maxCharsPerLine - 3)}...`;
    } else if (clean.length > lines.join(' ').length + 3) {
      lines[maxLines - 1] = `${last.slice(0, Math.max(10, maxCharsPerLine - 3))}...`;
    }
  }
  return lines;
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

/**
 * Gera uma Arte Story profissional 1080x1920 (9:16 — formato exato do
 * Status do WhatsApp e Instagram Stories) combinando a foto real do produto
 * com layout roxo OfertaPro, selo de desconto e preço em destaque.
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
  const titleLines = wrapTitle(offer.title, 34, 2);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;

  const bgSvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#2E1065" />
        <stop offset="50%" stop-color="#5B21B6" />
        <stop offset="100%" stop-color="#3B0764" />
      </linearGradient>
    </defs>

    <!-- Fundo gradiente roxo VIP -->
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bgGrad)" />
    <circle cx="960" cy="140" r="320" fill="#A855F7" fill-opacity="0.25" />
    <circle cx="110" cy="1760" r="340" fill="#C084FC" fill-opacity="0.20" />

    <!-- Topo: Chamada + Loja -->
    <rect x="70" y="78" width="540" height="78" rx="39" fill="#FACC15" />
    <text x="340" y="130" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" fill="#1E1B4B">${escapeXml(headline)}</text>

    <rect x="650" y="78" width="360" height="78" rx="39" fill="${storeMeta.bg}" />
    <text x="830" y="129" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="900" fill="${storeMeta.fg}">${escapeXml(storeMeta.label)}</text>

    <!-- Card branco principal -->
    <rect x="70" y="200" width="940" height="1360" rx="48" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="4" />

    <!-- Titulo do produto (ate 2 linhas) -->
    ${titleLines
      .map(
        (line, idx) =>
          `<text x="540" y="${1080 + idx * 54}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="800" fill="#1E1B4B">${escapeXml(line)}</text>`
      )
      .join('')}

    <!-- Caixa de preco em destaque -->
    <rect x="120" y="1190" width="840" height="320" rx="34" fill="#F3E8FF" />

    ${
      hasOldPrice
        ? `<text x="540" y="1252" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="600" fill="#6B7280" text-decoration="line-through">De ${escapeXml(oldPriceText)}</text>`
        : `<text x="540" y="1252" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#6B7280">POR APENAS</text>`
    }

    <text x="540" y="1365" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="94" font-weight="900" fill="#6D28D9">${escapeXml(priceText)}</text>

    ${
      savings > 5
        ? `
      <rect x="285" y="1405" width="510" height="62" rx="31" fill="#16A34A" />
      <text x="540" y="1447" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="28" font-weight="900" fill="#FFFFFF">ECONOMIZE ${escapeXml(formatBRL(savings))}</text>
    `
        : offer.coupon
        ? `
      <rect x="285" y="1405" width="510" height="62" rx="31" fill="#7C3AED" />
      <text x="540" y="1447" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="28" font-weight="900" fill="#FFFFFF">CUPOM: ${escapeXml(offer.coupon.toUpperCase())}</text>
    `
        : ''
    }

    <!-- Botao CTA inferior (pronto p/ WhatsApp e Instagram Stories) -->
    <rect x="70" y="1618" width="940" height="114" rx="32" fill="#22C55E" />
    <text x="540" y="1688" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="900" fill="#FFFFFF">TOQUE NO LINK PARA GARANTIR</text>

    <!-- Rodape -->
    <text x="540" y="1812" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="#E9D5FF">OfertaPro  •  Preco sujeito a alteracao</text>
  </svg>`;

  const overlays: OverlayOptions[] = [];

  if (productBuffer) {
    try {
      const resizedProduct = await sharp(productBuffer)
        .resize(820, 760, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();

      overlays.push({
        input: resizedProduct,
        top: 245,
        left: 130,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // Selo flutuante "-XX% OFF" sobre o canto superior esquerdo da foto
  if (offer.discountPercent > 0) {
    const badgeSvg = `
    <svg width="260" height="84" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="260" height="84" rx="22" fill="#16A34A" />
      <text x="130" y="56" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}% OFF</text>
    </svg>`;
    overlays.push({
      input: Buffer.from(badgeSvg),
      top: 235,
      left: 112,
    });
  }

  const finalJpeg = await sharp(Buffer.from(bgSvg))
    .composite(overlays)
    .jpeg({ quality: 90 })
    .toBuffer();

  return finalJpeg;
}
