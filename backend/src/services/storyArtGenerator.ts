import sharp, { OverlayOptions } from 'sharp';
import { Offer, StoreId } from '../types';

const STORE_LABELS: Record<StoreId, { label: string; bg: string; fg: string }> = {
  shopee: { label: 'SHOPEE', bg: '#FFEDD5', fg: '#EA580C' },
  lomadee: { label: 'LOMADEE', bg: '#EDE9FE', fg: '#6D28D9' },
  mercadolivre: { label: 'MERCADO LIVRE', bg: '#FEF9C3', fg: '#A16207' },
  amazon: { label: 'AMAZON', bg: '#E2E8F0', fg: '#1E293B' },
  aliexpress: { label: 'ALIEXPRESS', bg: '#FEE2E2', fg: '#DC2626' },
};

const TAGLINES = [
  'Os melhores achadinhos em um so lugar!',
  'Qualidade e economia todos os dias!',
  'Oferta verificada com preco especial!',
  'Achadinho selecionado para voce!',
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxCharsPerLine = 30, maxLines = 2): string[] {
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

function pickTagline(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return TAGLINES[hash % TAGLINES.length];
}

function formatBRL(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

/**
 * Gera uma Arte Story 1080x1920 estilo vitrine boutique nas cores do OfertaPro
 * (Roxo Vibrante, Lilas Suave, Branco, Amarelo destaque e Verde economia),
 * com selo % OFF, avaliacao em estrelas, checklist de beneficios, preco em destaque
 * e faixa "Garanta ja o seu!" pronta para Grupos, Status e Instagram Stories.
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
  const tagline = pickTagline(offer.id || offer.title);
  const titleLines = wrapTitle(offer.title, 28, 2);
  const priceText = formatBRL(offer.price);
  const hasOldPrice = Boolean(offer.originalPrice && offer.originalPrice > offer.price);
  const oldPriceText = hasOldPrice ? formatBRL(offer.originalPrice!) : '';
  const savings = hasOldPrice ? offer.originalPrice! - offer.price : 0;

  // Monta os 3 itens de checklist com bolinha roxa + check branco (estilo flyer boutique)
  const highlights: string[] = [];
  if (offer.rating && offer.rating >= 4) {
    highlights.push(`Avaliacao ${offer.rating.toFixed(1)} estrelas`);
  } else {
    highlights.push(`Loja oficial ${storeMeta.label}`);
  }

  if (offer.sales && offer.sales >= 50) {
    highlights.push(`+${offer.sales.toLocaleString('pt-BR')} unidades vendidas`);
  } else if (offer.discountPercent >= 5) {
    highlights.push(`Super desconto de ${offer.discountPercent}% OFF`);
  } else {
    highlights.push('Oferta verificada hoje');
  }

  if (offer.coupon) {
    highlights.push(`Cupom ativo: ${offer.coupon.toUpperCase()}`);
  } else if (savings >= 5) {
    highlights.push(`Economize ${formatBRL(savings)} agora`);
  } else {
    highlights.push('Link oficial com entrega rapida');
  }

  const bgSvg = `
  <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="softBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FAF5FF" />
        <stop offset="50%" stop-color="#F3E8FF" />
        <stop offset="100%" stop-color="#E9D5FF" />
      </linearGradient>
      <linearGradient id="purpleRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#6D28D9" />
        <stop offset="50%" stop-color="#7C3AED" />
        <stop offset="100%" stop-color="#9333EA" />
      </linearGradient>
      <linearGradient id="priceRibbon" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#5B21B6" />
        <stop offset="100%" stop-color="#9333EA" />
      </linearGradient>
    </defs>

    <!-- Fundo lilas claro suave -->
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#softBg)" />

    <!-- Elementos decorativos suaves (bolhas lilas + coracoes estilizados) -->
    <circle cx="95" cy="110" r="145" fill="#D8B4FE" fill-opacity="0.45" />
    <circle cx="990" cy="240" r="170" fill="#C084FC" fill-opacity="0.28" />
    <circle cx="960" cy="1760" r="220" fill="#D8B4FE" fill-opacity="0.42" />
    <circle cx="90" cy="1620" r="160" fill="#C084FC" fill-opacity="0.25" />

    <!-- Faixa topo estilo pincel roxo (igual a referencia) -->
    <rect x="130" y="54" width="820" height="104" rx="52" fill="url(#purpleRibbon)" />
    <text x="540" y="122" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="56" font-weight="900" fill="#FFFFFF" stroke="#3B0764" stroke-width="3">OfertaPro</text>
    <text x="540" y="198" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="700" font-style="italic" fill="#4C1D95">${escapeXml(tagline)}</text>

    <!-- Card branco grande da foto do produto -->
    <rect x="76" y="232" width="928" height="710" rx="44" fill="#FFFFFF" stroke="#D8B4FE" stroke-width="5" />

    <!-- Faixa do titulo do produto em roxo vibrante -->
    <rect x="76" y="968" width="928" height="134" rx="34" fill="url(#purpleRibbon)" />
    ${
      titleLines.length === 1
        ? `<text x="540" y="1050" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" fill="#FFFFFF">${escapeXml(titleLines[0])}</text>`
        : `
      <text x="540" y="1024" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" fill="#FFFFFF">${escapeXml(titleLines[0])}</text>
      <text x="540" y="1074" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="36" font-weight="900" fill="#FACC15">${escapeXml(titleLines[1])}</text>
    `
    }

    <!-- Checklist de beneficios com bolinhas roxas + check branco -->
    ${highlights
      .map((item, idx) => {
        const y = 1134 + idx * 78;
        return `
      <rect x="112" y="${y}" width="856" height="62" rx="31" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="3" />
      <circle cx="148" cy="${y + 31}" r="24" fill="#7C3AED" />
      <path d="M138 ${y + 31} L145 ${y + 39} L160 ${y + 22}" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
      <text x="190" y="${y + 41}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="800" fill="#1E1B4B">${escapeXml(item)}</text>
    `;
      })
      .join('')}

    <!-- Destaque de Preco estilo splash roxo vibrante + amarelo -->
    <rect x="108" y="1388" width="864" height="260" rx="44" fill="url(#priceRibbon)" stroke="#FACC15" stroke-width="5" />

    ${
      hasOldPrice
        ? `<text x="540" y="1442" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#E9D5FF" text-decoration="line-through">De ${escapeXml(oldPriceText)}</text>`
        : ''
    }
    <text x="540" y="${hasOldPrice ? 1492 : 1468}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" font-style="italic" fill="#FACC15">Por apenas:</text>
    <text x="540" y="${hasOldPrice ? 1602 : 1590}" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="104" font-weight="900" fill="#FFFFFF" stroke="#2E1065" stroke-width="4">${escapeXml(priceText)}</text>

    <!-- Faixa amarela CTA inferior "Garanta ja o seu!" (igual a referencia) -->
    <rect x="128" y="1682" width="824" height="96" rx="48" fill="#FACC15" />
    <text x="540" y="1744" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="42" font-weight="900" font-style="italic" fill="#3B0764">Garanta ja o seu!</text>

    <!-- Rodape discreto -->
    <text x="540" y="1836" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="25" font-weight="700" fill="#6D28D9">Link oficial na legenda ou no Story  •  Preco sujeito a alteracao</text>
  </svg>`;

  const overlays: OverlayOptions[] = [];

  if (productBuffer) {
    try {
      const resizedProduct = await sharp(productBuffer)
        .resize(840, 640, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();

      overlays.push({
        input: resizedProduct,
        top: 266,
        left: 120,
      });
    } catch (err) {
      console.warn('[StoryArtGenerator] Falha ao processar foto do produto:', err);
    }
  }

  // Selo flutuante da loja no canto superior direito da foto
  const storeBadgeSvg = `
  <svg width="260" height="66" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="260" height="66" rx="33" fill="${storeMeta.bg}" stroke="${storeMeta.fg}" stroke-width="3" />
    <text x="130" y="43" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="900" fill="${storeMeta.fg}">${escapeXml(storeMeta.label)}</text>
  </svg>`;
  overlays.push({
    input: Buffer.from(storeBadgeSvg),
    top: 254,
    left: 722,
  });

  // Selo flutuante "-XX% OFF" verde/amarelo no canto superior esquerdo da foto
  if (offer.discountPercent > 0) {
    const badgeSvg = `
    <svg width="250" height="84" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="250" height="84" rx="24" fill="#16A34A" stroke="#FFFFFF" stroke-width="4" />
      <text x="125" y="56" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" fill="#FFFFFF">-${offer.discountPercent}% OFF</text>
    </svg>`;
    overlays.push({
      input: Buffer.from(badgeSvg),
      top: 252,
      left: 98,
    });
  }

  // Selo de avaliacao em estrelas no canto inferior direito da foto
  if (offer.rating && offer.rating >= 4) {
    const ratingSvg = `
    <svg width="190" height="62" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="190" height="62" rx="31" fill="#3B0764" stroke="#FACC15" stroke-width="3" />
      <polygon points="44,15 49,27 62,27 52,35 56,47 44,39 32,47 36,35 26,27 39,27" fill="#FACC15" />
      <text x="122" y="42" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="900" fill="#FFFFFF">${offer.rating.toFixed(1)}</text>
    </svg>`;
    overlays.push({
      input: Buffer.from(ratingSvg),
      top: 856,
      left: 792,
    });
  }

  const finalJpeg = await sharp(Buffer.from(bgSvg))
    .composite(overlays)
    .jpeg({ quality: 92 })
    .toBuffer();

  return finalJpeg;
}
