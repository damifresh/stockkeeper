// M1 on-chain reader for the StockKeeper agent.
//
// Reads the B20 balance of the user's wallet for a given token, the
// B20 multiplier / totalSupplyUI / effectiveAt, and the StockKeeper
// vault state (Policy, Invoices, Rebalances).
//
// Chain IDs: 8453 (Base mainnet) | 84532 (Base Sepolia, M1 demo).

import { createPublicClient, http, parseAbi } from 'viem';
import { base, basesepolia } from 'viem/chains';

export type ChainId = 8453 | 84532;

// B20 asset surface we need.
export const b20AssetAbi = parseAbi([
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function balanceOfUI(address) view returns (uint256)",
  "function uiMultiplier() view returns (uint256)",
  "function newUIMultiplier() view returns (uint256)",
  "function effectiveAt() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function totalSupplyUI() view returns (uint256)",
] as const);

// StockKeeper surface.
export const stockKeeperAbi = parseAbi([
  "function getVault(address owner, address agent) view returns (tuple(address agent, address owner, bool paused, uint128 maxRebalancePct, uint128 maxSpendPerCall, uint128 x402BudgetUsdc, uint128 x402SpendSoFar, uint64 expiresAt, uint64 createdAt))",
  "function getInvoices(address owner, address agent) view returns (tuple(address service, uint128 usdcWei, bytes32 txHash, uint64 timestamp)[])",
  "function getRebalances(address owner, address agent) view returns (tuple(uint128 usdcWei, bytes32 intentHash, uint64 timestamp, uint64 ref)[])",
  "function USDC() view returns (address)",
  "function vaultUsdcBalance(address owner, address agent) view returns (uint128)",
] as const);

export type B20Position = {
  token: string;
  decimals: number;
  raw: bigint;
  ui: bigint;
  multiplierWad: bigint;
  totalSupplyUI: bigint;
  hasPendingMultiplier: boolean;
  pendingMultiplier?: bigint;
  pendingEffectiveAt?: number;
};

export class ChainReader {
  private client: any = null;

  constructor(private chainId: ChainId = 84532) {}

  private url(): string {
    if (this.chainId === 8453)  return process.env['BASE_RPC']            ?? 'https://mainnet.base.org';
    return                          process.env['BASE_SEPOLIA_RPC']        ?? 'https://sepolia.base.org';
  }

  private chain() {
    return this.chainId === 8453 ? base : basesepolia;
  }

  private clientFor(): any {
    if (this.client) return this.client;
    this.client = createPublicClient({ chain: this.chain(), transport: http(this.url()) });
    return this.client;
  }

  /** B20 position for a single token + holder. */
  async readB20Position(token: string, holder: string): Promise<B20Position> {
    const c = this.clientFor();
    const [decimals, raw, ui, mult, pendingMult, effectiveAt, totalSupplyUI, block] =
      await Promise.all([
        c.readContract({ address: token, abi: b20AssetAbi, functionName: 'decimals' }),
        c.readContract({ address: token, abi: b20AssetAbi, functionName: 'balanceOf',     args: [holder] }),
        c.readContract({ address: token, abi: b20AssetAbi, functionName: 'balanceOfUI',   args: [holder] }),
        c.readContract({ address: token, abi: b20AssetAbi, functionName: 'uiMultiplier' }),
        c.readContract({ address: token, abi: b20AssetAbi, functionName: 'newUIMultiplier' }),
        c.readContract({ address: token, abi: b20AssetAbi, functionName: 'effectiveAt' }),
        c.readContract({ address: token, abi: b20AssetAbi, functionName: 'totalSupplyUI' }),
        c.getBlock(),
      ]);

    const ts = block ? Number(block.timestamp) / 1000 : Date.now() / 1000;
    const pending = Number(effectiveAt) > ts;
    return {
      token,
      decimals,
      raw,
      ui,
      multiplierWad: mult,
      totalSupplyUI,
      hasPendingMultiplier: pending,
      pendingMultiplier: pending ? pendingMult : undefined,
      pendingEffectiveAt: pending ? Number(effectiveAt) : undefined,
    };
  }

  /** StockKeeper state for a (owner, agent) vault. Resolves to a 5-tuple. */
  async readVault(stockkeeper: string, owner: string, agent: string) {
    const c = this.clientFor();
    return c.multiCall({
      contracts: [
        { address: stockkeeper, abi: stockKeeperAbi, functionName: 'getVault',          args: [owner, agent] },
        { address: stockkeeper, abi: stockKeeperAbi, functionName: 'getInvoices',       args: [owner, agent] },
        { address: stockkeeper, abi: stockKeeperAbi, functionName: 'getRebalances',     args: [owner, agent] },
        { address: stockkeeper, abi: stockKeeperAbi, functionName: 'USDC' },
        { address: stockkeeper, abi: stockKeeperAbi, functionName: 'vaultUsdcBalance',  args: [owner, agent] },
      ],
    });
  }
}

/** Convenience: parallel B20 position reads for an array of tokens. */
export async function readPositions(
  tokens: string[],
  holder: string,
  chainId: ChainId = 84532,
): Promise<B20Position[]> {
  const c = new ChainReader(chainId);
  return Promise.all(tokens.map(t => c.readB20Position(t, holder)));
}