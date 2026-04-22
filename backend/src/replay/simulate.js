require("dotenv").config();
const axios = require("axios");

const BASE_URL = process.env.GATEWAY_URL || "http://localhost:3000";

const c = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};

function green(s) {
  return `${c.green}${s}${c.reset}`;
}
function red(s) {
  return `${c.red}${s}${c.reset}`;
}
function yellow(s) {
  return `${c.yellow}${s}${c.reset}`;
}
function cyan(s) {
  return `${c.cyan}${s}${c.reset}`;
}
function gray(s) {
  return `${c.gray}${s}${c.reset}`;
}
function bold(s) {
  return `${c.bold}${s}${c.reset}`;
}

// ── sleep helper ──────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── makeRequest ───────────────────────────────────────────────────────────
// Central request function — handles errors, extracts headers, logs result.
async function makeRequest({
  label,
  method = "GET",
  path,
  body,
  apiKey,
  userAgent,
  ip,
}) {
  const url = `${BASE_URL}${path}`;
  const start = Date.now();

  try {
    const response = await axios({
      method,
      url,
      data: body,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey || "replay-default",
        "user-agent": userAgent || "ReplayTool/1.0",
        "x-forwarded-for": ip || "127.0.0.1",
      },
      // Don't throw on 4xx/5xx — we want to log these too
      validateStatus: () => true,
      timeout: 10_000,
    });

    const latency = Date.now() - start;
    const status = response.status;
    const riskScore = response.headers["x-risk-score"] || "?";
    const riskTier = response.headers["x-risk-tier"] || "?";
    const remaining = response.headers["x-ratelimit-remaining"] || "?";

    // Colour code by status
    const statusStr =
      status === 200 || status === 201
        ? green(`${status} OK`)
        : status === 429
          ? red(`${status} BLOCKED`)
          : status === 401
            ? yellow(`${status} UNAUTH`)
            : red(`${status} ERR`);

    console.log(
      `${gray(new Date().toLocaleTimeString())} ` +
        `${bold(label.padEnd(22))} ` +
        `${method.padEnd(5)} ${path.padEnd(22)} ` +
        `${statusStr.padEnd(20)} ` +
        `risk: ${riskTier.padEnd(12)} ` +
        `score: ${String(riskScore).padEnd(5)} ` +
        `remaining: ${String(remaining).padEnd(4)} ` +
        `${latency}ms`,
    );

    return { status, data: response.data, headers: response.headers };
  } catch (err) {
    const latency = Date.now() - start;
    console.log(
      `${gray(new Date().toLocaleTimeString())} ` +
        `${bold(label.padEnd(22))} ` +
        `${method.padEnd(5)} ${path.padEnd(22)} ` +
        `${red("NETWORK ERROR".padEnd(20))} ` +
        `${err.message} ${latency}ms`,
    );
    return { status: 0, data: null, headers: {} };
  }
}

// ── getRiskProfile ────────────────────────────────────────────────────────
// Fetches the current risk profile for an IP from the gateway.
async function getRiskProfile(ip) {
  try {
    const res = await axios.get(`${BASE_URL}/internal/risk/${ip}`, {
      validateStatus: () => true,
      timeout: 5000,
    });
    return res.data;
  } catch {
    return null;
  }
}

// ── printRiskProfile ──────────────────────────────────────────────────────
function printRiskProfile(label, profile) {
  if (!profile || !profile.exists) {
    console.log(`\n  ${cyan(label)} → no risk data yet\n`);
    return;
  }

  const score = profile.score || 0;
  const tier = profile.tier || "unknown";

  const scoreColour =
    score < 30
      ? green(`${score} (${tier})`)
      : score < 60
        ? yellow(`${score} (${tier})`)
        : red(`${score} (${tier})`);

  console.log(`
  ${cyan(bold(label))}
  ├─ Risk score:       ${scoreColour}
  ├─ Login fails:      ${profile.totalLoginFails || 0} total / ${profile.batchLoginFails || 0} last batch
  ├─ Unique UAs:       ${profile.uniqueUAs || 0}
  ├─ Unique endpoints: ${profile.uniqueEndpoints || 0}
  └─ Last updated:     ${profile.lastUpdated || "never"}
  `);
}

// ════════════════════════════════════════════════════════════════════════════
// SIMULATION 1 — Normal user
// Browses slowly, one login, uses cart. Should never get blocked.
// ════════════════════════════════════════════════════════════════════════════
async function simulateNormalUser(ip, apiKey, iterations = 8) {
  console.log(`\n${bold(cyan("═══ Normal User ═══"))} IP: ${ip}\n`);

  for (let i = 0; i < iterations; i++) {
    // Browse products
    await makeRequest({
      label: `normal-user-${i + 1}`,
      method: "GET",
      path: "/api/products",
      apiKey,
      ip,
    });
    await sleep(800); // realistic pause between requests

    // Occasionally check a specific product
    if (i % 3 === 0) {
      await makeRequest({
        label: `normal-user-${i + 1}`,
        method: "GET",
        path: `/api/products/${(i % 5) + 1}`,
        apiKey,
        ip,
      });
      await sleep(400);
    }
  }

  // One successful login
  await makeRequest({
    label: "normal-login",
    method: "POST",
    path: "/api/auth/login",
    body: { username: "alice", password: "password123" },
    apiKey,
    ip,
  });
  await sleep(300);

  // Add something to cart
  await makeRequest({
    label: "normal-cart",
    method: "POST",
    path: "/api/cart",
    body: { productId: 1, quantity: 2 },
    apiKey,
    ip,
  });
}

// ════════════════════════════════════════════════════════════════════════════
// SIMULATION 2 — Attacker
// Hammers login with wrong passwords as fast as possible.
// Risk score should spike quickly and gateway should start blocking.
// ════════════════════════════════════════════════════════════════════════════
async function simulateAttacker(ip, apiKey, iterations = 40) {
  console.log(`\n${bold(red("═══ Attacker (brute force) ═══"))} IP: ${ip}\n`);

  let blocked = 0;
  let allowed = 0;

  for (let i = 0; i < iterations; i++) {
    const result = await makeRequest({
      label: `attacker-${i + 1}`,
      method: "POST",
      path: "/api/auth/login",
      body: { username: "admin", password: `attempt_${i}` },
      apiKey,
      userAgent: "AttackBot/1.0",
      ip,
    });

    if (result.status === 429 || result.status === 403) blocked++;
    else allowed++;

    if (i % 10 === 9) {
      console.log(
        gray(
          `  → ${i + 1} requests sent: ${allowed} allowed, ${blocked} blocked so far`,
        ),
      );
      // ── KEY CHANGE: pause 3 seconds every 10 requests ──────────────
      // This gives the risk engine time to flush and score the batch.
      // After this pause, the next requests will read a non-zero score.
      await sleep(3000);
    }
  }

  console.log(
    `\n  Attack summary: ${green(`${allowed} allowed`)} | ${red(`${blocked} blocked`)}`,
  );
}

// ════════════════════════════════════════════════════════════════════════════
// SIMULATION 3 — Scanner
// Hits many different endpoints rapidly, rotates user agents.
// Simulates someone mapping the API looking for vulnerabilities.
// ════════════════════════════════════════════════════════════════════════════
async function simulateScanner(ip, apiKey, iterations = 25) {
  console.log(
    `\n${bold(yellow("═══ Scanner (endpoint scatter) ═══"))} IP: ${ip}\n`,
  );

  const userAgents = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "curl/7.88.1",
    "python-requests/2.28.2",
    "Go-http-client/1.1",
    "Scrapy/2.8.0",
    "PostmanRuntime/7.36.0",
  ];

  const targets = [
    { method: "GET", path: "/api/products" },
    { method: "GET", path: "/api/products/1" },
    { method: "GET", path: "/api/products/99" },
    { method: "GET", path: "/api/cart" },
    { method: "POST", path: "/api/cart" },
    { method: "GET", path: "/health" },
    { method: "GET", path: "/api/admin" },
    { method: "GET", path: "/api/users" },
    { method: "DELETE", path: "/api/products/1" },
    { method: "GET", path: "/api/products/1/reviews" },
  ];

  for (let i = 0; i < iterations; i++) {
    const target = targets[i % targets.length];
    const userAgent = userAgents[i % userAgents.length];

    await makeRequest({
      label: `scanner-${i + 1}`,
      method: target.method,
      path: target.path,
      apiKey,
      userAgent,
      ip,
    });

    // ── KEY CHANGE: 400ms instead of 150ms ───────────────────────────
    await sleep(400);
  }
}

// ── resetIpState ──────────────────────────────────────────────────────────
// Calls the gateway's full-reset endpoint to wipe all Redis state
// (block key, risk score, rate limiter keys) for a given IP.
// This ensures each replay run starts with a completely clean slate.
async function resetIpState(ip) {
  try {
    await axios.delete(`${BASE_URL}/internal/risk/${ip}`, {
      validateStatus: () => true,
      timeout: 5000,
    });
  } catch {
    // Non-fatal — the gateway might not have this endpoint yet
    console.log(yellow(`  Warning: could not reset state for ${ip}`));
  }
}

// ════════════════════════════════════════════════════════════════════════════
// MAIN — run all simulations concurrently
// Each simulation gets its own IP so we can track them independently.
// ════════════════════════════════════════════════════════════════════════════
async function main() {
  console.log(`
${bold("╔════════════════════════════════════════╗")}
${bold("║   Abuse-Aware Gateway — Replay Tool    ║")}
${bold("╚════════════════════════════════════════╝")}

  Gateway: ${cyan(BASE_URL)}
  Starting simulations...
  Watch your server terminal for risk engine output.
  `);

  // Verify gateway is reachable before starting
  try {
    await axios.get(`${BASE_URL}/health`, { timeout: 3000 });
    console.log(green("  Gateway is reachable. Starting...\n"));
  } catch {
    console.log(red("  Gateway is not reachable. Is the server running?"));
    console.log(gray("  Run: npm run dev\n"));
    process.exit(1);
  }

  // Use different IPs for each simulation type
  // In real life these would be different clients
  const NORMAL_IP = "10.0.0.1";
  const ATTACKER_IP = "10.0.0.2";
  const SCANNER_IP = "10.0.0.3";

  // ── Clean slate: wipe all state from previous runs ────────────────────
  // Without this, re-running within 10 minutes would mean the attacker
  // and scanner are still hard-blocked from last time → score 100 from
  // the very first request, which makes the replay output misleading.
  console.log(gray("  Resetting state from previous runs..."));
  await Promise.all([
    resetIpState(NORMAL_IP),
    resetIpState(ATTACKER_IP),
    resetIpState(SCANNER_IP),
  ]);
  console.log(green("  State reset complete. Starting fresh.\n"));

  // Run all three simulations concurrently
  // This is the most realistic — in the real world all client types
  // hit the gateway at the same time
  await Promise.all([
    simulateNormalUser(NORMAL_IP, "key-normal-user"),
    simulateAttacker(ATTACKER_IP, "key-attacker"),
    simulateScanner(SCANNER_IP, "key-scanner"),
  ]);

  // Wait for risk engine to flush its buffer (it runs every 5 seconds)
  console.log(
    `\n${gray("  Waiting 7 seconds for risk engine to process all events...")}`,
  );
  await sleep(7000);

  // Print final risk profiles for each IP
  console.log(`\n${bold("═══ Final Risk Profiles ═══")}\n`);

  const [normalProfile, attackerProfile, scannerProfile] = await Promise.all([
    getRiskProfile(NORMAL_IP),
    getRiskProfile(ATTACKER_IP),
    getRiskProfile(SCANNER_IP),
  ]);

  printRiskProfile(`Normal user  (${NORMAL_IP})`, normalProfile);
  printRiskProfile(`Attacker     (${ATTACKER_IP})`, attackerProfile);
  printRiskProfile(`Scanner      (${SCANNER_IP})`, scannerProfile);

  console.log(`\n${bold(green("  Replay complete."))}\n`);
}

main().catch((err) => {
  console.error(red("Replay failed:"), err.message);
  process.exit(1);
});
