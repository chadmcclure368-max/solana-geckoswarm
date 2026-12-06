import test from "node:test";
import assert from "node:assert/strict";

function evaluateGuardrails(reserveUsd, mintRevoked, freezeRevoked, top10Pct, policy) {
  const vetoes = [];
  if (policy.requireMintRevoked && mintRevoked === false) vetoes.push("MINT_ACTIVE");
  if (policy.requireFreezeRevoked && freezeRevoked === false) vetoes.push("FREEZE_ACTIVE");
  if (reserveUsd < policy.minLiquidityUsd) vetoes.push("LOW_LIQUIDITY");
  if (top10Pct !== null && top10Pct > policy.maxTop10Pct) vetoes.push("CONCENTRATION");
  return { passed: vetoes.length === 0, vetoes };
}

test("Sentinel circuit-breaker strictly vetoes active mintAuthority or low liquidity", () => {
  const policy = { minLiquidityUsd: 100_000, requireMintRevoked: true, requireFreezeRevoked: true, maxTop10Pct: 75 };
  const badMint = evaluateGuardrails(500_000, false, true, 40, policy);
  assert.equal(badMint.passed, false);
  assert.ok(badMint.vetoes.includes("MINT_ACTIVE"));

  const thinPool = evaluateGuardrails(18_000, true, true, 30, policy);
  assert.equal(thinPool.passed, false);
  assert.ok(thinPool.vetoes.includes("LOW_LIQUIDITY"));
});

test("Sentinel passes clean Solana SPL mint with revoked authorities & sufficient liquidity", () => {
  const policy = { minLiquidityUsd: 100_000, requireMintRevoked: true, requireFreezeRevoked: true, maxTop10Pct: 75 };
  const clean = evaluateGuardrails(1_250_000, true, true, 58, policy);
  assert.equal(clean.passed, true);
  assert.equal(clean.vetoes.length, 0);
});
