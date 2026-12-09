// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC20} from '@openzeppelin/contracts/token/ERC20/ERC20.sol';

/// @notice Minimal USDC for tests / deploy-to-Sepolia. Call `mockApprove` to
///         pre-approve anyone for infinite.
contract MockUSDC is ERC20 {
    constructor() ERC20("USD Coin", "USDC") {}

    function mint(address to, uint256 amt) external {
        _mint(to, amt);
    }

    function mockApprove(address holder, address spender, uint256 amt) external {
        _approve(holder, spender, amt);
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }
}