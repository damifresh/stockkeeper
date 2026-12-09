// M1 TokenizedStocks API client for the StockKeeper agent.
//
// Pure off-chain reads (no auth) against the public endpoint.
// Docs: https://docs.base.org/sdks/tokenized-stocks/overview
// Verified 2026-12-08: top-level shape is {tokens: Row[], next_page_token?: string}
//
// Row fields (all optional in JSON; decimal quantities arrive as decimal
// strings; missing = service has no data for that token):
//   contract_address        string  (0x…)
//   symbol                  string  e.g. "NVDAc"
//   name                    string  e.g. "NVIDIA Corporation"
//   decimals                number  e.g. 8
//   icon_url                string
//   total_supply            string | number   (token units; normalized by decimals)
//   isin                    string
//   multiplier              string | number   (WAD int-as-string when 1e18; plain 1.0 otherwise)
//   description             string
//   first_mint_date         string (ISO 8601)
//   adgm_isin               string
//   nav_price               string | number   (most recent NAV; omit if not configured)
//   nav_price_updated_at    string (ISO 8601, optional)

import { getAddress, isAddress } from 'viem';

export type TokenizedStockRow = {
  contract_address: string;
  symbol: string;
  name: string;
  decimals: number;
  icon_url?: string;
  total_supply?: string | number;
  isin?: string;
  multiplier?: string | number;
  description?: string;
  first_mint_date?: string;
  adgm_isin?: string;
  nav_price?: string | number;
  nav_price_updated_at?: string;
  paused_features?: number[];
};

export type StockPosition = {
  symbol: string;
  name: string;
  contract: string;
  decimals: number;
  multiplier: number;
  navPrice?: number;
  lastUpdate?: Date;
};

const API_BASE = 'https://api.coinbase.com/v1/tokenized-stocks';

/** Parse the B20 multiplier (WAD int-as-string when != 1, plain number otherwise). */
function parseMultiplier(m: string | number | undefined): number {
  if (m === undefined || m === null || m === '') return 1.0;
  const s = String(m);
  if (s === '1') return 1.0;
  if (s.includes('e')) return Number(s);
  const n = Number(s);
  if (Number.isFinite(n) && n < 1e15) return n; // already decimal
  // WAD: 1e18 == 1.0.
  if (Number.isFinite(n) && n >= 1e18) return n / 1e18;
  return 1.0;
}

/**
 * One page of B20 stocks.
 * @param page_size  up to 500 (default 100).
 */
export async function listTokenizedStocks(params?: {
  page_token?: string;
  page_size?: number;
  include_zero_supply?: boolean;
  ticker?: string;
}): Promise<{ rows: TokenizedStockRow[]; nextPage?: string }> {
  const q = new URLSearchParams();
  if (params?.page_token) q.set('page_token', params.page_token);
  if (params?.page_size)  q.set('page_size',  String(params.page_size));
  if (params?.include_zero_supply !== undefined)
    q.set('include_zero_supply', String(params.include_zero_supply));
  if (params?.ticker) q.set('ticker', params.ticker);
  const qs = q.toString();
  const r = await fetch(`${API_BASE}${qs ? '?' + qs : ''}`,
    { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`tokenized-stocks HTTP ${r.status}: ${await r.text().catch(() => '')}`);
  const j = (await r.json()) as { tokens?: TokenizedStockRow[]; next_page_token?: string };
  return { rows: j.tokens ?? [], nextPage: j.next_page_token };
}

/** Every B20 stock the API returns (up to ~50 pages × 500 = 25k). */
export async function listAllTokenizedStocks(): Promise<TokenizedStockRow[]> {
  const out: TokenizedStockRow[] = [];
  let page_token: string | undefined;
  for (let i = 0; i < 50; i++) {
    const { rows, nextPage } = await listTokenizedStocks({
      page_token, page_size: 500, include_zero_supply: false,
    });
    out.push(...rows);
    if (!nextPage) break;
    page_token = nextPage;
  }
  return out;
}

/** A single token's metadata. Returns null on 404. */
export async function getMetadataByTicker(ticker: string): Promise<TokenizedStockRow | null> {
  const r = await fetch(`${API_BASE}/${ticker}`, { headers: { accept: 'application/json' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`metadata HTTP ${r.status}: ${await r.text().catch(() => '')}`);
  return (await r.json()) as TokenizedStockRow;
}

/** Protocol contract addresses for a chain (from /chains). */
export async function getProtocolContracts(): Promise<any> {
  const r = await fetch(`${API_BASE}/chains`, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`chains HTTP ${r.status}: ${await r.text().catch(() => '')}`);
  return await r.json();
}

/** Normalize an API row into a displayable StockPosition. */
export function normalizeRow(row: TokenizedStockRow): StockPosition {
  return {
    symbol:    row.symbol,
    name:      row.name,
    contract:  isAddress(row.contract_address) ? getAddress(row.contract_address) : row.contract_address,
    decimals:  row.decimals,
    multiplier: parseMultiplier(row.multiplier),
    navPrice:  row.nav_price !== undefined ? Number(row.nav_price) : undefined,
    lastUpdate: row.nav_price_updated_at ? new Date(row.nav_price_updated_at) : undefined,
  };
}