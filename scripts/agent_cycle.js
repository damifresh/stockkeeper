// Run ONE agent cycle against the live StockKeeper on Base Sepolia:
//   1) payX402 (2 USDC, mock txHash)  → InvoicePaid
//   2) rebalance (1 USDC, deterministic intentHash)  → RebalanceExecuted
//
// Usage: npx hardhat run scripts/agent_cycle.js --network baseSepolia
// Produces evidence/agent-cycle-<ts>.json

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [agent] = await ethers.getSigners();
  const env = Object.fromEntries(
    fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8")
      .split("\n").filter(l => l.includes("=") && !l.startsWith("#"))
      .map(l => [l.split("=")[0], l.split("=").slice(1).join("=")]),
  );
  const skAddr = env.NEXT_PUBLIC_CONTRACT_ADDRESS;
  if (!skAddr || skAddr === "0x0") {
    console.error("Missing NEXT_PUBLIC_CONTRACT_ADDRESS in .env — run scripts/deploy.js first");
    process.exit(1);
  }
  const chainId = (await ethers.provider.getNetwork()).chainId;
  console.log(`Chain ID:        ${chainId}`);
  console.log(`Agent EOA:       ${agent.address}`);
  console.log(`StockKeeper:     ${skAddr}`);

  const SK = await ethers.getContractAt("StockKeeper", skAddr);

  // ── Cycle 1: pay x402 invoice ────────────────────────────────────
  const payAmount = ethers.parseUnits("2", 6); // 2 USDC
  const service = ethers.ZeroAddress === agent.address ? ethers.ZeroAddress : agent.address;
  // For the demo, "service" = the agent's own address (self-settled invoice).
  // This is the mock behaviour: the x402 service contract isn't on-chain yet,
  // so the agent pays itself and records the receipt.
  const mockTxHash = ethers.keccak256(
    ethers.toUtf8Bytes(`x402-demo-${Date.now()}`)
  );
  console.log(`PAY   amount=${ethers.formatUnits(payAmount, 6)} USDC`);
  console.log(`PAY   mockTxHash=${mockTxHash}`);
  const r1 = await SK.connect(agent).payX402(agent.address, payAmount, mockTxHash);
  const w1 = await r1.wait();
  console.log(`PAY   txHash=${r1.hash}`);
  console.log(`PAY   block=${w1.blockNumber} gas=${w1.gasUsed.toString()}`);

  // ── Cycle 2: rebalance ───────────────────────────────────────────
  const rebAmount = ethers.parseUnits("1", 6);
  const intentPayload = JSON.stringify({
    weights: { NVDAc: 5000, AAPLc: 3000, TSLAc: 2000 },
    targetDriftBps: 1000,
  });
  const intentHash = ethers.keccak256(ethers.toUtf8Bytes(intentPayload));
  console.log(`REBAL amount=${ethers.formatUnits(rebAmount, 6)} USDC`);
  console.log(`REBAL intentHash=${intentHash}`);
  const r2 = await SK.connect(agent).rebalance(rebAmount, intentHash);
  const w2 = await r2.wait();
  console.log(`REBAL txHash=${r2.hash}`);
  console.log(`REBAL block=${w2.blockNumber} gas=${w2.gasUsed.toString()}`);

  // ── Verify state ────────────────────────────────────────────────
  const vault = await SK.getVault(agent.address, agent.address);
  console.log(`Vault:  paused=${vault.paused} spendSoFar=${ethers.formatUnits(vault.x402SpendSoFar, 6)} USDC`);
  const invoices = await SK.getInvoices(agent.address, agent.address);
  console.log(`Invoices on-chain: ${invoices.length}`);
  invoices.forEach((inv, i) =>
    console.log(`  [${i}] service=${inv.service} usdc=${ethers.formatUnits(inv.usdcWei, 6)} at=${new Date(Number(inv.timestamp) * 1000).toISOString()}`)
  );
  const rebels = await SK.getRebalances(agent.address, agent.address);
  console.log(`Rebalances on-chain: ${rebels.length}`);
  rebels.forEach((r, i) =>
    console.log(`  [${i}] ref=${r.ref} usdc=${ethers.formatUnits(r.usdcWei, 6)} intent=${r.intentHash.slice(0, 18)}…`)
  );

  // ── Persist evidence ─────────────────────────────────────────────
  const out = {
    ts: new Date().toISOString(),
    chainId: chainId.toString(),
    agent: agent.address,
    contract: skAddr,
    cycles: [
      {
        kind: "payX402",
        amount: ethers.formatUnits(payAmount, 6),
        mockTxHash,
        txHash: r1.hash,
        block: w1.blockNumber,
        gasUsed: w1.gasUsed.toString(),
        effectiveGasPrice: w1.gasPrice?.toString() ?? null,
      },
      {
        kind: "rebalance",
        amount: ethers.formatUnits(rebAmount, 6),
        intentPayload,
        intentHash,
        txHash: r2.hash,
        block: w2.blockNumber,
        gasUsed: w2.gasUsed.toString(),
        effectiveGasPrice: w2.gasPrice?.toString() ?? null,
      },
    ],
    state: {
      paused: vault.paused,
      x402SpendSoFar: ethers.formatUnits(vault.x402SpendSoFar, 6),
      invoices: invoices.map(i => ({
        service: i.service,
        usdc: ethers.formatUnits(i.usdcWei, 6),
        at: new Date(Number(i.timestamp) * 1000).toISOString(),
      })),
      rebalances: rebels.map(r => ({
        ref: r.ref.toString(),
        usdc: ethers.formatUnits(r.usdcWei, 6),
        at: new Date(Number(r.timestamp) * 1000).toISOString(),
        intent: r.intentHash,
      })),
    },
  };
  const p = path.join(__dirname, "..", "evidence", `agent-cycle-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(out, null, 2));
  console.log(`\nEvidence: ${p}`);
}

main().catch(e => { console.error(e); process.exit(1); });