import {
    ConcordiumGRPCNodeClient,
    credentials
} from "@concordium/web-sdk/nodejs";

export const client = new ConcordiumGRPCNodeClient(
    "grpc.testnet.concordium.com",
    20000,
    credentials.createSsl(),
    { timeout: 15000 }
);