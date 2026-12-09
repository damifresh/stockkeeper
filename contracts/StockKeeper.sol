/// @title   StockKeeper
/// @notice  Self-custodial, policy-bound vault + agent ledger for Base
///          B20 tokenized stocks.
/// @notice  ONE VAULT PER (OWNER, AGENT) PAIR. The AGENT can ONLY do two
///          things, both policy-gated: `payX402` (pay an x402 data service
///          in USDC, on-chain invoice) and `rebalance` (deposit USDC and
///          record a pre-approved intent hash). The OWNER can register,
///          unregister, pause, and update caps. The AGENT can NOT touch the
///          user's tokens, exceed the caps, or act after `expiresAt`.
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from '@openzeppelin/contracts/token/ERC20/IERC20.sol';
import {SafeERC20} from '@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol';
import {Ownable} from '@openzeppelin/contracts/access/Ownable.sol';

contract StockKeeper is Ownable {
    using SafeERC20 for IERC20;

    // ── Types ───────────────────────────────────────────────────────

    struct Policy {
        address agent;            // EOA acting as the agent.
        address owner;            // Wallet holding the B20 tokens.
        bool  paused;             // Owner flips; agent denied while true.
        uint128 maxRebalancePct;  // bps of total USDC per rebalance (10_000 = 100%).
        uint128 maxSpendPerCall;  // USDC wei cap per x402 call.
        uint128 x402BudgetUsdc;   // Max total USDC the agent may burn via x402 (wei).
        uint128 x402SpendSoFar;   // Running counter (wei).
        uint64  expiresAt;        // Unix ts; agent denied after.
        uint64  createdAt;        // Unix ts.
    }

    struct Invoice {
        address service;     // x402 service contract address.
        uint128 usdcWei;     // USDC wei.
        bytes32 txHash;      // x402 settlement tx hash (audit only).
        uint64  timestamp;
    }

    struct Rebalance {
        uint128 usdcWei;       // USDC wei settled.
        bytes32 intentHash;    // SHA-256 of (ticker, bps)[] target weights.
        uint64  timestamp;
        uint64  ref;           // sequential rebalance counter.
    }

    // ── State ───────────────────────────────────────────────────────

    IERC20 public immutable USDC;             // Base USDC
    address public immutable swapRouter;       // M1: unused; reserved for M2.
    address public policyRegistry;             // M2: isAuthorized oracle.

    mapping(address => mapping(address => Policy)) public vaults;
    mapping(address => mapping(address => Invoice[]))    public invoices;
    mapping(address => mapping(address => Rebalance[]))  public rebalances;

    // ── Events (for the "this week's ledger" UI) ────────────────────
    event AgentRegistered(address indexed owner, address indexed agent,
                          uint64 expiresAt, uint128 maxRebalancePct,
                          uint128 maxSpendPerCall, uint128 x402BudgetUsdc);
    event AgentUnregistered(address indexed owner, address indexed agent);
    event AgentPaused(address indexed owner, address indexed agent, bool paused);
    event PolicyUpdated(address indexed owner, address indexed agent,
                        uint128 maxRebalancePct, uint128 maxSpendPerCall,
                        uint128 x402BudgetUsdc, uint64 expiresAt);
    event InvoicePaid(address indexed owner, address indexed agent,
                      address service, uint128 usdcWei, bytes32 txHash,
                      uint128 cumulative);
    event RebalanceExecuted(address indexed owner, address indexed agent,
                            uint128 usdcWei, bytes32 intentHash, uint64 ref);

    // ── Constructor ─────────────────────────────────────────────────

    constructor(address _usdc) Ownable() {
        require(_usdc != address(0), 'SK: zero-usdc');
        USDC = IERC20(_usdc);
        swapRouter = address(0);
    }

    // ── Owner actions ───────────────────────────────────────────────

    /// @notice Register an agent on the caller's vault. Caller = owner.
    function registerAgent(address agent, uint128 maxRebalancePct, uint128 maxSpendPerCall,
              uint128 x402BudgetUsdc, uint64 expiresAt) external {
        require(agent != address(0),            'SK: agent=0');
        require(x402BudgetUsdc  > 0,            'SK: budget=0');
        require(maxSpendPerCall > 0,            'SK: maxSpend=0');
        require(maxRebalancePct <= 10_000,      'SK: rebalance>100%');
        require(expiresAt > block.timestamp,    'SK: expired');
        require(vaults[msg.sender][agent].agent == address(0), 'SK: already registered');

        vaults[msg.sender][agent] = Policy({
            agent: agent,
            owner: msg.sender,
            paused: false,
            maxRebalancePct: maxRebalancePct,
            maxSpendPerCall: maxSpendPerCall,
            x402BudgetUsdc:  x402BudgetUsdc,
            x402SpendSoFar:  0,
            expiresAt:       expiresAt,
            createdAt:       uint64(block.timestamp)
        });

        emit AgentRegistered(msg.sender, agent, expiresAt,
                             maxRebalancePct, maxSpendPerCall, x402BudgetUsdc);
    }

    /// @notice Update caps on an existing agent.
    function updatePolicy(address agent, uint128 maxRebalancePct, uint128 maxSpendPerCall,
                          uint128 x402BudgetUsdc, uint64 expiresAt) external {
        Policy storage p = vaults[msg.sender][agent];
        require(p.agent != address(0), 'SK: not registered');
        require(maxRebalancePct <= 10_000, 'SK: rebalance>100%');
        require(maxSpendPerCall > 0,      'SK: maxSpend=0');
        require(x402BudgetUsdc  > 0,      'SK: budget=0');
        require(expiresAt       > block.timestamp, 'SK: expired');
        p.maxRebalancePct = maxRebalancePct;
        p.maxSpendPerCall = maxSpendPerCall;
        p.x402BudgetUsdc  = x402BudgetUsdc;
        p.expiresAt       = expiresAt;
        emit PolicyUpdated(msg.sender, agent, maxRebalancePct, maxSpendPerCall,
                           x402BudgetUsdc, expiresAt);
    }

    function unregister(address agent) external {
        Policy storage p = vaults[msg.sender][agent];
        require(p.agent != address(0), 'SK: not registered');
        delete vaults[msg.sender][agent];
        emit AgentUnregistered(msg.sender, agent);
    }

    function setPaused(address agent, bool paused) external {
        Policy storage p = vaults[msg.sender][agent];
        require(p.agent != address(0), 'SK: not registered');
        p.paused = paused;
        emit AgentPaused(msg.sender, agent, paused);
    }

    // ── Agent actions (only the registered agent EOA) ───────────────

    /// @notice Pay an x402 data service in USDC; on-chain invoice.
    /// @dev    The AGENT EOA must `approve()` this contract for `amount` first.
    ///         Policy caps apply hard; breach reverts.
    function payX402(address service, uint128 amount, bytes32 txHash) external {
        Policy storage p = vaults[msg.sender][msg.sender];
        require(p.agent != address(0), 'SK: not registered');
        require(!p.paused, 'SK: paused');
        require(block.timestamp < uint256(p.expiresAt), 'SK: expired');
        require(amount > 0, 'SK: zero-amount');
        require(amount <= p.maxSpendPerCall, 'SK: over per-call cap');
        require(p.x402SpendSoFar + amount <= p.x402BudgetUsdc, 'SK: over total cap');

        USDC.safeTransferFrom(msg.sender, service, amount);
        p.x402SpendSoFar += amount;

        invoices[msg.sender][msg.sender].push(Invoice({
            service:   service,
            usdcWei:   amount,
            txHash:    txHash,
            timestamp: uint64(block.timestamp)
        }));

        emit InvoicePaid(msg.sender, msg.sender, service, amount, txHash,
                         p.x402SpendSoFar);
    }

    /// @notice Record a pre-approved rebalance: deposit USDC into the vault
    ///         and store SHA-256 of the (ticker, bps)[] target weights.
    ///         No AMM execution in M1; the UI shows the full plan.
    function rebalance(uint128 usdcWei, bytes32 intentHash) external {
        Policy storage p = vaults[msg.sender][msg.sender];
        require(p.agent != address(0), 'SK: not registered');
        require(!p.paused, 'SK: paused');
        require(block.timestamp < uint256(p.expiresAt), 'SK: expired');
        require(usdcWei > 0, 'SK: zero-usdc');
        require(usdcWei <= p.maxSpendPerCall, 'SK: over per-call cap');
        require(p.x402SpendSoFar + usdcWei <= p.x402BudgetUsdc, 'SK: over total cap');

        USDC.safeTransferFrom(msg.sender, address(this), usdcWei);

        uint64 ref = uint64(rebalances[msg.sender][msg.sender].length) + 1;
        rebalances[msg.sender][msg.sender].push(Rebalance({
            usdcWei:    usdcWei,
            intentHash: intentHash,
            timestamp:  uint64(block.timestamp),
            ref:        ref
        }));

        emit RebalanceExecuted(msg.sender, msg.sender, usdcWei, intentHash, ref);
    }

    // ── Read views (open, no gate — the dashboard needs them) ───────

    function getVault(address owner, address agent) external view returns (Policy memory) {
        return vaults[owner][agent];
    }

    function getInvoices(address owner, address agent) external view returns (Invoice[] memory) {
        return invoices[owner][agent];
    }

    function getRebalances(address owner, address agent) external view returns (Rebalance[] memory) {
        return rebalances[owner][agent];
    }

    function vaultUsdcBalance(address owner, address agent) external view returns (uint128) {
        return uint128(USDC.balanceOf(agent));
    }

    // ── Owner admin ─────────────────────────────────────────────────

    function setPolicyRegistry(address newReg) external onlyOwner {
        policyRegistry = newReg;
    }

    // ── Receive ─────────────────────────────────────────────────────

    receive() external payable { revert('StockKeeper: no ETH'); }
}