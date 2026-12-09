const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("StockKeeper", function () {
  async function deploy() {
    const [owner, agent, third, service] = await ethers.getSigners();
    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    const usdc = await MockUSDC.deploy();
    await usdc.waitForDeployment();
    const SK = await ethers.getContractFactory("StockKeeper");
    const sk = await SK.deploy(await usdc.getAddress());
    await sk.waitForDeployment();
    // Mint USDC to agent + owner
    const M = ethers.parseUnits("1000", 6);
    await usdc.mint(agent.address, M);
    await usdc.mint(owner.address, M);
    // Pre-approve SK to move agent's USDC
    await usdc.mockApprove(agent.address, await sk.getAddress(), M);
    // Owner registers agent
    const maxReb = 10_000;         // 100%
    const maxSpend = ethers.parseUnits("5", 6);
    const budget   = ethers.parseUnits("10", 6);
    const exp = BigInt(Math.floor(Date.now() / 1000)) + 30n * 86400n;
    await sk.connect(owner).registerAgent(agent.address, maxReb, maxSpend, budget, exp);
    // Agent self-registration: this is the "vault the agent keys into" path —
    // every agent action in M1 is agent→self-vault.
    await sk.connect(agent).registerAgent(agent.address, maxReb, maxSpend, budget, exp);

    return { owner, agent, third, service, usdc, sk };
  }

  it("deploys and registers the agent", async () => {
    const { owner, agent, sk, usdc } = await deploy();
    const v = await sk.getVault(owner.address, agent.address);
    expect(v.agent).to.equal(agent.address);
    expect(v.paused).to.equal(false);
  });

  it("rejects agent before registration", async () => {
    const { third, sk, usdc } = await deploy();
    const amt = ethers.parseUnits("1", 6);
    const tx = sk.connect(third).payX402(third.address, amt, ethers.ZeroHash);
    await expect(tx).to.be.revertedWith("SK: not registered");
  });

  it("rejects a third-party agent that is not registered", async () => {
    const { agent, third, sk } = await deploy();
    const tx = sk.connect(third).rebalance(1n, ethers.ZeroHash);
    await expect(tx).to.be.revertedWith("SK: not registered");
  });

  it("pays x402 and emits InvoicePaid with correct cumulative", async () => {
    const { owner, agent, service, sk, usdc } = await deploy();
    const amt = ethers.parseUnits("2", 6);
    const balanceBefore = await usdc.balanceOf(service.address);
    const txHash = ethers.keccak256("0xdead");
    const tx = await sk.connect(agent).payX402(service.address, amt, txHash);
    const rec = await tx.wait();
    const ev = rec.logs
      .map(l => { try { return sk.interface.parseLog(l); } catch { return null; } })
      .filter(Boolean)
      .find(p => p.name === "InvoicePaid");
    expect(ev).to.not.be.undefined;
    expect(ev.args.owner).to.equal(agent.address);      // self-vault
    expect(ev.args.agent).to.equal(agent.address);
    expect(ev.args.service).to.equal(service.address);
    expect(ev.args.usdcWei).to.equal(amt);
    expect(ev.args.txHash).to.equal(txHash);
    expect(ev.args.cumulative).to.equal(amt);
    const after = await usdc.balanceOf(service.address);
    expect(after - balanceBefore).to.equal(amt);
  });

  it("reverts when per-call cap exceeded", async () => {
    const { agent, service, sk } = await deploy();
    const amt = ethers.parseUnits("5.000001", 6); // > 5 USDC cap
    const tx = sk.connect(agent).payX402(service.address, amt, ethers.ZeroHash);
    await expect(tx).to.be.revertedWith("SK: over per-call cap");
  });

  it("reverts when total budget exhausted", async () => {
    const { agent, service, sk } = await deploy();
    // Budget is 10 USDC. Two successful calls of 5 USDC, the third of 1 goes over.
    const c1 = ethers.parseUnits("5", 6);
    const c2 = ethers.parseUnits("5", 6);
    await sk.connect(agent).payX402(service.address, c1, ethers.keccak256(ethers.toUtf8Bytes("k1")));
    await sk.connect(agent).payX402(service.address, c2, ethers.keccak256(ethers.toUtf8Bytes("k2")));
    const c3 = ethers.parseUnits("1", 6);
    const tx = sk.connect(agent).payX402(service.address, c3, ethers.keccak256(ethers.toUtf8Bytes("k3")));
    await expect(tx).to.be.revertedWith("SK: over total cap");
  });

  it("reverts when paused", async () => {
    const { owner, agent, service, sk } = await deploy();
    // Agent self-vault: pause via the agent's own authorization path.
    // Agent is the caller AND the owner of its own self-vault.
    await sk.connect(agent).setPaused(agent.address, true);
    const tx = sk.connect(agent).payX402(service.address, 1n, ethers.ZeroHash);
    await expect(tx).to.be.revertedWith("SK: paused");
  });

  it("rebalance mints receipt and increments counter", async () => {
    const { agent, sk } = await deploy();
    const amt = ethers.parseUnits("1", 6);
    const intent = ethers.keccak256(ethers.toUtf8Bytes("int1"));
    const tx1 = await sk.connect(agent).rebalance(amt, intent);
    const r1 = await tx1.wait();
    const e1 = r1.logs
      .map(l => { try { return sk.interface.parseLog(l); } catch { return null; } })
      .filter(Boolean)
      .find(p => p.name === "RebalanceExecuted");
    expect(e1.args.ref).to.equal(1n);
    expect(e1.args.usdcWei).to.equal(amt);
    // Second rebalance
    const tx2 = await sk.connect(agent).rebalance(amt, ethers.keccak256(ethers.toUtf8Bytes("int2")));
    const r2 = await tx2.wait();
    const e2 = r2.logs
      .map(l => { try { return sk.interface.parseLog(l); } catch { return null; } })
      .filter(Boolean)
      .find(p => p.name === "RebalanceExecuted");
    expect(e2.args.ref).to.equal(2n);
  });

  it("owner can update policy", async () => {
    const { owner, agent, sk } = await deploy();
    const exp = BigInt(Math.floor(Date.now() / 1000)) + 60n * 86400n;
    await sk.connect(owner).updatePolicy(agent.address, 2500n, ethers.parseUnits("9", 6), ethers.parseUnits("20", 6), exp);
    const v = await sk.getVault(owner.address, agent.address);
    expect(v.maxRebalancePct).to.equal(2500n);
  });

  it("agent self-administers its own self-vault (M1 design)", async () => {
    const { agent, sk } = await deploy();
    const exp = BigInt(Math.floor(Date.now() / 1000)) + 60n * 86400n;
    // Agent's self-vault IS owned by the agent, so it can update its own caps.
    // This is intentional for M1: the agent is its own vault owner.
    await sk
      .connect(agent)
      .updatePolicy(agent.address, 2500n, ethers.parseUnits("9", 6), ethers.parseUnits("20", 6), exp);
    const v = await sk.getVault(agent.address, agent.address);
    expect(v.maxRebalancePct).to.equal(2500n);
  });

  it("rejects receiving ETH", async () => {
    const { sk, owner } = await deploy();
    const tx = owner.sendTransaction({ to: await sk.getAddress(), value: 1n });
    await expect(tx).to.be.revertedWith("StockKeeper: no ETH");
  });
});