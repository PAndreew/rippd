# BoarGames VPS

Node 22.21+ with built-in SQLite. Run `npm ci`, `npm test`, `npm run build`, then `npm start` for http://127.0.0.1:8183. Vite dev and static-only hosts do not provide accounts. The game pages still work without the API.

## Vercel frontend, VPS SQLite — no custom domain

The browser only uses `https://boargames-gamma.vercel.app/api/*`. `vercel.json` sends these requests to `api/bridge.js`, which forwards allowlisted requests to an HTTPS tunnel. Cookies belong to the Vercel origin. No database or authenticator key goes to Vercel. The VPS checks a separate proxy key and serves no files through that listener.

1. Run the existing server as `beezy-endodraft` with `VERCEL_API_SOCKET` pointing to an absolute `api.sock` path in a dedicated `0700` directory (currently `~/.local/share/boargames-funnel/`). `curl --unix-socket "$HOME/.local/share/boargames-funnel/api.sock" -i http://localhost/api/me` should return 404 without the proxy key. After an unclean shutdown, remove a stale socket only after confirming the old API process is stopped.
2. Follow the isolated Docker instructions below to expose that socket. Do not use the host's `tailscale` CLI for any Funnel command.
3. Set two **Production** server variables in the Vercel project: `BOARGAMES_API_URL` to the HTTPS origin printed by the container (no port if using 443) and `BOARGAMES_PROXY_KEY` to the 64-character value from `~/.local/share/boargames/proxy-key` on the VPS. Mark the latter sensitive. Never use a `VITE_` prefix, paste the key into chat, or commit it. The separate file named `key` must stay on the VPS.
4. Deploy the changes through GitHub main (or redeploy after changing variables). Verify `https://boargames-gamma.vercel.app/api/me` returns JSON rather than 404/503, then test enrollment and a completed game. If the bridge is not configured, games still run as guests.
5. For Google, authorize `https://boargames-gamma.vercel.app` as the JavaScript origin in Google Cloud, and set `GOOGLE_CLIENT_ID` in the VPS server environment. The tunnel URL is **not** a Google login origin.

## Isolated Docker Funnel

Run this from the repository as a Docker admin. The command uses the service account's numerical UID/GID and home directory, not the admin's home.

```sh
export BOAR_UID=$(id -u beezy-endodraft) BOAR_GID=$(id -g beezy-endodraft)
export BOAR_SOCKET_DIR=/var/lib/beezy-endodraft/.local/share/boargames-funnel
boar() { sudo --preserve-env=BOAR_UID,BOAR_GID,BOAR_SOCKET_DIR docker compose -f compose.funnel.yml "$@"; }
boar up -d
boar exec tailscale tailscale up --hostname=boargames-funnel --accept-dns=false --accept-routes=false
```

Open the login URL from the last command if prompted. Check `boar exec tailscale tailscale status` and confirm the local node is **boargames-funnel**, not the VPS node. Approve only that device for Funnel in the tailnet policy (the `funnel` node attribute can be scoped to a dedicated device tag). Do not grant the new device access to private services unless needed; it only needs Funnel. Then run:

```sh
boar exec tailscale tailscale funnel --bg --https=443 http://127.0.0.1:18183
boar exec tailscale tailscale funnel status
```

The URL it prints is the Vercel upstream. Unauthenticated requests to that URL should get 404. The Docker stack publishes no ports and does not share the VPS network namespace, Tailscale daemon/socket, or Tailscale state. The relay sees only the dedicated Unix socket directory, not the database or keys. `boar down` stops only this stack; omit `-v` or the separate identity will be lost. Pin the container image versions/digests for a reproducible installation.

## Private VPS deployment

The VPS runs `ORIGIN=http://100.114.84.17:8183 VERCEL_API_SOCKET="$HOME/.local/share/boargames-funnel/api.sock" node server.js` in the project directory as `beezy-endodraft`, bound to the Tailscale address only. The tailnet encrypts transport, but the browser sees HTTP: no Secure cookie flag, and other services on the same host can receive cookies on matching paths. Do not expose this listener to the public internet. The current background process is not a boot service; its PID and log are under `~/.local/share/boargames/`. Use a service manager for automatic restart.

`DATA_DIR` defaults to `~/.local/share/boargames/` outside the web root. Back up `games.sqlite` using SQLite's online backup API (or stop the server and copy the database including any WAL). Back up `key` separately and securely; it decrypts authenticator secrets. Never commit either. Pending five-minute challenges are lost on restart; users, sessions and scores persist. The app uses scrypt, six-digit TOTP, a rotating single-use recovery code and seven-day HttpOnly sessions. Email is a login identifier, not verified by mail; no password reset service is configured.

## Alternative only: standalone HTTPS site without Vercel

1. Configure a trusted HTTPS reverse proxy on a domain you control. Forward the original Host and replace X-Forwarded-For with the client IP. Proxy to `127.0.0.1:8183` only. Do not run two app instances sharing the data directory.
2. In Google Cloud create a Web application OAuth client, set its authorized JavaScript origin to the exact HTTPS origin, and configure the consent audience. No client secret is needed for Google Identity Services ID tokens.
3. Restart the Node app with `BIND=127.0.0.1 PORT=8183 ORIGIN=https://games.example.com GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID npm start`, substituting the actual origin and ID. Test Google sign-in and TOTP enrollment. Google subjects and password identities are separate; matching email addresses never auto-link.

## Playing

Guest play needs no setup. Sign in in the lobby before starting a new game to rank Player 1; other seats stay local. Sign out for guest-only play on a shared device. Runs expire after 24 hours or on logout. The server validates divisions, ranges, session ownership and one-time submission, but does not replay the simulation. These boards are intended for friendly play, not cheat-proof competition.

- Pharaoh: highest points, then cards found per deck length and player count.
- Potholes: fastest time per stage, then fewest hits, with vehicle and player count.
- Snakez (API game key: `afterglow`): total matches won, then total rounds won, grouped by speed and player count. Includes completed losses in the match count.
