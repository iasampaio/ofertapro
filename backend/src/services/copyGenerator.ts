import { CopyTemplate, NicheId, Offer, StoreId } from '../types';

const STORE_LABELS: Record<StoreId, string> = {
  shopee: 'Shopee',
  lomadee: 'Loja Parceira Lomadee',
  mercadolivre: 'Mercado Livre',
  amazon: 'Amazon',
  aliexpress: 'AliExpress',
};

const GENERAL_HOOKS = [
  '⚡ *Oferta Selecionada — {{STORE}}*',
  '✨ *Destaque do Dia na {{STORE}}*',
  '🏷️ *Oportunidade Verificada na {{STORE}}*',
  '🔥 *Achadinho em Alta na {{STORE}}*',
  '🎯 *Escolha Recomendada — {{STORE}}*',
  '💎 *Excelente Custo-Benefício na {{STORE}}*',
  '📌 *Seleção Especial — {{STORE}}*',
  '🛍️ *Oferta Exclusiva Disponível na {{STORE}}*',
];

const DISCOUNT_HOOKS = [
  '📉 *Queda de Preço: {{DISCOUNT}}% OFF na {{STORE}}*',
  '⚡ *Oferta Relâmpago — {{DISCOUNT}}% de Desconto na {{STORE}}*',
  '🏷️ *Baixou {{DISCOUNT}}% Agora na {{STORE}}*',
  '🔥 *Oportunidade com {{DISCOUNT}}% OFF na {{STORE}}*',
];

const NICHE_HOOKS: Partial<Record<NicheId, string[]>> = {
  casa_cozinha: [
    '🏠 *Destaque para Casa & Cozinha — {{STORE}}*',
    '✨ *Praticidade para o seu Lar na {{STORE}}*',
  ],
  eletronicos: [
    '🎧 *Destaque em Tecnologia — {{STORE}}*',
    '📱 *Eletrônico em Oferta na {{STORE}}*',
  ],
  moda_beleza: [
    '💄 *Seleção de Beleza & Cuidados — {{STORE}}*',
    '✨ *Destaque de Moda & Beleza na {{STORE}}*',
  ],
  pets: [
    '🐾 *Oferta Especial para Pets — {{STORE}}*',
    '✨ *Cuidado & Conforto para seu Pet na {{STORE}}*',
  ],
  fitness_saude: [
    '💪 *Destaque Fitness & Bem-Estar — {{STORE}}*',
    '🏋️ *Oferta para sua Rotina de Treino na {{STORE}}*',
  ],
  gamer_info: [
    '🎮 *Seleção Gamer & Informática — {{STORE}}*',
    '🖥️ *Upgrade de Setup em Oferta na {{STORE}}*',
  ],
  maternidade_bebe: [
    '🍼 *Seleção Maternidade & Bebê — {{STORE}}*',
    '✨ *Cuidado e Economia para o Bebê na {{STORE}}*',
  ],
  ferramentas_auto: [
    '🛠️ *Destaque em Ferramentas & Auto — {{STORE}}*',
    '⚙️ *Equipamento em Oferta na {{STORE}}*',
  ],
};

const CTA_LINES = [
  '🛒 *Garanta diretamente pelo link oficial:*',
  '🔗 *Acesse a oferta na loja oficial:*',
  '👇 *Confira os detalhes e aproveite aqui:*',
  '🛍️ *Veja a disponibilidade no link abaixo:*',
  '⚡ *Aproveite enquanto o valor está ativo:*',
];

const FOOTERS = [
  '_Preço e disponibilidade sujeitos à alteração pela loja a qualquer momento._',
  '_Oferta verificada agora — estoque promocional limitado._',
  '_Dica: confira o frete e adicione ao carrinho para segurar o valor._',
];

function pickRandom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function formatBRL(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function cleanProductTitle(title: string): string {
  const normalized = title.replace(/\s+/g, ' ').trim();
  return normalized.length > 120 ? `${normalized.slice(0, 117)}...` : normalized;
}

export function renderOfferCaption(offer: Offer, _template?: CopyTemplate): string {
  const storeName = STORE_LABELS[offer.store] || offer.store;
  const hasDiscount = offer.discountPercent >= 5;
  const hasOriginalPrice = Boolean(
    offer.originalPrice && offer.originalPrice > offer.price
  );
  const savings = hasOriginalPrice ? offer.originalPrice! - offer.price : 0;

  const nichePool = offer.niche ? NICHE_HOOKS[offer.niche] || [] : [];
  const hookPool = [
    ...GENERAL_HOOKS,
    ...nichePool,
    ...(hasDiscount ? DISCOUNT_HOOKS : []),
  ];

  const header = pickRandom(hookPool)
    .replace(/\{\{STORE\}\}/g, storeName)
    .replace(/\{\{DISCOUNT\}\}/g, String(offer.discountPercent));

  const metaParts: string[] = [];
  if (offer.rating && offer.rating >= 4) {
    metaParts.push(`⭐ Avaliação ${offer.rating.toFixed(1)}`);
  }
  if (offer.sales && offer.sales >= 50) {
    metaParts.push(`${offer.sales.toLocaleString('pt-BR')}+ vendidos`);
  }
  if (offer.shopName && offer.shopName !== 'Lojas BR') {
    metaParts.push(offer.shopName);
  }
  const socialProofLine = metaParts.length > 0 ? metaParts.join(' • ') : '';

  const priceBlock: string[] = [];
  if (hasOriginalPrice) {
    priceBlock.push(`De: ~R$ ${formatBRL(offer.originalPrice!)}~`);
  }
  priceBlock.push(
    `Por: *R$ ${formatBRL(offer.price)}*${
      hasDiscount ? ` (-${offer.discountPercent}% OFF)` : ''
    }`
  );
  if (savings >= 5) {
    priceBlock.push(`💰 Economia de *R$ ${formatBRL(savings)}*`);
  }
  if (offer.coupon) {
    priceBlock.push(`🎟️ Cupom: *${offer.coupon.toUpperCase()}*`);
  }

  const cta = pickRandom(CTA_LINES);
  const footer = pickRandom(FOOTERS);

  const sections = [
    header,
    '',
    `*${cleanProductTitle(offer.title)}*`,
    socialProofLine,
    '',
    ...priceBlock,
    '',
    cta,
    offer.affiliateUrl,
    '',
    footer,
  ];

  return sections
    .filter((line, idx, arr) => {
      if (line === '' && (idx === 0 || arr[idx - 1] === '')) return false;
      return true;
    })
    .join('\n')
    .trim();
}

/** Legenda curta, elegante e direta otimizada para Status do WhatsApp */
export function renderStatusCaption(offer: Offer): string {
  const store = STORE_LABELS[offer.store] || offer.store;
  const hasDiscount = offer.discountPercent >= 5;
  const statusHooks = [
    `✨ Destaque ${store}`,
    `⚡ Oferta Selecionada — ${store}`,
    `🏷️ Oportunidade na ${store}`,
  ];

  const lines = [
    `${pickRandom(statusHooks)}${hasDiscount ? ` (-${offer.discountPercent}% OFF)` : ''}`,
    cleanProductTitle(offer.title),
    `Por apenas R$ ${formatBRL(offer.price)}${
      offer.coupon ? ` • Cupom: ${offer.coupon.toUpperCase()}` : ''
    }`,
    `🔗 ${offer.affiliateUrl}`,
  ];

  return lines.join('\n');
}
