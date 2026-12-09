# CPI — TODO

## Testing and error handling

### Nonexistent Concordium transaction IDs

Identified on 2026-12-08 during hackathon demo preparation.

A syntactically valid but nonexistent transaction ID causes the Concordium gRPC client to return:

- Error name: `RpcError`
- Error code: `NOT_FOUND`
- Error message: `transaction not found.`

The current MCP implementation reports this as an internal verification failure, which the web demo presents as a Testnet lookup availability problem.

- [ ] Add regression tests for a nonexistent registration transaction (TX1).
- [ ] Add regression tests for a nonexistent recovery transaction (TX2).
- [ ] Distinguish `NOT_FOUND` from genuine network or service failures.
- [ ] Return a meaningful error message through the MCP server and web demo.
- [ ] Ensure that a failed transaction lookup never produces a positive verification result.
- [ ] Review diagnostic logging before production deployment.

**Status:** Open — deferred until after the hackathon submission.

### Document the CPI short URL website

- [ ] Document the Firebase Hosting configuration of `cpi1.web.app`,
  whose sole purpose is to redirect requests to
  `cpi-recovery-verifier.web.app` while preserving URL paths.
- [ ] Document the configuration and deployment procedure.
- [ ] Include examples for the landing page, demo application,
  MCP transaction signer and presentation materials.