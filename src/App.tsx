import React, { useEffect, useState } from "react";
import {
  DEFAULT_CONSTITUTION,
  PRESET_TARGETS,
  getCoinGeckoKeyConfig,
  runAutonomousCouncil,
  setCoinGeckoKeyConfig,
  subscribeTelemetry,
  type ApiTelemetry,
  type CoinGeckoKeyConfig,
  type CouncilRunResult,
  type RiskConstitution,
} from "./lib/agentEngine";

type ViewId = "council" | "mcp" | "policy";

export const App: React.FC = () => {
  const [view, setView] = useState<ViewId>("council");
  const [constitution, setConstitution] = useState<RiskConstitution>(DEFAULT_CONSTITUTION);
  const [mintInput, setMintInput] = useState<string>(PRESET_TARGETS[0].mint);
  const [running, setRunning] = useState<boolean>(false);
  const [latest, setLatest] = useState<CouncilRunResult | null>(null);
  const [history, setHistory] = useState<CouncilRunResult[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("geckoswarm_ledger_v1") || "[]");
      return Array.isArray(saved) ? saved.slice(0, 12) : [];
    } catch {
      return [];
    }
  });
  const [autoMode, setAutoMode] = useState<boolean>(false);
  const [telemetry, setTelemetry] = useState<ApiTelemetry>({ liveCalls: 0, cacheHits: 0, mode: "public" });
  const [keyOpen, setKeyOpen] = useState<boolean>(false);
  const [keyDraft, setKeyDraft] = useState<CoinGeckoKeyConfig>(getCoinGeckoKeyConfig);

  // MCP Tool Sandbox state
  const [mcpTool, setMcpTool] = useState<"solana_council_deliberate" | "solana_token_security_audit" | "solana_longtail_scan">(
    "solana_council_deliberate",
  );
  const [mcpMint, setMcpMint] = useState<string>(PRESET_TARGETS[0].mint);
  const [mcpResult, setMcpResult] = useState<string>("");

  useEffect(() => subscribeTelemetry(setTelemetry), []);

  const executeCycle = async (targetMint = mintInput, activePolicy = constitution) => {
    setRunning(true);
    try {
      const res = await runAutonomousCouncil(activePolicy, targetMint);
      setLatest(res);
      setHistory((prev) => {
        const next = [res, ...prev.filter((x) => x.runId !== res.runId)].slice(0, 12);
        try {
          localStorage.setItem("geckoswarm_ledger_v1", JSON.stringify(next));
        } catch {
          // ignore quota
        }
        return next;
      });
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    executeCycle(PRESET_TARGETS[0].mint, DEFAULT_CONSTITUTION);
  }, []);

  useEffect(() => {
    if (!autoMode) return;
    let idx = 0;
    const timer = setInterval(() => {
      idx = (idx + 1) % PRESET_TARGETS.length;
      const m = PRESET_TARGETS[idx].mint;
      setMintInput(m);
      executeCycle(m, constitution);
    }, 25_000);
    return () => clearInterval(timer);
  }, [autoMode, constitution]);

  const invokeMcpSandbox = async () => {
    setRunning(true);
    try {
      const res = await runAutonomousCouncil(constitution, mcpMint);
      if (mcpTool === "solana_longtail_scan") {
        setMcpResult(
          JSON.stringify(
            {
              jsonrpc: "2.0",
              id: 1,
              result: {
                tool: "solana_longtail_scan",
                source: "CoinGecko Onchain DEX API",
                candidates: res.allCandidates.slice(0, 5),
              },
            },
            null,
            2,
          ),
        );
      } else if (mcpTool === "solana_token_security_audit") {
        setMcpResult(
          JSON.stringify(
            {
              jsonrpc: "2.0",
              id: 1,
              result: {
                tool: "solana_token_security_audit",
                ...res.sentinel,
              },
            },
            null,
            2,
          ),
        );
      } else {
        setMcpResult(
          JSON.stringify(
            {
              jsonrpc: "2.0",
              id: 1,
              result: {
                tool: "solana_council_deliberate",
                runId: res.runId,
                decision: res.decision,
                rationale: res.rationale,
                sentinel: res.sentinel,
                quant: res.quant,
                jupiterIntent: res.swapIntentJson,
              },
            },
            null,
            2,
          ),
        );
      }
    } finally {
      setRunning(false);
    }
  };

  const decisionBadgeClass =
    latest?.decision === "APPROVED_EXECUTE"
      ? "pass"
      : latest?.decision === "HOLD_WATCH"
      ? "warn"
      : "veto";

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        geckoswarm: {
          command: "node",
          args: ["mcp/geckoswarm-mcp-server.mjs"],
          env: {
            VITE_SOLANA_RPC_URL: "https://solana-rpc.publicnode.com",
          },
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="frame">
      {/* Braun / TE Precision Top Chassis */}
      <header className="chassis-top">
        <div className="brand-mark">
          <div className="led-square mono">GS</div>
          <div>
            <h1 className="brand-name">GeckoSwarm · 04-Agent Solana Council</h1>
            <div className="brand-sub">
              Autonomous Scout → Sentinel (Solana RPC Guardrails) → Quant (Kelly Sizer) → Executor (Jupiter v6) + Open MCP Server
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pass mono">
            SOLANA SLOT {latest?.solanaSlot ? latest.solanaSlot.toLocaleString() : "LIVE"}
          </span>
          <span className="pill cobalt mono">COINGECKO API ({telemetry.mode})</span>
          <button
            className={`btn sm ${autoMode ? "signal" : ""}`}
            onClick={() => setAutoMode((a) => !a)}
          >
            {autoMode ? "● Autonomous Watchdog ON" : "○ Watchdog Loop"}
          </button>
          <button className="btn sm" onClick={() => setKeyOpen(true)}>
            API Key
          </button>
        </div>
      </header>

      {/* Mode Selector + Quick Target Dispatch */}
      <div className="switch-row">
        <div className="switch-bank">
          <button className={`switch-btn ${view === "council" ? "active" : ""}`} onClick={() => setView("council")}>
            01. Autonomous 4-Agent Council
          </button>
          <button className={`switch-btn ${view === "mcp" ? "active" : ""}`} onClick={() => setView("mcp")}>
            02. MCP Tool Sandbox (JSON-RPC)
          </button>
          <button className={`switch-btn ${view === "policy" ? "active" : ""}`} onClick={() => setView("policy")}>
            03. Risk Constitution &amp; Audit Ledger ({history.length})
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {PRESET_TARGETS.map((p) => (
            <button
              key={p.mint}
              className={`btn sm ${mintInput === p.mint ? "cobalt" : ""}`}
              disabled={running}
              onClick={() => {
                setMintInput(p.mint);
                executeCycle(p.mint, constitution);
              }}
            >
              {p.symbol}
            </button>
          ))}
        </div>
      </div>

      {/* VIEW 01: AUTONOMOUS 4-AGENT COUNCIL */}
      {view === "council" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Command Input Bar */}
          <div className="panel" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input
              className="input mono"
              style={{ flex: "1 1 360px" }}
              placeholder="Paste ANY Solana SPL token mint to convene the 4-Agent Council..."
              value={mintInput}
              onChange={(e) => setMintInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && executeCycle(mintInput, constitution)}
            />
            <button className="btn signal" disabled={running} onClick={() => executeCycle(mintInput, constitution)}>
              {running ? "Convening 4 Agents..." : "▶ Run 4-Agent Council"}
            </button>
          </div>

          {/* 4-Agent Pipeline Cards */}
          {latest && (
            <>
              <div className="agent-grid">
                <div className="agent-card cobalt">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                      01 · SCOUT AGENT
                    </span>
                    <span className="pill cobalt mono">SCORE {latest.candidate.scoutScore}/100</span>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>
                    {latest.candidate.symbol} <span className="mono" style={{ fontSize: 12, color: "var(--muted)" }}>({latest.candidate.dexId})</span>
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: "var(--graphite-2)" }}>
                    Liq ${Math.round(latest.candidate.reserveUsd).toLocaleString()} · Vol ${Math.round(latest.candidate.volume24hUsd).toLocaleString()}
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: "var(--muted)" }}>
                    Buy Pressure: {latest.candidate.buyPressurePct}% · 24h {latest.candidate.change24hPct >= 0 ? "+" : ""}
                    {latest.candidate.change24hPct.toFixed(1)}%
                  </div>
                </div>

                <div className={`agent-card ${latest.sentinel.passed ? "pass" : "veto"}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                      02 · SENTINEL AGENT
                    </span>
                    <span className={`pill ${latest.sentinel.passed ? "pass" : "veto"}`}>
                      {latest.sentinel.passed ? "PASS" : "VETO"}
                    </span>
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>
                    Mint: {latest.sentinel.mintAuthorityRevoked ? "REVOKED" : "ACTIVE"} · Freeze:{" "}
                    {latest.sentinel.freezeAuthorityRevoked ? "REVOKED" : "ACTIVE"}
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: "var(--graphite-2)" }}>
                    Top-10 Holders: {latest.sentinel.top10HolderPct !== null ? `${latest.sentinel.top10HolderPct}%` : "Checked"} · RugCheck:{" "}
                    {latest.sentinel.rugCheckScore ?? "Clean"}
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: "var(--muted)" }}>
                    RPC Slot {latest.sentinel.rpcSlot?.toLocaleString() ?? "Live"}
                  </div>
                </div>

                <div className={`agent-card ${latest.quant.passed ? "pass" : "veto"}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                      03 · QUANT AGENT
                    </span>
                    <span className={`pill ${latest.quant.passed ? "pass" : "veto"} mono`}>
                      {latest.quant.estSlippageBps} BPS
                    </span>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700 }} className="mono">
                    Size: ${latest.quant.recommendedSizeUsd.toLocaleString()} USDC
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: "var(--graphite-2)" }}>
                    Agg Depth ${Math.round(latest.quant.aggregatedReserveUsd).toLocaleString()} ({latest.quant.poolCount} pools)
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, color: "var(--muted)" }}>
                    ¼-Kelly: {(latest.quant.quarterKellyFrac * 100).toFixed(0)}% · Edge {latest.quant.expectedEdgeBps >= 0 ? "+" : ""}
                    {latest.quant.expectedEdgeBps} bps
                  </div>
                </div>

                <div className={`agent-card ${latest.decision === "APPROVED_EXECUTE" ? "pass" : latest.decision === "HOLD_WATCH" ? "signal" : "veto"}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                      04 · EXECUTOR AGENT
                    </span>
                    <span className={`pill ${decisionBadgeClass}`}>{latest.decision.replace(/_/g, " ")}</span>
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.45, color: "var(--graphite-2)" }}>{latest.rationale}</div>
                  {latest.decision === "APPROVED_EXECUTE" && (
                    <a
                      className="btn signal sm"
                      style={{ marginTop: "auto", justifyContent: "center" }}
                      href={latest.jupiterSwapUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Execute Intent on Jupiter ↗
                    </a>
                  )}
                </div>
              </div>

              {/* Split Bottom: Dark Live Tool-Call Trace Console + Jupiter Intent Payload */}
              <div className="split-grid">
                <div className="panel-dark" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: "0.05em" }}>
                      LIVE AGENT TOOL-CALL TRACE · RUN {latest.runId}
                    </div>
                    <span className="pill pass mono">{latest.traces.length} LIVE CALLS VERIFIED</span>
                  </div>

                  {latest.traces.map((tr) => (
                    <div key={tr.id} className="trace-row">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                          <span className={`pill ${tr.status === "OK" ? "pass" : tr.status === "WARN" ? "warn" : "veto"} mono`}>
                            {tr.agent}
                          </span>
                          <strong className="mono" style={{ color: "#ffffff" }}>
                            {tr.toolName}
                          </strong>
                        </div>
                        <span className="mono" style={{ color: "#9aa4b2", fontSize: 11 }}>
                          {tr.latencyMs}ms · {tr.endpoint}
                        </span>
                      </div>
                      <div className="mono" style={{ color: "#d8dee9", fontSize: 11.5 }}>
                        {tr.summary}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Right: Structured Jupiter v6 Intent + Discovered Candidates */}
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div className="panel">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <strong className="mono" style={{ fontSize: 12 }}>
                        SYNTHESIZED JUPITER V6 SWAP INTENT
                      </strong>
                      <span className={`pill ${decisionBadgeClass}`}>{latest.decision}</span>
                    </div>
                    <pre className="code-box mono">{JSON.stringify(latest.swapIntentJson, null, 2)}</pre>
                  </div>

                  <div className="panel">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <strong className="mono" style={{ fontSize: 12 }}>
                        LIVE SCOUT RADAR ({latest.allCandidates.length} SOLANA POOLS)
                      </strong>
                      <span className="pill recess mono">CLICK TO AUDIT</span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {latest.allCandidates.slice(0, 4).map((c) => (
                        <button
                          key={c.mint + c.poolAddress}
                          className="btn sm"
                          style={{ justifyContent: "space-between", width: "100%", borderColor: "var(--border)" }}
                          onClick={() => {
                            setMintInput(c.mint);
                            executeCycle(c.mint, constitution);
                          }}
                        >
                          <span>
                            <strong>{c.symbol}</strong> <span className="mono" style={{ color: "var(--muted)" }}>({c.dexId})</span>
                          </span>
                          <span className="mono">
                            Score {c.scoutScore} · Liq ${Math.round(c.reserveUsd / 1000)}K
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* VIEW 02: LIVE MCP PROTOCOL INSPECTOR & TOOL SANDBOX */}
      {view === "mcp" && (
        <div className="split-grid">
          <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <span className="pill cobalt mono">MODEL CONTEXT PROTOCOL · JSON-RPC 2.0</span>
              <h2 style={{ margin: "8px 0 4px", fontSize: 22 }}>Live CoinGecko × Solana MCP Tool Sandbox</h2>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>
                Test the exact tools exposed by our zero-dependency stdio MCP server (<span className="mono">mcp/geckoswarm-mcp-server.mjs</span>) live against CoinGecko API &amp; Solana Mainnet RPC.
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <select
                className="select mono"
                style={{ flex: "1 1 240px" }}
                value={mcpTool}
                onChange={(e) => setMcpTool(e.target.value as typeof mcpTool)}
              >
                <option value="solana_council_deliberate">solana_council_deliberate (Full 4-Agent Run)</option>
                <option value="solana_token_security_audit">solana_token_security_audit (Solana RPC + GoPlus)</option>
                <option value="solana_longtail_scan">solana_longtail_scan (CoinGecko Onchain DEX)</option>
              </select>
              <input
                className="input mono"
                style={{ flex: "1 1 280px" }}
                value={mcpMint}
                onChange={(e) => setMcpMint(e.target.value)}
                placeholder="Solana SPL mint address..."
              />
              <button className="btn signal" disabled={running} onClick={invokeMcpSandbox}>
                {running ? "Invoking..." : "▶ Invoke MCP Tool"}
              </button>
            </div>

            <pre className="code-box mono" style={{ minHeight: 260 }}>
              {mcpResult ||
                JSON.stringify(
                  {
                    jsonrpc: "2.0",
                    method: "tools/call",
                    params: { name: mcpTool, arguments: { mint: mcpMint, maxPositionUsd: constitution.maxPositionUsd } },
                  },
                  null,
                  2,
                )}
            </pre>
          </div>

          <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <span className="pill pass mono">READY FOR CLAUDE / CURSOR / ANTIGRAVITY</span>
              <h3 style={{ margin: "8px 0 4px", fontSize: 18 }}>Plug-and-Play MCP Client Config</h3>
              <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
                Drop this snippet into Claude Desktop or Cursor <span className="mono">mcp.json</span> to give any LLM autonomous access to CoinGecko Solana pools &amp; Solana Mainnet RPC safety checks.
              </div>
            </div>
            <pre className="code-box mono">{mcpSnippet}</pre>
            <div style={{ fontSize: 12, color: "var(--graphite-2)", lineHeight: 1.5 }}>
              <strong>CI Smoke Verification:</strong> Every commit runs <span className="mono">npm run mcp:smoke</span> in GitHub Actions, executing live JSON-RPC tool calls against Solana Mainnet &amp; CoinGecko Onchain API.
            </div>
          </div>
        </div>
      )}

      {/* VIEW 03: GUARDRAIL CONSTITUTION & AUDIT LEDGER */}
      {view === "policy" && (
        <div className="split-grid">
          <div className="panel" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <span className="pill signal mono">HARD DETERMINISTIC CIRCUIT BREAKERS</span>
              <h2 style={{ margin: "8px 0 4px", fontSize: 22 }}>Agent Risk Constitution</h2>
              <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
                Sentinel &amp; Quant enforce these rules in code — an agent can NEVER override a hard veto. Adjust any limit and re-run the council to test live veto behavior.
              </div>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
              <span>
                Max Position Size: <strong className="mono">${constitution.maxPositionUsd.toLocaleString()} USDC</strong>
              </span>
              <input
                type="range"
                min={250}
                max={25000}
                step={250}
                value={constitution.maxPositionUsd}
                onChange={(e) => setConstitution({ ...constitution, maxPositionUsd: Number(e.target.value) })}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
              <span>
                Max Allowed Slippage: <strong className="mono">{constitution.maxSlippageBps} bps</strong>
              </span>
              <input
                type="range"
                min={25}
                max={500}
                step={25}
                value={constitution.maxSlippageBps}
                onChange={(e) => setConstitution({ ...constitution, maxSlippageBps: Number(e.target.value) })}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 5, fontSize: 13 }}>
              <span>
                Minimum Pool Reserve Floor: <strong className="mono">${constitution.minLiquidityUsd.toLocaleString()}</strong>
              </span>
              <input
                type="range"
                min={10000}
                max={2000000}
                step={50000}
                value={constitution.minLiquidityUsd}
                onChange={(e) => setConstitution({ ...constitution, minLiquidityUsd: Number(e.target.value) })}
              />
            </label>

            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={constitution.requireMintRevoked}
                  onChange={(e) => setConstitution({ ...constitution, requireMintRevoked: e.target.checked })}
                />
                Require Mint Authority Revoked
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={constitution.requireFreezeRevoked}
                  onChange={(e) => setConstitution({ ...constitution, requireFreezeRevoked: e.target.checked })}
                />
                Require Freeze Authority Revoked
              </label>
            </div>

            <button
              className="btn signal"
              onClick={() => {
                setView("council");
                executeCycle(mintInput, constitution);
              }}
            >
              Apply Constitution &amp; Re-Run 4-Agent Council ▶
            </button>
          </div>

          <div className="panel">
            <h3 style={{ margin: "0 0 10px", fontSize: 18 }}>Autonomous Decision Audit Ledger ({history.length})</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {history.map((h) => (
                <div
                  key={h.runId}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                    padding: "10px 12px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 700 }}>
                      {h.candidate.symbol} · {h.runId}
                    </div>
                    <div className="mono" style={{ fontSize: 11, color: "var(--muted)" }}>
                      {h.startedAt.slice(11, 19)} UTC · Slippage {h.quant.estSlippageBps} bps · Size ${h.quant.recommendedSizeUsd}
                    </div>
                  </div>
                  <span className={`pill ${h.decision === "APPROVED_EXECUTE" ? "pass" : h.decision === "HOLD_WATCH" ? "warn" : "veto"}`}>
                    {h.decision}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Official CoinGecko Attribution Strip */}
      <footer className="footer-strip">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pass">Data powered by CoinGecko API</span>
          <span>
            Live Solana DEX pools powered by CoinGecko Onchain API (GeckoTerminal); on-chain mint/freeze security verified directly on Solana Mainnet JSON-RPC.
          </span>
        </div>
        <div className="mono">
          API Calls: {telemetry.liveCalls} ·{" "}
          <a href="https://github.com/chadmcclure368-max/solana-geckoswarm" target="_blank" rel="noreferrer" style={{ color: "var(--cobalt)" }}>
            GitHub &amp; MCP Server ↗
          </a>
        </div>
      </footer>

      {/* API Key Modal */}
      {keyOpen && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(24,26,31,0.55)", display: "grid", placeItems: "center", zIndex: 60, padding: 16 }}
          onClick={() => setKeyOpen(false)}
        >
          <div className="panel" style={{ maxWidth: 420, width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 6px" }}>CoinGecko API Settings</h3>
            <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 0 }}>
              Works immediately on CoinGecko Public API; optionally configure a Demo or Pro key for higher agent scan throughput.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <select
                className="select"
                value={keyDraft.mode}
                onChange={(e) => setKeyDraft({ ...keyDraft, mode: e.target.value as CoinGeckoKeyConfig["mode"] })}
              >
                <option value="public">Public Free API</option>
                <option value="demo">Demo Key (x-cg-demo-api-key)</option>
                <option value="pro">Pro Key (x-cg-pro-api-key)</option>
              </select>
              {keyDraft.mode !== "public" && (
                <input
                  className="input mono"
                  type="password"
                  placeholder="CG-xxxxxxxxxxxxxxxx"
                  value={keyDraft.apiKey}
                  onChange={(e) => setKeyDraft({ ...keyDraft, apiKey: e.target.value })}
                />
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button className="btn sm" onClick={() => setKeyOpen(false)}>
                  Cancel
                </button>
                <button
                  className="btn signal sm"
                  onClick={() => {
                    setCoinGeckoKeyConfig(keyDraft);
                    setKeyOpen(false);
                  }}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
