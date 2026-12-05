# Trivia Remote Cloudflare Relay

This folder deploys a Cloudflare Workers relay for Trivia Remote.

The Windows app still works in local-only mode. This relay is only needed when the phone and laptop cannot reach each other directly, such as phone cellular data or isolated public Wi-Fi.

## What It Uses

- Cloudflare Workers for the public HTTP API.
- Cloudflare Durable Objects for per-session state.
- Existing static remote assets from `../src/public`.
- No database, no VPS, no persistent Node server.
- No WebSockets.

Each trivia session gets its own Durable Object. Sessions expire after 12 hours when touched after expiry.

## Deploy

From the repository root:

```bash
npm run cloudflare:deploy
```

Or directly:

```bash
npx wrangler deploy --config cloudflare/wrangler.toml
```

For local development:

```bash
npm run cloudflare:dev
```

The first deploy will ask the developer to log in to Cloudflare. After deploy, Cloudflare will provide a URL like:

```text
https://trivia-remote-relay.<account>.workers.dev
```

That URL can be pasted into Trivia Remote's **Public relay URL** field before creating a session.

## Custom Domain

The simplest working setup is to use the `workers.dev` URL.

For a branded URL such as:

```text
https://remote.example.com
```

your DNS/web team should attach that hostname to the Worker in Cloudflare. The exact DNS path depends on how the domain is managed. If the domain is not using Cloudflare DNS, the Worker URL can still be used directly while the branded subdomain is sorted out.

## API Shape

The Worker exposes the same relay endpoints expected by the desktop app and phone remote:

```text
GET  /remote
POST /api/sessions
GET  /api/sessions/:id?pin=:pin
POST /api/sessions/:id/remote-seen?pin=:pin
POST /api/sessions/:id/helper-seen?pin=:pin
POST /api/sessions/:id/commands?pin=:pin
GET  /api/sessions/:id/helper?pin=:pin&after=:sequence
GET  /api/health
```

## Sharing With Other Trivia Companies

Do not share a build that is preconfigured with your company relay unless you want other users' traffic on your Cloudflare account.

Share one of these instead:

- Local-only build: works only when phone and laptop are on the same reachable network.
- Generic build: lets them paste their own Cloudflare Worker, Netlify, Render, Railway, or other relay URL.
- Source package: lets them deploy their own Cloudflare relay from this folder.

## Cost Notes

The relay uses short polling. With one host polling about every 1.4 seconds during a 3-hour show, expect roughly 8,000 helper polling requests per show, plus phone status checks and commands.

For 5-9 shows per week, this is still small enough that Cloudflare Workers Free is a reasonable starting point. If usage grows, Workers Paid is the natural next step.
