/**
 * tools/concordium-mcp-signer/signer.mjs
 *
 * Purpose: Local Testnet smart-contract update signer for compatible MCP transaction
 *     builder JSON.
 * Called by: Loaded by the signer index.html; button handlers validate inputs, prepare and
 *     request wallet approval.
 * Dependencies / behavior: Uses Browser Wallet API helpers and Web SDK ByteArray
 *     serialization to preserve parameter bytes. Enforces Testnet, selected sender and
 *     zero transferred CCD; creates explorer and supported setAgentURI badge links. Does
 *     not establish parameter semantics or transaction finality.
 */

import {
    detectConcordiumProvider
} from "@concordium/browser-wallet-api-helpers";

import {
    AccountTransactionType,
    AccountAddress,
    ContractAddress,
    ReceiveName,
    CcdAmount,
    Energy,
    Parameter,
    serializeSchemaType,
    serializeTypeValue
} from "@concordium/web-sdk";

import {
    tokenAddressToBase58
} from "@concordium/web-sdk/cis2";


// ------------------------------------------------------------
// Configuration
// ------------------------------------------------------------

const TESTNET_GENESIS_HASH =
    "4221332d34e1694168c2a0c0b3fd0f27" +
    "3809612cb13d000d5c2e00e85f50f796";

const MAX_ENERGY = 100000;
const MAX_PARAMETER_BYTES = 65535;

const AGENT_REGISTRY_INDEX = 12802n;
const AGENT_REGISTRY_SUBINDEX = 0n;


// ------------------------------------------------------------
// Application state
// ------------------------------------------------------------

let provider = null;
let prepared = null;
let busy = false;

const ui = {};

for (const id of [
    "connect",
    "wallet",
    "input",
    "validate",
    "preview",
    "confirm",
    "sign",
    "result",
    "resultlinks"
]) {
    ui[id] = document.getElementById(id);
}


// ------------------------------------------------------------
// Helper functions
// ------------------------------------------------------------

function addResultLink(label, url) {
    const p = document.createElement("p");
    const a = document.createElement("a");

    a.textContent = label;
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";

    p.appendChild(a);
    ui.resultlinks.appendChild(p);
}

function requireCondition(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function toBase64(bytes) {
    return btoa(String.fromCharCode(...bytes));
}

function showError(error) {
    ui.result.textContent =
        "ERROR: " + (error?.message ?? String(error));
}

function updateButtons() {
    ui.sign.disabled =
        busy ||
        !provider ||
        !prepared ||
        !ui.confirm.checked;

    ui.connect.disabled = busy;
    ui.validate.disabled = busy;
    ui.input.disabled = busy;
    ui.confirm.disabled = busy;
}

function invalidatePrepared() {
    prepared = null;
    ui.confirm.checked = false;

    ui.preview.textContent =
        "No transaction prepared. Validation required.";

    updateButtons();
}

function getBadgeInfo(transaction) {

    const address = transaction.payload.address;

    const receiveName = ReceiveName.toString(
        transaction.payload.receiveName
    );

    // Recognize the official Testnet Agent Registry.

    if (!ContractAddress.equals(
        address,
        ContractAddress.create(
            AGENT_REGISTRY_INDEX,
            AGENT_REGISTRY_SUBINDEX
        )
    )) {
        return null;
    }

    // Initially support only the tested entrypoint.

    if (receiveName !== "CIS-8004.setAgentURI") {
        return null;
    }

    const hex = transaction.parameterHex;

    // CIS-2 TokenIdU64:
    // 1 byte length + 8 bytes little-endian token ID.

    if (!/^08[0-9a-f]{16}/.test(hex)) {
        return null;
    }

    const tokenIdHex = hex.substring(2, 18);

    const tokenId = BigInt(
        "0x" +
        tokenIdHex.match(/../g).reverse().join("")
    );

    const tokenAddress = tokenAddressToBase58({
        contract: address,
        id: tokenIdHex
    });

    return {
        tokenId: tokenId.toString(),
        tokenAddress
    };
}

function showBadgeInstructions(transaction) {

    const badge = getBadgeInfo(transaction);

    if (!badge) {
        return;
    }

    addResultLink(
        "Check badge via Concordium REST API",
        "https://agent-registry-mcp.concordium.com" +
        "/v1/check-badge/" +
        encodeURIComponent(badge.tokenAddress)
    );
}


// ------------------------------------------------------------
// Wallet connection and network validation
// ------------------------------------------------------------

async function checkNetwork() {
    requireCondition(provider, "Wallet not connected.");

    const chain = await provider.getSelectedChain();

    requireCondition(
        typeof chain === "string",
        "Wallet locked or network unavailable. " +
        "Unlock the Concordium Wallet, reconnect, " +
        "and validate the transaction again."
    );

    requireCondition(
        chain.toLowerCase() === TESTNET_GENESIS_HASH,
        "Wrong blockchain network. Testnet required."
    );

    return chain;
}

async function connectWallet() {
    if (busy) return;

    busy = true;
    invalidatePrepared();

    try {
        if (!provider) {
            provider = await detectConcordiumProvider();

            provider.on(
                "accountChanged",
                invalidatePrepared
            );

            provider.on(
                "accountDisconnected",
                invalidatePrepared
            );

            provider.on(
                "chainChanged",
                invalidatePrepared
            );
        }

        const accounts = await provider.requestAccounts();

        requireCondition(
            accounts.length > 0,
            "No connected wallet accounts."
        );

        const chain = await checkNetwork();

        ui.wallet.textContent =
            "Network: Concordium Testnet\n" +
            "Genesis hash: " + chain + "\n\n" +
            "Connected accounts:\n" +
            accounts.join("\n");

        ui.result.textContent =
            "Wallet connected successfully.";

    } catch (error) {
        ui.wallet.textContent = "Wallet connection failed.";
        showError(error);

    } finally {
        busy = false;
        updateButtons();
    }
}


// ------------------------------------------------------------
// Parse and validate MCP transaction builder result
// ------------------------------------------------------------

function prepareTransaction() {
    invalidatePrepared();

    try {
        const data = JSON.parse(ui.input.value);

        requireCondition(
            data && typeof data === "object" &&
            !Array.isArray(data),
            "Expected a JSON object."
        );

        requireCondition(
            data.network === "testnet",
            "Only Testnet transactions are supported."
        );

        requireCondition(
            typeof data.sender === "string",
            "Missing sender account."
        );

        // Validate account address using the SDK.
        AccountAddress.fromBase58(data.sender);

        const address = data.contract_address;

        requireCondition(
            address &&
            Number.isSafeInteger(address.index) &&
            address.index >= 0 &&
            Number.isSafeInteger(address.subindex) &&
            address.subindex >= 0,
            "Invalid contract address."
        );

        requireCondition(
            typeof data.receive_name === "string" &&
            data.receive_name.includes("."),
            "Invalid receive name."
        );

        requireCondition(
            Number.isSafeInteger(data.suggested_energy) &&
            data.suggested_energy > 0 &&
            data.suggested_energy <= MAX_ENERGY,
            "Invalid or excessive suggested energy."
        );

        requireCondition(
            typeof data.parameter_hex === "string" &&
            /^(?:[0-9a-fA-F]{2})*$/.test(
                data.parameter_hex
            ),
            "Invalid hexadecimal parameter."
        );

        const parameterHex =
            data.parameter_hex.toLowerCase();

        const parameterLength = parameterHex.length / 2;

        requireCondition(
            parameterLength <= MAX_PARAMETER_BYTES,
            "Contract parameter is too large."
        );

        // Version 1 supports zero-CCD updates only.
        requireCondition(
            data.amount === undefined ||
            data.amount === 0 ||
            data.amount === "0",
            "Non-zero CCD transfers are not supported."
        );


        // ----------------------------------------------------
        // Generate ByteArray schema
        // ----------------------------------------------------

        const schemaBytes = serializeSchemaType({
            type: "ByteArray",
            size: parameterLength
        });

        const rawSchema =
            Uint8Array.from(schemaBytes).buffer;

        const schemaBase64 = toBase64(schemaBytes);


        // ----------------------------------------------------
        // Verify byte-for-byte serialization
        // ----------------------------------------------------

        const serialized = serializeTypeValue(
            parameterHex,
            rawSchema
        );

        requireCondition(
            Parameter.toHexString(serialized) === parameterHex,
            "Parameter serialization mismatch."
        );


        // ----------------------------------------------------
        // Construct transaction payload
        // ----------------------------------------------------

        const payload = {
            amount: CcdAmount.zero(),

            address: ContractAddress.create(
                BigInt(address.index),
                BigInt(address.subindex)
            ),

            receiveName: ReceiveName.fromString(
                data.receive_name
            ),

            maxContractExecutionEnergy: Energy.create(
                BigInt(data.suggested_energy)
            )
        };

        prepared = {
            sender: data.sender,
            payload,
            parameterHex,

            schema: {
                type: "parameter",
                value: schemaBase64
            }
        };


        // ----------------------------------------------------
        // Display transaction preview
        // ----------------------------------------------------

        ui.preview.textContent = JSON.stringify({
            network: data.network,
            sender: data.sender,
            transaction_type: "UpdateContract",
            contract_address: data.contract_address,
            receive_name: data.receive_name,
            amount_ccd: 0,
            max_contract_execution_energy:
                data.suggested_energy,
            parameter_length: parameterLength,
            parameter_hex: parameterHex,
            schema_type: "ByteArray",
            schema_base64: schemaBase64,
            serialization_verified: true,

            parameter_json_unverified:
                data.parameter_json ?? null

        }, null, 2);

        ui.result.textContent =
            "Transaction prepared successfully.\n" +
            "Binary parameter serialization verified.\n" +
            "No transaction has been submitted.";

    } catch (error) {
        invalidatePrepared();
        showError(error);
    }

    updateButtons();
}


// ------------------------------------------------------------
// Sign and submit transaction
// ------------------------------------------------------------

async function signAndSend() {
    if (busy || !prepared || !ui.confirm.checked) {
        return;
    }

    const transaction = prepared;

    busy = true;
    ui.resultlinks.replaceChildren();
    updateButtons();

    try {
        // Recheck network immediately before submission.
        await checkNetwork();

        const selectedAccount =
            await provider.getMostRecentlySelectedAccount();

        requireCondition(
            selectedAccount === transaction.sender,
            "Selected wallet account does not match sender."
        );

        requireCondition(
            prepared === transaction,
            "Transaction invalidated. Validate again."
        );

        // Check network once more after account lookup.
        await checkNetwork();

        requireCondition(
            prepared === transaction,
            "Wallet state changed. Validate again."
        );

        ui.result.textContent =
            "Awaiting wallet approval...";

        const txHash = await provider.sendTransaction(
            transaction.sender,
            AccountTransactionType.Update,
            transaction.payload,
            transaction.parameterHex,
            transaction.schema
        );

        ui.result.textContent =
            "Transaction submitted successfully.\n\n" +
            "Transaction hash:\n" +
            txHash +
            "\n\nFinalization and execution success " +
            "must be checked separately.";

        addResultLink(
            "View transaction on CCDExplorer",
            "https://ccdexplorer.io/testnet/transaction/" +
            encodeURIComponent(txHash));

        try {
            showBadgeInstructions(transaction);
        } catch (error) {
            console.warn(
                "Could not generate badge instructions:",
                error
            );
        }

    } catch (error) {
        showError(error);

    } finally {
        busy = false;
        invalidatePrepared();
    }
}


// ------------------------------------------------------------
// Event handlers
// ------------------------------------------------------------

ui.connect.addEventListener("click", connectWallet);

ui.validate.addEventListener(
    "click",
    prepareTransaction
);

ui.input.addEventListener(
    "input",
    invalidatePrepared
);

ui.confirm.addEventListener(
    "change",
    updateButtons
);

ui.sign.addEventListener(
    "click",
    signAndSend
);

updateButtons();
