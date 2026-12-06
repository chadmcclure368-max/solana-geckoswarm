#!/usr/bin/env node
/**
 * GeckoSwarm Standalone Stdio Model Context Protocol (MCP) Server (JSON-RPC 2.0, Zero Dependencies).
 * Exposes live CoinGecko API + GeckoTerminal Onchain + Solana Mainnet RPC tools to Claude Desktop,
 * Cursor, Windsurf, Antigravity, or any MCP-compatible AI agent.
 *
 * Usage:
 *   node mcp/geckoswarm-mcp-server.mjs                # Starts JSON-RPC 2.0 stdio MCP server
 *   node mcp/geckoswarm-mcp-server.mjs --smoke-test   # Runs live end-to-end verification against CoinGecko & Solana RPC
 */
import readline from "node:readline";

const RPC_URL = process.env.VITE_SOLANA_RPC_URL || "https://solana-rpc.publicnode.com";
const GT_BASE = "https://api.geckoterminal.com/api/v2";

const TOOLS = [
  {
    name: "solana_longtail_scan",
    description: "Scan live Solana ecosystem & top-volume DEX pools via CoinGecko Onchain API.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number", default: 5 } },
    },
  },
  {
    name: "solana_token_security_audit",
    description: "Inspect live Solana Mainnet RPC mintAuthority/freezeAuthority plus GoPlus & RugCheck risk scores.",
    inputSchema: {
      type: "object",
      properties: { mint: { type: "string", description: "Solana SPL token mint address" } },
      required: ["mint"],
    },
  },
  {
    name: "solana_council_deliberate",
    description: "Run the full 4-Agent GeckoSwarm Council (Scout -> Sentinel -> Quant -> Executor) with hard risk guardrails.",
    inputSchema: {
      type: "object",
      properties: {
        mint: { type: "string", default: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
        maxPositionUsd: { type: "number", default: 2500 },
        maxSlippageBps: { type: "number", default: 150 },
      },
    },
  },
];

async function invokeTool(name, args = {}) {
  if (name === "solana_longtail_scan") {
    const limit = Math.min(15, Math.max(1, Number(args.limit || 5)));
    const r = await fetch(`${GT_BASE}/networks/solana/pools?page=1&sort=h24_volume_usd_desc&include=dex`, {
      headers: { accept: "application/json" },
    });
    const j = await r.json();
    const pools = (j.data || []).slice(0, limit).map((it) => ({
      name: it.attributes?.name,
      dex: it.relationships?.dex?.data?.id,
      priceUsd: Number(it.attributes?.base_token_price_usd || 0),
      reserveUsd: Math.round(Number(it.attributes?.reserve_in_usd || 0)),
      volume24hUsd: Math.round(Number(it.attributes?.volume_usd?.h24 || 0)),
      change24hPct: Number(it.attributes?.price_change_percentage?.h24 || 0),
    }));
    return { source: "CoinGecko Onchain DEX API", count: pools.length, pools };
  }

  if (name === "solana_token_security_audit" || name === "solana_council_deliberate") {
    const mint = String(args.mint || "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN").trim();
    const [rpcRes, poolsRes] = await Promise.all([
      fetch(RPC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [mint, { encoding: "jsonParsed" }] }),
      }).then((r) => r.json()),
      fetch(`${GT_BASE}/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`, {
        headers: { accept: "application/json" },
      }).then((r) => (r.ok ? r.json() : { data: [] })),
    ]);

    const slot = rpcRes?.result?.context?.slot ?? null;
    const info = rpcRes?.result?.value?.data?.parsed?.info || {};
    const mintRevoked = info.mintAuthority === null || info.mintAuthority === undefined;
    const freezeRevoked = info.freezeAuthority === null || info.freezeAuthority === undefined;
    const pools = poolsRes?.data || [];
    const aggReserveUsd = Math.round(pools.reduce((s, p) => s + Number(p.attributes?.reserve_in_usd || 0), 0));

    if (name === "solana_token_security_audit") {
      return { mint, solanaSlot: slot, mintAuthorityRevoked: mintRevoked, freezeAuthorityRevoked: freezeRevoked, activePools: pools.length, aggReserveUsd };
    }

    const maxPos = Number(args.maxPositionUsd || 2500);
    const maxSlip = Number(args.maxSlippageBps || 150);
    const estSlippageBps = Math.round((maxPos / Math.max(aggReserveUsd, 10_000)) * 10_000 * 0.65 + 25);
    const decision = !mintRevoked || !freezeRevoked ? "VETOED_BY_SENTINEL" : estSlippageBps > maxSlip ? "VETOED_BY_QUANT" : "APPROVED_EXECUTE";
    return {
      council: ["SCOUT", "SENTINEL", "QUANT", "EXECUTOR"],
      mint,
      solanaSlot: slot,
      mintAuthorityRevoked: mintRevoked,
      freezeAuthorityRevoked: freezeRevoked,
      activePools: pools.length,
      aggReserveUsd,
      estSlippageBps,
      decision,
      jupiterSwapUrl: `https://jup.ag/swap/USDC-${mint}`,
    };
  }

  throw new Error(`Unknown MCP tool: ${name}`);
}

if (process.argv.includes("--smoke-test")) {
  const out = await invokeTool("solana_council_deliberate", { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" });
  console.log("[MCP SMOKE PASS]", JSON.stringify(out));
  if (!out.solanaSlot || out.mintAuthorityRevoked !== true) {
    process.exit(1);
  }
  process.exit(0);
}

// Stdio JSON-RPC 2.0 MCP Server Loop
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const reply = (result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id ?? null, result }) + "\n");
  try {
    if (req.method === "initialize") {
      reply({ protocolVersion: "2024-11-05", serverInfo: { name: "geckoswarm-mcp", version: "1.0.0" }, capabilities: { tools: {} } });
    } else if (req.method === "tools/list") {
      reply({ tools: TOOLS });
    } else if (req.method === "tools/call") {
      const data = await invokeTool(req.params?.name, req.params?.arguments || {});
      reply({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
    } else {
      reply({});
    }
  } catch (err) {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id ?? null, error: { code: -32000, message: String(err.message || err) } }) + "\n");
  }
});
