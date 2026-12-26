// SPDX-License-Identifier: MIT
pragma solidity ^0.8.36;

import { EIP712 } from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import { SignatureChecker } from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import { FxTypes } from "./FxTypes.sol";
import { FxSettlement } from "./FxSettlement.sol";
import { PolicyAuthorizationRegistry } from "./PolicyAuthorizationRegistry.sol";

/// @title Blueballs FX Atomic Router
/// @notice Executes one institution-authorized signed taker intent across signed maker orders atomically.
contract AtomicRouter is EIP712, ReentrancyGuard {
    error ZeroAddress();
    error InvalidIntent();
    error IntentExpired();
    error InvalidTakerSignature();
    error PolicyAuthorizationInvalid();
    error PolicyAuthorizationMismatch();
    error NonceAlreadyUsed();
    error EmptyRoute();
    error WrongAssetPair();
    error RouteMismatch();
    error MaxInputExceeded();
    error MinOutputNotMet();

    event NonceCancelled(address indexed taker, uint256 nonce);
    event RouteExecuted(
        bytes32 indexed intentHash,
        address indexed taker,
        address indexed recipient,
        address inputToken,
        address outputToken,
        uint256 totalInput,
        uint256 totalOutput,
        uint256 fillCount,
        bytes32 policyAuthorizationHash
    );

    bytes32 public constant TAKER_INTENT_TYPEHASH = keccak256(
        "TakerIntent(address taker,address inputToken,address outputToken,uint256 maxInput,uint256 minOutput,address recipient,uint64 deadline,uint256 nonce,bytes32 routeHash,bytes32 policyAuthorizationHash)"
    );

    /// @dev Institution policy authorizes these exact taker constraints before the
    /// taker signs the final TakerIntent containing the resulting authorization hash.
    /// The EIP-712 domain binds the authorization to this router deployment and chain.
    bytes32 public constant POLICY_INTENT_TYPEHASH = keccak256(
        "PolicyIntent(address taker,address inputToken,address outputToken,uint256 maxInput,uint256 minOutput,address recipient,uint64 deadline,uint256 nonce,bytes32 routeHash)"
    );

    FxSettlement public immutable settlement;
    PolicyAuthorizationRegistry public immutable policyRegistry;
    mapping(address taker => mapping(uint256 nonce => bool used)) public usedNonce;

    constructor(FxSettlement settlement_, PolicyAuthorizationRegistry policyRegistry_)
        EIP712("Blueballs FX Router", "1")
    {
        if (address(settlement_) == address(0) || address(policyRegistry_) == address(0)) {
            revert ZeroAddress();
        }
        settlement = settlement_;
        policyRegistry = policyRegistry_;
    }

    function hashTakerIntent(FxTypes.TakerIntent calldata intent) public view returns (bytes32) {
        return _hashTypedDataV4(_hashTakerIntentStruct(intent));
    }

    /// @notice Exact institution-policy authorization hash for this intent's constraints.
    /// @dev Excludes only policyAuthorizationHash itself so policy can authorize first;
    /// the taker subsequently signs the full intent including this returned hash.
    function hashPolicyIntent(FxTypes.TakerIntent calldata intent) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    POLICY_INTENT_TYPEHASH,
                    intent.taker,
                    intent.inputToken,
                    intent.outputToken,
                    intent.maxInput,
                    intent.minOutput,
                    intent.recipient,
                    intent.deadline,
                    intent.nonce,
                    intent.routeHash
                )
            )
        );
    }

    /// @notice Commitment to the exact maker orders and amounts of a route, in order.
    /// @dev Policy and taker both sign this, so whoever submits the transaction cannot
    ///      swap in another maker and keep the difference up to the signed bounds.
    function hashRoute(FxTypes.MakerFill[] calldata fills) public view returns (bytes32) {
        uint256 length = fills.length;
        bytes32[] memory parts = new bytes32[](length * 2);
        for (uint256 i; i < length; ++i) {
            parts[i * 2] = settlement.hashMakerOrder(fills[i].order);
            parts[i * 2 + 1] = bytes32(fills[i].makerSellAmount);
        }
        return keccak256(abi.encodePacked(parts));
    }

    /// @notice Withdraw a signed intent before it executes.
    function cancelNonce(uint256 nonce) external {
        if (usedNonce[msg.sender][nonce]) revert NonceAlreadyUsed();
        usedNonce[msg.sender][nonce] = true;
        emit NonceCancelled(msg.sender, nonce);
    }

    /// @notice Execute a route. Anyone may submit it, but customer and institution authority are both required.
    /// @dev Every external state change rolls back if final max-input/min-output checks fail.
    function execute(
        FxTypes.TakerIntent calldata intent,
        bytes calldata takerSignature,
        FxTypes.MakerFill[] calldata fills
    ) external nonReentrant returns (uint256 totalInput, uint256 totalOutput) {
        _validateIntent(intent);
        if (block.timestamp > intent.deadline) revert IntentExpired();
        if (fills.length == 0) revert EmptyRoute();
        if (usedNonce[intent.taker][intent.nonce]) revert NonceAlreadyUsed();
        if (hashRoute(fills) != intent.routeHash) revert RouteMismatch();

        bytes32 expectedPolicyAuthorizationHash = hashPolicyIntent(intent);
        if (intent.policyAuthorizationHash != expectedPolicyAuthorizationHash) {
            revert PolicyAuthorizationMismatch();
        }
        if (!policyRegistry.isValid(expectedPolicyAuthorizationHash)) {
            revert PolicyAuthorizationInvalid();
        }

        bytes32 intentHash = hashTakerIntent(intent);
        if (!SignatureChecker.isValidSignatureNowCalldata(intent.taker, intentHash, takerSignature))
        {
            revert InvalidTakerSignature();
        }

        // Mark before external calls. A later revert rolls this state back with the entire route.
        usedNonce[intent.taker][intent.nonce] = true;

        uint256 length = fills.length;
        for (uint256 i; i < length; ++i) {
            (uint256 takerPay, uint256 makerOutput) = _settleFill(intent, fills[i], intentHash);
            totalInput += takerPay;
            totalOutput += makerOutput;
            if (totalInput > intent.maxInput) revert MaxInputExceeded();
        }

        if (totalOutput < intent.minOutput) revert MinOutputNotMet();
        _emitRouteExecuted(intent, intentHash, totalInput, totalOutput, length);
    }

    function _settleFill(
        FxTypes.TakerIntent calldata intent,
        FxTypes.MakerFill calldata fill,
        bytes32 intentHash
    ) internal returns (uint256 takerPay, uint256 makerOutput) {
        if (fill.order.sellToken != intent.outputToken || fill.order.buyToken != intent.inputToken)
        {
            revert WrongAssetPair();
        }

        takerPay = settlement.fillMakerOrder(
            fill.order,
            fill.signature,
            fill.makerSellAmount,
            intent.taker,
            intent.recipient,
            intentHash
        );
        makerOutput = fill.makerSellAmount;
    }

    function _emitRouteExecuted(
        FxTypes.TakerIntent calldata intent,
        bytes32 intentHash,
        uint256 totalInput,
        uint256 totalOutput,
        uint256 fillCount
    ) internal {
        emit RouteExecuted(
            intentHash,
            intent.taker,
            intent.recipient,
            intent.inputToken,
            intent.outputToken,
            totalInput,
            totalOutput,
            fillCount,
            intent.policyAuthorizationHash
        );
    }

    function _validateIntent(FxTypes.TakerIntent calldata intent) internal pure {
        if (
            intent.taker == address(0) || intent.inputToken == address(0)
                || intent.outputToken == address(0) || intent.recipient == address(0)
        ) revert ZeroAddress();
        if (
            intent.inputToken == intent.outputToken || intent.maxInput == 0 || intent.minOutput == 0
                || intent.deadline == 0 || intent.routeHash == bytes32(0)
                || intent.policyAuthorizationHash == bytes32(0)
        ) revert InvalidIntent();
    }

    function _hashTakerIntentStruct(FxTypes.TakerIntent calldata intent)
        internal
        pure
        returns (bytes32)
    {
        return keccak256(
            abi.encode(
                TAKER_INTENT_TYPEHASH,
                intent.taker,
                intent.inputToken,
                intent.outputToken,
                intent.maxInput,
                intent.minOutput,
                intent.recipient,
                intent.deadline,
                intent.nonce,
                intent.routeHash,
                intent.policyAuthorizationHash
            )
        );
    }
}
