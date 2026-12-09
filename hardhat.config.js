// Hardhat config for Stocks Maxxing 2026 entry ("StockKeeper").
// Network: Base mainnet (via Alchemy/QuickNode/Infura RPC) + Base Sepolia.
// Run: `npx hardhat compile && npx hardhat run scripts/deploy.ts --network baseSepolia`.

require("@nomicfoundation/hardhat-toolbox");
const fs = require('fs');

// Load local .env
function loadDotEnv() {
  try {
    const d = fs.readFileSync(__dirname + '/.env', 'utf8');
    for (const line of d.split('\n')) {
      const m = line.match(/^(\w+)=(.*)$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].trim();
    }
  } catch {}
}
loadDotEnv();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    baseSepolia: {
      url: process.env.BASE_SEPOLIA_RPC || 'https://sepolia.base.org',
      accounts: process.env.WALLET_PRIVATE_KEY ? [process.env.WALLET_PRIVATE_KEY] : [],
    },
    base: {
      url: process.env.BASE_RPC || '',
      accounts: process.env.WALLET_PRIVATE_KEY ? [process.env.WALLET_PRIVATE_KEY] : [],
    },
    hardhat: {},
  },
  paths: { sources: 'contracts', tests: 'test', cache: 'cache', artifacts: 'artifacts' },
};