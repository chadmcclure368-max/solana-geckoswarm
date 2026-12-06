# GeckoSwarm — Autonomous 4-Agent Solana Council & Open MCP Server

> Built from scratch for the **CoinGecko × Superteam "Long Tail" Hackathon on Solana** — Track: **`Long Tail: AI Agents with Coingecko Data`**.

**Live Autonomous Console (Zero LLM Key Required):** https://chadmcclure368-max.github.io/solana-geckoswarm/  
**Data Powered By:** [CoinGecko API](https://www.coingecko.com/en/api) & CoinGecko Onchain DEX Data (GeckoTerminal) + live Solana Mainnet JSON-RPC.

---

## Architecture: 4 Specialized Agents + Hard Deterministic Circuit Breakers

Instead of an unverified chat wrapper, **GeckoSwarm** runs a transparent, deterministic **4-Agent Autonomous Pipeline** with real tool calls, exact millisecond latencies, structured JSON outputs, and code-enforced safety vetoes:

1. **01 · Scout Agent (`coingecko.onchain_scan_solana_pools`):** Scans live Solana DEX pools via CoinGecko Onchain API (GeckoTerminal), ranking candidates by liquidity velocity, orderflow skew (`buys / total`), and 24h momentum.
2. **02 · Sentinel Agent (`solana_rpc.audit_mint_and_guardrails`):** Calls live **Solana Mainnet JSON-RPC (`getAccountInfo` jsonParsed)** + GoPlus Solana + RugCheck to verify `mintAuthority === null`, `freezeAuthority === null`, pool reserve depth, and top-10 holder concentration — issuing an unoverridable **`VETO`** if any Risk Constitution rule fails.
3. **03 · Quant Agent (`quant.multi_venue_kelly_sizer`):** Aggregates multi-venue Solana DEX liquidity depth across all active pools for the mint, computes slippage impact (bps), and sizes the trade via Quarter-Kelly capped strictly by the user's Risk Constitution.
4. **04 · Executor Agent (`executor.synthesize_jupiter_intent`):** Synthesizes a unanimous 4-agent consensus (`APPROVED_EXECUTE` / `HOLD_WATCH` / `VETOED_BY_SENTINEL` / `VETOED_BY_QUANT`), generates a structured **Jupiter v6 Swap Intent JSON** + 1-tap swap deep link, and logs every cycle in a persistent Audit Ledger (`localStorage`), plus an optional **Autonomous Watchdog Loop**.

### Standalone Open-Source Stdio MCP Server (`mcp/geckoswarm-mcp-server.mjs`)
Zero external dependencies — drop directly into **Claude Desktop, Cursor, Windsurf, or Antigravity** to expose 3 live JSON-RPC 2.0 tools:
- `solana_longtail_scan`
- `solana_token_security_audit`
- `solana_council_deliberate`

```bash
npm run mcp:smoke   # Verifies live MCP JSON-RPC tool execution against CoinGecko + Solana Mainnet RPC
```

---

## Verified Live Screenshots (1440×900 Desktop & 390×844 Mobile)

| 01. Autonomous 4-Agent Council & Live Traces | 02. Live MCP JSON-RPC Sandbox |
|---|---|
| ![Agent Council](docs/screenshots/01-agent-council.png) | ![MCP Sandbox](docs/screenshots/02-mcp-sandbox.png) |

| 03. Risk Constitution & Decision Audit Ledger | 04. Mobile 390×844 QA |
|---|---|
| ![Risk Constitution](docs/screenshots/03-risk-constitution.png) | ![Mobile](docs/screenshots/04-mobile-swarm.png) |

---

## How CoinGecko API Is Used
- **CoinGecko Onchain DEX API (`GET /networks/solana/pools?sort=h24_volume_usd_desc` & `GET /networks/solana/tokens/{mint}/pools`)** — supplies real-time Solana pool discovery, multi-venue reserve depth, 24h DEX volume, and buy/sell orderflow for Scout & Quant agents in both the web console and the standalone MCP Server.
- Includes visible **Data powered by CoinGecko API** attribution, live API call telemetry, and an optional in-app Demo/Pro API Key modal.

## How Solana Is Used
- **Direct Solana Mainnet JSON-RPC (`solana-rpc.publicnode.com`)** `getAccountInfo` (`jsonParsed`) verifies live SPL token `mintAuthority` and `freezeAuthority` at the confirmed Mainnet slot inside both Sentinel Agent and the MCP Server, paired with structured **Jupiter v6 Swap Intents** and 1-tap Jupiter execution links.

---

## Setup & Running Locally

```bash
git clone https://github.com/chadmcclure368-max/solana-geckoswarm.git
cd solana-geckoswarm
cp .env.example .env
npm install
npm test            # Deterministic guardrail circuit-breaker unit tests
npm run mcp:smoke   # Live MCP Server verification against CoinGecko & Solana Mainnet RPC
npm run dev
```

## License
MIT © 2026 GeckoSwarm Contributors
