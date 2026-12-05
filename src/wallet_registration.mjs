/** Alice's registration (TX1) controller for the local demonstration. */
import { REGISTER_PAYLOAD } from "./recovery_protocol.mjs";
import { $, submitData } from "./demo_wallet.mjs";

$("register").addEventListener("click", () => submitData({
    payload: REGISTER_PAYLOAD, kind: "registration", prefix: "registration"
}));
