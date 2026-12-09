// Deploy StockKeeper + MockUSDC to Base Sepolia (or Base mainnet when --network base).
// Usage: npx hardhat run scripts/deploy.ts --network baseSepolia
//
// Outputs:
//   SOUL address (the contract)
//   USDC address (MockUSDC on Sepolia / real Base USDC on mainnet)
//   Agent EOA (deployer key)
//
// If MOCK_USDC_MAINNET=real, deploys against real Base USDC at 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
// (Base's canonical USDC). For this hackathon we always deploy a MockUSDC.

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const ME = "0x000000000000000000000000000000000000bEEF"; // placeholder

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) {
    console.error("No deployer signer. Set WALLET_PRIVATE_KEY in .env");
    process.exit(1);
  }
  const address = await deployer.getAddress();
  const bal = await ethers.provider.getBalance(address);
  console.log(`Deployer:        ${address}`);
  console.log(`Deployer ETH:    ${ethers.formatEther(bal)}`);
  if (bal < ethers.parseEther("0.005")) {
    console.error("Deployer has < 0.005 ETH. Top up on Base Sepolia faucet first.");
    process.exit(1);
  }

  // 1) Deploy MockUSDC (6 decimals).
  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const usdc = await MockUSDC.deploy();
  await usdc.waitForDeployment();
  const usdcAddr = await usdc.getAddress();
  console.log(`MockUSDC:        ${usdcAddr}`);

  // 2) Deploy StockKeeper pointing at MockUSDC.
  const SK = await ethers.getContractFactory("StockKeeper");
  const sk = await SK.deploy(usdcAddr);
  await sk.waitForDeployment();
  const skAddr = await sk.getAddress();
  console.log(`StockKeeper:     ${skAddr}`);

  // 3) Mint demo test USDC to deployer (this IS the agent EOA for the demo).
  const DEMO_USDC = ethers.parseUnits("100", 6); // 100 USDC
  await (await usdc.mint(address, DEMO_USDC)).wait();
  console.log(`Demo USDC minted to agent: ${ethers.formatUnits(DEMO_USDC, 6)}`);

  // 4) Approve the contract.
  await (await usdc.approve(skAddr, ethers.MaxUint256)).wait();
  console.log(`Approved SK to move agent's USDC.`);

  // 5) Register self-vault: agent (same EOA) registers itself with M1 caps.
  const now = BigInt(Math.floor(Date.now() / 1000));
  const expiresAt = now + 30n * 86400n;     // 30 days
  const maxReb   = 10_000n;                  // 100%
  const maxSpend = ethers.parseUnits("5", 6); // 5 USDC per call
  const budget   = ethers.parseUnits("10", 6);// 10 USDC total
  const tx = await sk.connect(deployer).registerAgent(address, maxReb, maxSpend, budget, expiresAt);
  await tx.wait();
  console.log(`Self-vault registered (expires: ${new Date(Number(expiresAt) * 1000).toISOString()})`);

  // 6) Persist to .env for the web app.
  const envPath = path.join(__dirname, "..", ".env");
  let env = "";
  try { env = fs.readFileSync(envPath, "utf8"); } catch {}
  const set = (k, v) => {
    if (env.includes(`${k}=`)) env = env.replace(new RegExp(`^${k}=.*$`, "m"), `${k}=${v}`);
    else env = (env.endsWith("\n") || env === "" ? env : env + "\n") + `${k}=${v}\n`;
  };
  set("NEXT_PUBLIC_CONTRACT_ADDRESS", skAddr);
  set("NEXT_PUBLIC_USDC_ADDRESS", usdcAddr);
  set("NEXT_PUBLIC_AGENT_ADDRESS", address);
  fs.writeFileSync(envPath, env);
  console.log(`.env updated with contract + agent addresses.`);

  // 7) Save deployment manifest for evidence pack.
  const manifest = {
    deployedAt: new Date().toISOString(),
    network: process.env.HARDHAT_NETWORK || "hardhat",
    deployer: address,
    mockUsdc: usdcAddr,
    stockKeeper: skAddr,
    deployerEthAtDeploy: ethers.formatEther(bal),
    demoUsdcMinted: ethers.formatUnits(DEMO_USDC, 6),
    caps: {
      maxRebalancePct: "10000 (100%)",
      maxSpendPerCall: "5000000 (5 USDC)",
      x402BudgetUsdc: "10000000 (10 USDC)",
      expiresAt: expiresAt.toString(),
    },
  };
  const manifestPath = path.join(__dirname, "..", "evidence", `deploy-manifest-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`Deployment manifest: ${manifestPath}`);
}

main().catch(e => { console.error(e); process.exit(1); });