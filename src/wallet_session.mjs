/** Shared, in-memory wallet session for the local Testnet demonstration.
 * The provider is injected so connection and signing guards can be tested offline.
 */
export const TESTNET_GENESIS_HASH =
    "4221332d34e1694168c2a0c0b3fd0f273809612cb13d000d5c2e00e85f50f796";

export function createWalletSession(detectProvider, onChange = () => {}) {
    let provider = null;
    let account = null;
    let busy = false;
    let revision = 0;
    const observed = new WeakSet();
    const state = () => ({ account, busy });
    const notify = (message) => onChange(state(), message);

    function invalidate(message) {
        revision++;
        account = null;
        notify(message);
    }

    function observe(candidate) {
        if (observed.has(candidate)) return;
        for (const event of ["accountChanged", "accountDisconnected", "chainChanged"]) {
            candidate.on(event, () => {
                if (provider === candidate) {
                    invalidate("Wallet account or network changed. Connect again.");
                }
            });
        }
        observed.add(candidate);
    }

    async function checkNetwork(candidate) {
        const chain = await candidate.getSelectedChain();
        if (typeof chain !== "string" || chain.toLowerCase() !== TESTNET_GENESIS_HASH) {
            throw new Error("Unlock the wallet and select Concordium Testnet.");
        }
    }

    function assertUnchanged(candidate, expectedRevision) {
        if (provider !== candidate || revision !== expectedRevision) {
            throw new Error("Wallet state changed. Connect again.");
        }
    }

    async function connect() {
        if (busy) throw new Error("A wallet operation is already in progress.");
        busy = true;
        invalidate("Connecting...");
        try {
            const candidate = await detectProvider();
            provider = candidate;
            observe(candidate);
            // requestAccounts permits explicit wallet-side account selection.
            const accounts = await candidate.requestAccounts();
            const expectedRevision = revision;
            await checkNetwork(candidate);
            const selected = await candidate.getMostRecentlySelectedAccount();
            await checkNetwork(candidate);
            assertUnchanged(candidate, expectedRevision);
            if (!Array.isArray(accounts) || typeof selected !== "string" ||
                !selected || !accounts.includes(selected)) {
                throw new Error("No matching authorized account. Select the intended account in the wallet and reconnect.");
            }
            account = selected;
            notify("Connected to Testnet. Check the displayed account before signing.");
        } catch (error) {
            provider = null;
            invalidate("Not connected.");
            throw error;
        } finally {
            busy = false;
            notify();
        }
    }

    function disconnect() {
        if (busy) throw new Error("Wait for the current wallet operation to finish.");
        // Local disconnect only: Browser Wallet permissions are managed in the extension.
        provider = null;
        invalidate("Disconnected locally. Wallet permissions may still exist.");
    }

    async function submit(send) {
        if (busy) throw new Error("A wallet operation is already in progress.");
        if (!provider || !account) throw new Error("Connect Alice's wallet first.");
        const candidate = provider;
        const sender = account;
        const expectedRevision = revision;
        busy = true;
        notify();
        try {
            try {
                await checkNetwork(candidate);
                const selected = await candidate.getMostRecentlySelectedAccount();
                await checkNetwork(candidate);
                assertUnchanged(candidate, expectedRevision);
                if (selected !== sender) throw new Error("Selected wallet account changed. Connect again.");
            } catch (error) {
                invalidate("Wallet state could not be confirmed. Connect again.");
                throw error;
            }
            // No await between the final state check and invoking the signing request.
            // A later wallet event cannot cancel a request already handed to the extension.
            const txHash = await send(candidate, sender);
            return { txHash, sender };
        } finally {
            busy = false;
            notify();
        }
    }

    return { state, connect, disconnect, submit };
}
