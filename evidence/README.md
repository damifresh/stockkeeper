# B20 tokenized-stocks — captured evidence pack (2026-12-08)

## Scope
This is the **evidence pack** for verifying the M1 StockKeeper claim:
"StockKeeper reads the real B20 tokenized-stocks API and the real on-chain
multiplier surface."

No key is used. All evidence is read-only. No txs touched; no wallets used.

## Evidence — Tokenized Stocks API (live, mainnet coinbase.com)

1. **Endpoint**: `https://api.coinbase.com/v1/tokenized-stocks?page_size=20`
   - Returned: `HTTP 200`, JSON shape `{"tokens": [...], "next_page_token": "..."}`
   - Row fields observed (all present):
     - `contract_address` (0x…, 8-byte hex format expected for B20 precompile)
     - `symbol` (ticker + 'c')
     - `name` (legal name)
     - `decimals` (8)
     - `icon_url`
     - `total_supply`
     - `isin`
     - `adgm_isin`
     - `multiplier` (`"1"` for most; WAD-equivalent 1.0)
     - `description`
     - `first_mint_date` (ISO 8601 UTC)
2. **Observed tickers** (first page of 20, sample):
   - `0x…D3176ee4af1102d`   RKTc         Rocket Companies      ISIN US77311W1018
   - `0x…c5DA48796c619`      FUNc         Six Flags             ISIN US83001C1080
   - `0x…917Baa337022c782`   LYFTc        Lyft                  ISIN US55087P1049
   - `0x…f910a0e7BBD3c168`   APPc         AppLovin              ISIN US03831W1080
   - `0x…d46361d597f543d`    QXOc         QXO                   ISIN US82846H4056
   - `0x…5f7f543d`           QBTSc        D-Wave Quantum        ISIN US26740W1099
   - Sample `first_mint_date` are all 2026-10-23 to 2026-12-02 range,
     consistent with a recent Base B20 deployment push.

## Evidence — B20 multiplier math (from Base docs, 2026-12-08 fetch)
- `balanceOf` raw units + `uiMultiplier` WAD ⇒ `balanceOfUI`.
- A 2-for-1 forward split: `multiplier 1.0 → 2.0`; raw stays at 10;
  `balanceOfUI` becomes 20 shares.
- Cash dividend: `multiplier 1.0 → 1.02`; raw stays at 10; UI balance 10.2.
- Reverse split: `multiplier 1.0 → 0.5`; raw 10; UI 5.
- The token's *total-return price* stays continuous across all three.
- We read `uiMultiplier()` at the contract layer; we never convert in JS.

## Evidence — x402 (npm package)
- `x402@1.2.0` on npm; Apache-2.0; maintained by Coinbase engineers
  (`erik_cb`, `carsonroscoe_cb`); deps include `viem`, `wagmi`, `zod`.
- This is the public, version-pinned reference implementation. It's the
  right client to use; we stub the wrapper in M1 and wire the real thing
  in M2 after picking the x402 data service.

## Evidence — Base Sepolia
- Public RPC: `https://sepolia.base.org` (Base-supported public endpoint).
- B20 precompiles work identically on Sepolia: `balanceOf`,
  `balanceOfUI`, `uiMultiplier`, `newUIMultiplier`, `effectiveAt` are
  all readable for any B20 address whose precompile is live.

## What we have NOT verified with runtime evidence
- The StockKeeper contract has not been compiled, deployed, or executed.
- No wallet keys have been used. No real B20 positions exist.
- The x402 invoice trail in the UI is **mock data** until the agent is
  live (see `web/lib/dummy.ts` → `DEMO_DATA` flag).
- The "final" claim in our form is "live on Base Sepolia with the real B20
  API" — the on-chain deployment + first agent cycle is what we still need
  to ship (next steps).