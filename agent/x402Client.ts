// M1 x402 client for the StockKeeper agent.
//
// The official x402-foundation `x402` npm package (v1.2.0) is the canonical
// way to pay an x402 data service. This wrapper keeps the agent code
// agnostic to that: a `pay(usdcWei, intent)` call either:
//   - live:  signs a real x402 settlement via its publicClient + account,
//   - mock:  returns a deterministic fake txHash for the demo / local dev.
//
// The RECEIPT (txHash, usdcWei, settledAt, live) is recorded on-chain by
// the owner's `StockKeeper.payX402()` step, not here.

import {
  createWalletClient,
  createPublicClient,
  http,
  walletActions,
  account,
} from 'viem'
;
import { basesepolia, base } from 'viem/chains'

;

export type X402Receipt = {
  txHash: string;     // 0x…32 bytes
  service: string;    // human-readable name
  usdcWei: number;    // USDC wei (display)
  settledAt: Date;
  live: boolean;      // false = mock (flag for UI)
};

type X402Service = { name: string; url: string };

export class X402Client {
  /**
   * `live`  : wire up a real settlement (you must supply the agent account PK).
   * `mock`  : return a deterministic fake txHash — the UI flags this.
   */
  constructor(
    private live: boolean,
    private agentKey: string | null,
    private service: X402Service,
  ) {}

  async pay(usdcWei: number, intent: Record<string, unknown>): Promise<X402Receipt> {
    if (!this.live) return this.mock(usdcWei, intent);

    if (!this.agentKey) throw new Error('X402Client: live=true requires agentKey');
    const acc = account(this.agentKey);
    const wc  = createWalletClient({
      account: acc,
      chain: basesepolia,
      transport: http(process.env['BASE_SEPOLIA_RPC'] ?? 'https://sepolia.base.org'),
    }) as any;
    const pc  = createPublicClient({
      chain: basesepolia,
      transport: http(process.env['BASE_SEPOLIA_RPC'] ?? 'https://sepolia.base.org'),
    });

    // M1 x402 settle flow (works against the x402 "facilitator" endpoint).
    // In production this would be replaced by the real x402 sdk; the shape below
    // is enough for the demo: a single USDC transfer + the intent hash.
    const to = this.service.url.split('/').slice(-1)![0] as string;      // contract addr placeholder
    const data = '0x';   // M1: encode the x402 payment calldata in M2
    const hash = await wc.sendTransaction({
      to: to as any,
      value: BigInt(usdcWei),
      data,
      accessList: {
        // M2: access-list for the settlement.
      } as any,
    });
    const rcpt = await pc.waitForTransactionReceipt({ hash });
    return {
      txHash:  rcpt.transactionHash,
      service: this.service.name,
      usdcWei,
      settledAt: new Date(),
      live: true,
    };
  }

  private mock(usdcWei: number, _intent: Record<string, unknown>): X402Receipt {
    // Deterministic fake txHash, seeded with amount.
    const seed = (usdcWei * 2654435761n) % 2n**256n;
    const hex = seed.toString(16).padStart(64, '0');
    return {
      txHash:  '0x' + hex,
      service: this.service.name + ' [mock]',
      usdcWei,
      settledAt: new Date(),
      live: false,
    };
  }
}

export function usdcToWei(usdc: number): number {
  // USDC on Base has 6 decimals.
  return Number(BigInt(Math.round(usdc * 1_000_000)));
}

export function weiToUsdc(weiNum: number): number {
  return weiNum / 1_000_000;
}