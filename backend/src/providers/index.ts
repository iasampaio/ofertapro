import { AffiliateCredentials, NicheId, Offer, StoreId } from '../types';
import { searchShopeeOffers } from './shopee';
import { searchLomadeeOffers } from './lomadee';
import { searchOtherStoreOffers } from './otherStores';

export async function searchOffersAcrossStores(
  keyword: string,
  stores: StoreId[],
  credentials: AffiliateCredentials,
  niche: NicheId = 'todos'
): Promise<{ offers: Offer[]; liveStores: StoreId[] }> {
  const selected: StoreId[] =
    stores.length > 0
      ? stores
      : ['shopee', 'lomadee', 'mercadolivre', 'amazon', 'aliexpress'];

  const results = await Promise.all(
    selected.map(async (store) => {
      try {
        if (store === 'shopee') {
          const res = await searchShopeeOffers(keyword, credentials, niche);
          return { store, offers: res.offers, mode: res.mode };
        }
        if (store === 'lomadee') {
          const res = await searchLomadeeOffers(keyword, niche);
          return { store, offers: res.offers, mode: res.mode };
        }
        const res = await searchOtherStoreOffers(store, keyword, credentials, niche);
        return { store, offers: res.offers, mode: res.mode };
      } catch (err) {
        console.warn(`[Providers] Falha na loja ${store}:`, err);
        return { store, offers: [] as Offer[], mode: 'demo' as const };
      }
    })
  );

  // Ordena internamente cada loja por desconto e intercala (round-robin)
  // para que produtos da Lomadee apareçam junto com a Shopee já no topo!
  const buckets = results
    .map((r) => [...r.offers].sort((a, b) => b.discountPercent - a.discountPercent))
    .filter((b) => b.length > 0);

  const offers: Offer[] = [];
  let idx = 0;
  let added = true;
  while (added) {
    added = false;
    for (const bucket of buckets) {
      if (idx < bucket.length) {
        offers.push(bucket[idx]);
        added = true;
      }
    }
    idx += 1;
  }

  const liveStores = results.filter((r) => r.mode === 'live').map((r) => r.store);

  return { offers, liveStores };
}
