import 'server-only';
import { type MarketplaceFeesResponse } from '@up-skills-hub/shared';
import { serverApi } from '@/lib/api/server';

/** AD11 Fees (FR-ADM-05): the posting fee rules and their latest changes. */
export async function getMarketplaceFees(): Promise<MarketplaceFeesResponse> {
  const { data, error } = await (await serverApi()).GET('/api/admin/settings/fees');
  if (!data) throw new Error(`Could not load the fee settings: ${JSON.stringify(error)}`);
  return data;
}
