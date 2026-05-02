import axios from 'axios';
import { Platform } from 'react-native';

// Internal endpoints are NOT under /api — they're at the root level
const BASE_URL = Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';

const gatewayClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

// ── Health ──────────────────────────────────────────────────────────────────
export async function fetchHealth() {
  const res = await gatewayClient.get('/health');
  return res.data;
}

// ── Cache Stats ─────────────────────────────────────────────────────────────
export async function fetchCacheStats() {
  const res = await gatewayClient.get('/internal/cache-stats');
  return res.data;
}

// ── Risk Profile ────────────────────────────────────────────────────────────
export async function fetchRiskProfile(ip) {
  const res = await gatewayClient.get(`/internal/risk/${ip}`);
  return res.data;
}

// ── Block Status ────────────────────────────────────────────────────────────
export async function fetchBlockStatus(ip) {
  const res = await gatewayClient.get(`/internal/block/${ip}`);
  return res.data;
}

// ── Unblock IP ──────────────────────────────────────────────────────────────
export async function unblockIp(ip) {
  const res = await gatewayClient.delete(`/internal/block/${ip}`);
  return res.data;
}

// ── Full Reset ──────────────────────────────────────────────────────────────
export async function resetIpState(ip) {
  const res = await gatewayClient.delete(`/internal/risk/${ip}`);
  return res.data;
}

// ── Simulation Requests ─────────────────────────────────────────────────────
// These hit the /api routes WITH custom headers to simulate different clients.
export async function simulateRequest({ method, path, body, ip, apiKey, userAgent }) {
  const res = await gatewayClient({
    method,
    url: path,
    data: body,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey || 'sim-default',
      'user-agent': userAgent || 'FrontendSimulator/1.0',
      'x-forwarded-for': ip || '127.0.0.1',
    },
    validateStatus: () => true, // Don't throw on 4xx/5xx
  });

  return {
    status: res.status,
    data: res.data,
    riskScore: res.headers['x-risk-score'] || '?',
    riskTier: res.headers['x-risk-tier'] || '?',
    remaining: res.headers['x-ratelimit-remaining'] || '?',
  };
}

export default gatewayClient;
