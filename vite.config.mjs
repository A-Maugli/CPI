/**
 * vite.config.mjs
 *
 * Purpose: Vite configuration for the local browser demonstration and local signer.
 * Called by: Loaded by Vite (npm run dev or the signer launch command).
 * Dependencies / behavior: Binds to loopback with default port 5173 and proxies /api to
 *     the Node API on port 3001. The signer may override the port to 5174.
 */


import { defineConfig } from "vite";

export default defineConfig({
    publicDir: false,
    server: {
        host: "127.0.0.1",
        port: 5173,
        strictPort: true,
        proxy: {
            "/api": {
                target: "http://127.0.0.1:3001",
                changeOrigin: true
            }
        }
    }
});
