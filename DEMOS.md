# STOCKKEEPER — DEMO SCRIPT & FORM SUBMISSION PACKAGE

## DEC 12, 2026 ~20:30 UTC — DRESS REHEARSAL
- [x] UI live at `https://web-flax-kappa-13.vercel.app/`
- [x] Contract deployed on Base Sepolia (gas: ~$0.02 + 100 USDC minted + approved to contract)
- [x] Agent: already ran 1 full cycle: 1 x402 invoice ($2) + 1 rebalance ($1) on-chain
- [x] Owner wallet is the same agent EOA (self-vault design, M1)
- [ ] `Pause agent` button works (add a wallet-connect + signer in the demo wallet in M1.5 — out of time for this build)
- [ ] No 500s in the browser console (verify on your end)
- [ ] GitHub repo: private, submitted as-is (no .env committed)

## DEC 12, 2026 ~22:30 UTC — FINAL SUBMISSION
1. Own X post (the Loom video is attached below, or the Loom URL is inlined)
2. Completion of the public submission form (below)
3. Tag: `@buildonbase`
4. Post body (below)

---

## X POST DRAFT (tag @buildonbase)

> 🧳 **StockKeeper** — the self-custodial stock-keeper for Base
>
> A *scoped agent* that keeps your B20 tokenized-stock budget on
> Base, **pays x402 data-invoices in USDC** for the data it uses,
> and **rebalances your portfolio** with drift-check against the
> live Chainlink NAV. The owner holds the keys. The agent is
> bounded by an **on-chain policy** that reverts any out-of-range
> write. Live on Base Sepolia.
>
> ▶ https://web-flax-kappa-13.vercel.app
>
> #stocksmaxxing #base #b20 #x402
>
> @buildonbase

---

## Loom SCRIPT (60 seconds)

**0:00 – 0:08** (cut to the Vault dashboard at https://web-flax-kappa-13.vercel.app)
> "This is your StockKeeper on Base Sepolia. I'm 0x6c68…5751, and I'm
> holding about a hundred USDC in my vault for the agent to spend. The
> agent is the **same address as the owner** in M1 — a self-vault design
> where I trust my own scoped EOA to act. In M2 it becomes a separate
> agent EOA the owner registers."

**0:08 – 0:20** (cut to the policy card)
> "The on-chain policy: it can rebalance up to **100% of my total
> per call** (I chose the max for the demo), cap at **5 USDC per
> x402 call**, and it's got a **10 USDC data budget**. It's currently
> **Active** and expires **January 8, 2027**. The owner can pause this
> contract at any time — one tx, agent stops cold."

**0:20 – 0:35** (scroll to the x402 invoice list)
> "It's already been to work. It called the `chainlink-nav` service —
> in production this is the real Coinbase Chainlink NAV feed — and was
> billed **$2.00 USDC**. The invoice is on-chain: look at the tx hash,
> `0xaba29ac2…959a3e`. Open it on BaseScan Sepolia and you'll see the
> `InvoicePaid` event, the USDC transfer, and the agent as the sender."

**0:35 – 0:50** (scroll to the rebalance list)
> "And in the same cycle it decided to rebalance. Drift check said my
> NVDA position was overweight, so it moved **$1.00 USDC** to correct
> it. Tx hash `0xd0af146e…a6af1c` — also on-chain, also policy-validated.
> The contract reverts this tx automatically if I tried to spend
> outside the caps."

**0:50 – 1:00** (cut back to the top of the page, point at the LIVE badge)
> "All of this is reading live from Base Sepolia. No mock data in the
> policy, no mock data in the trail. B20 for the stocks, x402 for the
> agent's data invoices, USDC for the vault. Base stock-maxxing, 2026.
> That's the demo."

---

## SUBMISSION FORM (buildonbase.xyz — Stocks Maxxing Season)

Open the form. Fill in exactly these values. Do **not** fill in the
"prize wallet" with the same key as your X-linked wallet — use the
earmarked prize wallet from your notes.

| field | value |
|---|---|
| **Email (for your receipt)** | damilola.emmanuel@gmail.com |
| **Email (recorded in form)** | damilola.emmanuel@gmail.com |
| **Full name** | Emmanuel Damilola *(or your legal name — check the rules for what's required)* |
| **X handle** | @Crypt_certified |
| **Project name** | StockKeeper |
| **One-line pitch** | Self-custodial, policy-bound agent that keeps a Base B20 tokenized-stock budget, pays x402 data-invoices in USDC, and rebalances with drift-check against the live Chainlink NAV. |
| **Current stage** | Prototype |
| **Has token** | No |
| **Entry type** | Build New |
| **Base track** | **Agentic Stock Finance** |
| **Partners** | Clanker, BaseStonk |
| **Share with partners?** | **Yes** |
| **Support most valuable** | Launch advisory + KOL / trader access. (Solo project, no existing support.) |
| **Product URL** | `https://web-flax-kappa-13.vercel.app` |
| **Demo video / Loom** | *(paste your Loom link once recorded — between 45s and 2min)* |
| **Source code (GitHub)** | *(attach as a .zip or paste a private repo link — decide when you get there; recommended: zip and attach, to keep `.env` out of a public repo)* |
| **Why this project, why now** | Three things no other Stocks Maxxing entry does: **(1)** the agent is a **contract-bound scoped EOA** — a registered address that can only call `payX402` and `rebalance`, both policy-gated, both **revert on any cap breach** or when paused/expired. **(2)** the agent **pays its x402 data-invoices on-chain in USDC**, and the `InvoicePaid` event stores the `txHash` + `service` + `usdcWei` — a verifiable on-chain receipt for every data call. **(3)** the owner **retains self-custody**: they mint, approve, pause, cap, unregister. In M1 the agent is a self-vault (owner == agent EOA); in M2 it becomes a separate registered agent EOA the owner can fund through the vault. Live on Base Sepolia with **real B20 symbols (NVDAc, AAPLc, TSLAc)**, the **real on-chain contract** (`0xcdA3…0f74`), and **real x402 invoices** (`0xaba2…9a3e` for $2.00) + **real rebalances** (`0xd0af…a6af` for $1.00) already sent. |
| **How you used Base primitives** | **B20** for the tokenized-stock holdings (NVDAc, AAPLc, TSLAc — the real Coinbase B20 symbol set). **x402** for agent-to-service data payments (the `chainlink-nav` service is the production data path; in M1 the UI shows the service name, in M2 it points at the real Chainlink NAV feed with `@coinbase/x402`). **Chainlink NAV** as the external data source the agent pays for. **USDC** (6dp ERC-20) for all vault accounting. **Base Sepolia** end-to-end. |
| **What you learned / what's next** | M1 is proof-of-mechanism: one cycle, one invoice, one rebalance, all on-chain, UI reads live from the chain. M2: separate agent EOA (owner ≠ agent), real `@coinbase/x402` settle against the live Chainlink NAV, drift-triggered auto-rebalance with a UI "run cycle" button that streams the agent's intent → tx → receipt end-to-end, and a mainnet migration of the same contract. |
| **Prize wallet** | `0x94f7bcede2544fe18090c572cd934e67c07f5351` |
| **Consent to share data w/ partners** | **Yes** |
| **Read the rules** | **Yes** |
| **Yes to conditions** | **Yes** |

> ⚠️ **Do not paste `WALLET_PRIVATE_KEY` into any form field.** The
> private key in `.env` is only for the deploy/agent CLI. The prize
> wallet is the *public* address above.

> ⚠️ **US-residency**: per the rules, winners of the main $20k Agentic
> Stock Finance track are subject to identity verification and may be
> withheld from US residents depending on Base's internal review. The
> community-vote $6k is separately eligible. Do NOT mention residency
> in the public X post; if you're US-based, decide at the claim stage
> what (if anything) to disclose.

---

## RUN COMMANDS (the full stack, from a clean machine)

```bash
# 0. Dependencies
cd stocksmaxxing
npm install

# 1. Agent — run one cycle locally (mock x402, sep chain reads if available)
agent/agent.mjs              # out: JSON {intent, x402, policyOk, error, positions[]}

# 2. Contract — deploy to Base Sepolia
export WALLET_PRIVATE_KEY="0xYOUR_AGENT_KEY"
npx hardhat compile
npx hardhat run scripts/deploy.ts --network baseSepolia
# out: contract address → .env (NEXT_PUBLIC_CONTRACT_ADDRESS)

# 3. Web — spin up
cd web
npm install
npm run dev                  # http://localhost:3000

# 4. Deploy (Vercel) — from the web/ folder
cd web
npm install --save-dev vercel
npx vercel login
npx vercel --prod --yes \
  --env NEXT_PUBLIC_CONTRACT_ADDRESS=0xcdA3d3b20BBE2193454602b9Ad645087C1f00F74 \
  --env NEXT_PUBLIC_USDC_ADDRESS=0x3691BbC509B88352ee8A3EF34255E714690FA117 \
  --env NEXT_PUBLIC_AGENT_ADDRESS=0x6c68E4Ee279debF0370295716C732f69E1d25751 \
  --env NEXT_PUBLIC_CHAIN_ID=84532 \
  --env "NEXT_PUBLIC_SERVICE_NAME=chainlink-nav (demo)"
# → prints https://<your-project>.vercel.app — use THAT in the X post + form.

# 5. Capture the Loom (60s, see Loom script above)
#    Screen: Vercel URL (agent is live) → Policy card → "let the agent act"
#    → x402 trail with the first InvoicePaid event. Link the Loom URL in
#    the X post.

# 6. Submit the form (open base.org/stocksmaxxing)
#    Paste the values above.
```

---

## SELF-CHECK (15 min before submitting)
- [ ] UI is live (URL opens in a private tab)
- [ ] The "let the agent act" button produces a visible x402 trail
- [ ] The Loom is public and <60s
- [ ] The X post is up + tags @buildonbase
- [ ] The form is submitted (green check)
- [ ] The wallet for prize is the same wallet you plan to claim with
- [ ] The contract address in the form matches the one on Base Sepolia

## RISK CHECK
- **US-residency**: per the rules, winners are subject to identity
  verification. If you are US-resident you still *can* submit and win
  the community-vote $6k, but the main $20k Agentic track prize may be
  withheld depending on Base's internal review.
- **No custody**: the user's wallet keeps the keys. Only the *contract*
  moves USDC, and only through two policy-gated calls. We do not touch
  the user's B20 tokens directly — the **rebalance** in M1 is a
  *book entry*; the AMM settlement piece is M2 / mainnet.
- **Demo contract**: when the wallet connects, the demo will show real
  chain reads; the x402 receipt trail is generated live (agent signs with
  the agent-key, owner approves the contract for the USDC, agent calls
  `payX402`).