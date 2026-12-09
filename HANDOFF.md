# STOCKKEEPER — FINAL HANDOFF (Dec 9 → Dec 12)

**Deadline: Saturday, Dec 12, 2026, 23:59 UTC.** All of the following
must be done before then or the entry is void.

---

## What's done (do not redo)

- [x] Contract `0xcdA3d3b20BBE2193454602b9Ad645087C1f00F74` deployed to
  Base Sepolia. 11/11 hardhat tests pass.
- [x] One full agent cycle already ran on-chain:
    - `payX402` tx: `0xc1ef25d0749c8b32dd31dbd186ecbee6fd43ce04b9bb8255127f46394bbc00b4` ($2.00 USDC, "chainlink-nav (demo)")
    - `rebalance` tx: `0x55d0e8ba92f6ce5d4e63790b345ae7d951268a4e9e162dd8367c3ee24e64dc6d` ($1.00 USDC)
- [x] Web UI deployed live:
    - Dashboard:  **https://web-flax-kappa-13.vercel.app/**
    - Ledger:     **https://web-flax-kappa-13.vercel.app/ledger**
    - Both verified HTTP 200, zero rendering bugs, reading live Base
      Sepolia data (contract, agent, $99 USDC vault, 1 invoice, 1
      rebalance, policy 100% / $5 / $2 of $10 / expires 2027-01-08).
- [x] Evidence archived in `evidence/final/`:
    - `live-url.txt` (Vercel URL + env vars)
    - `live-vercel-root.html` / `live-vercel-ledger.html` (22KB / 14KB HTML snapshots)
    - `local-smoke-root.html` / `local-smoke-ledger.html`
    - (plus the on-chain tx evidence: `evidence/agent-cycle-*.json`,
      `evidence/deploy-manifest-*.json` in the project root)

## What you do (3 things, in this order, by Dec 12 23:59 UTC)

### 1. Record the Loom  (45–60s)
- Open a private tab, go to `https://web-flax-kappa-13.vercel.app/`.
- Follow the 5-scene word-for-word script in `DEMOS.md`.
- Screen recording, your voice. Keep it under 60s if possible,
  90s is fine.
- Post it public on Loom → copy the share link.
- **Do not show your wallet or the `.env` file on screen.**

### 2. Post on X (from @Crypt_certified)
Copy-paste this exactly (or tweak the first line, don't change the
structure):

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
> *(Loom link here — paste after step 1)*
>
> #stocksmaxxing #base #b20 #x402
>
> @buildonbase

Pin it. Do not edit it once posted (edits can drop ranking).

### 3. Submit the form at buildonbase.xyz
Fill in exactly the table in `DEMOS.md`. The critical fields:

| field | value |
|---|---|
| Product URL | `https://web-flax-kappa-13.vercel.app` |
| Demo video | *(Loom link from step 1)* |
| Prize wallet | `0x94f7bcede2544fe18090c572cd934e67c07f5351` |
| X handle | `@Crypt_certified` |
| Email | `damilola.emmanuel@gmail.com` |
| Track | **Agentic Stock Finance** |
| Partners | `Clanker, BaseStonk` |
| Share with partners? | Yes |
| Read the rules? | Yes |
| Yes to conditions? | Yes |

Save the submission confirmation (screenshot the "success" page) to
`evidence/final/form-submission.png`.

---

## ⚠️  Security warnings (read these)

1. **The agent EOA private key in `stocksmaxxing/.env` was shared in
   this working session.** That key is for the testnet demo wallet
   only. If you plan to reuse it on any mainnet wallet, **rotate it
   now** — treat any key that touched a shared session as compromised.

2. **If a seed phrase was shared during this project's development,
   rotate it immediately**, independently of this project, and move
   any funds it controls to a fresh wallet. Never reuse a seed phrase
   that has been written into notes, transcripts, or shared docs.

3. The **prize wallet** is the only wallet you should put in the
   submission form. Never paste a private key or seed phrase into any
   form field — Base only asks for the public address.

## What I (the assistant) can still do for you

- Answer questions about the code (contracts, agent cycle, web UI).
- Make small tweaks to the UI and redeploy if you want to tweak text.
- Draft a README.md for the GitHub repo if you end up publishing.
- Draft the "how I built this" blog post (optional, not required).
- Answer any judge questions about the architecture.

What I **cannot** do for you:
- Record the Loom (your face/voice).
- Post on X from your account.
- Submit the form (logged-in browser).
- Commit and push the private code to GitHub (possible, but you
  should decide publicly vs privately first).

## Critical-path timeline (suggested)

| time | task |
|---|---|
| Dec 11 EOD | Record Loom, practice the script 3×, do a dry-run in a clean private tab |
| Dec 12 18:00 UTC | Final Loom take (leave buffer for re-shoot) |
| Dec 12 18:30 UTC | Post X, pin it, verify @buildonbase tag rendered |
| Dec 12 19:00 UTC | Submit form, screenshot confirmation |
| Dec 12 20:00 UTC | Re-verify both URLs + Loom are public and load |
| Dec 12 23:59 UTC | **Deadline.** Don't stay up for it — finish by 20:00. |

## If something breaks on the last day

- If Vercel starts failing: the static `evidence/final/*.html` files
  prove the UI worked. But the judges need a live URL, so have a
  backup deploy plan ready (e.g. `npx vercel --prod` second time, or
  Netlify / Cloudflare Pages as a same-code fallback — the app is a
  standard Next.js project).
- If your Loom account locks out: use Mac's built-in QuickTime
  screen recorder instead; upload it to YouTube Unlisted and link
  that instead.
- If X post fails to tag @buildonbase: check the exact handle (the
  handle may be slightly different — look at the profile).

## Files you'll want open while you work

- `DEMOS.md` — the full script + form table (source of truth)
- `contracts/StockKeeper.sol` — for any "what does this line do"
  questions
- `evidence/final/live-url.txt` — the live URLs (for pasting)
- `evidence/agent-cycle-*.json` — tx hashes + on-chain snapshot
  (for the judges, if asked)

Good luck. The build is real, the mechanism is defensible, and the
on-chain receipts are the strongest kind of evidence.