import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { colors } from '../theme/colors';
import { simulateRequest, fetchRiskProfile, resetIpState } from '../api/gatewayClient';

const NORMAL_IP = '10.0.0.1';
const ATTACKER_IP = '10.0.0.2';
const SCANNER_IP = '10.0.0.3';

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  'curl/7.88.1',
  'python-requests/2.28.2',
  'Go-http-client/1.1',
  'Scrapy/2.8.0',
  'PostmanRuntime/7.36.0',
];

const SCANNER_TARGETS = [
  { method: 'GET', path: '/api/products' },
  { method: 'GET', path: '/api/products/1' },
  { method: 'GET', path: '/api/products/99' },
  { method: 'GET', path: '/api/cart' },
  { method: 'POST', path: '/api/cart' },
  { method: 'GET', path: '/health' },
  { method: 'GET', path: '/api/admin' },
  { method: 'GET', path: '/api/users' },
  { method: 'DELETE', path: '/api/products/1' },
  { method: 'GET', path: '/api/products/1/reviews' },
];

function getStatusColor(status) {
  if (status === 200 || status === 201) return '#4caf50';
  if (status === 429) return '#f44336';
  if (status === 401) return '#ff9800';
  if (status === 403) return '#b71c1c';
  return '#f44336';
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

export default function SimulationScreen({ navigation }) {
  const [logs, setLogs] = useState([]);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState('');
  const [profiles, setProfiles] = useState(null);
  const scrollRef = useRef(null);
  const abortRef = useRef(false);

  const addLog = (entry) => {
    setLogs(prev => [...prev, { ...entry, id: Date.now() + Math.random() }]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  };

  const resetAll = async () => {
    setPhase('Resetting state...');
    await Promise.all([resetIpState(NORMAL_IP), resetIpState(ATTACKER_IP), resetIpState(SCANNER_IP)]);
    addLog({ type: 'system', text: 'All IP states reset. Starting fresh.' });
  };

  // ── Normal User Simulation ────────────────────────────────────────────
  const runNormalUser = async () => {
    addLog({ type: 'header', text: `═══ Normal User ═══  IP: ${NORMAL_IP}` });
    for (let i = 0; i < 6 && !abortRef.current; i++) {
      const res = await simulateRequest({
        method: 'GET', path: '/api/products',
        ip: NORMAL_IP, apiKey: 'key-normal',
      });
      addLog({
        type: 'request', label: `normal-${i + 1}`,
        method: 'GET', path: '/api/products',
        status: res.status, riskScore: res.riskScore, riskTier: res.riskTier,
      });
      await sleep(600);
    }
    // One successful login
    const loginRes = await simulateRequest({
      method: 'POST', path: '/api/auth/login',
      body: { username: 'alice', password: 'password123' },
      ip: NORMAL_IP, apiKey: 'key-normal',
    });
    addLog({
      type: 'request', label: 'normal-login',
      method: 'POST', path: '/api/auth/login',
      status: loginRes.status, riskScore: loginRes.riskScore, riskTier: loginRes.riskTier,
    });
  };

  // ── Attacker Simulation ───────────────────────────────────────────────
  const runAttacker = async () => {
    addLog({ type: 'header', text: `═══ Attacker (Brute Force) ═══  IP: ${ATTACKER_IP}` });
    let blocked = 0;
    let allowed = 0;
    for (let i = 0; i < 30 && !abortRef.current; i++) {
      const res = await simulateRequest({
        method: 'POST', path: '/api/auth/login',
        body: { username: 'admin', password: `attempt_${i}` },
        ip: ATTACKER_IP, apiKey: 'key-attacker', userAgent: 'AttackBot/1.0',
      });
      if (res.status === 429 || res.status === 403) blocked++;
      else allowed++;
      addLog({
        type: 'request', label: `attack-${i + 1}`,
        method: 'POST', path: '/api/auth/login',
        status: res.status, riskScore: res.riskScore, riskTier: res.riskTier,
      });
      if (i % 10 === 9) {
        addLog({ type: 'system', text: `  → ${i + 1} requests: ${allowed} allowed, ${blocked} blocked. Pausing 3s for risk engine...` });
        await sleep(3000);
      }
    }
    addLog({ type: 'summary', text: `Attack complete: ${allowed} allowed | ${blocked} blocked`, blocked, allowed });
  };

  // ── Scanner Simulation ────────────────────────────────────────────────
  const runScanner = async () => {
    addLog({ type: 'header', text: `═══ Scanner (Endpoint Scatter) ═══  IP: ${SCANNER_IP}` });
    for (let i = 0; i < 20 && !abortRef.current; i++) {
      const target = SCANNER_TARGETS[i % SCANNER_TARGETS.length];
      const ua = USER_AGENTS[i % USER_AGENTS.length];
      const res = await simulateRequest({
        method: target.method, path: target.path,
        ip: SCANNER_IP, apiKey: 'key-scanner', userAgent: ua,
      });
      addLog({
        type: 'request', label: `scan-${i + 1}`,
        method: target.method, path: target.path,
        status: res.status, riskScore: res.riskScore, riskTier: res.riskTier,
      });
      await sleep(400);
    }
  };

  // ── Full Simulation ───────────────────────────────────────────────────
  const runFullSimulation = async () => {
    abortRef.current = false;
    setRunning(true);
    setLogs([]);
    setProfiles(null);
    addLog({ type: 'system', text: '╔════════════════════════════════════════╗' });
    addLog({ type: 'system', text: '║  Abuse-Aware Gateway — Live Simulation ║' });
    addLog({ type: 'system', text: '╚════════════════════════════════════════╝' });

    try {
      await resetAll();

      setPhase('Running Normal User...');
      await runNormalUser();

      if (!abortRef.current) {
        setPhase('Running Attacker...');
        await runAttacker();
      }

      if (!abortRef.current) {
        setPhase('Running Scanner...');
        await runScanner();
      }

      // Fetch final profiles
      if (!abortRef.current) {
        setPhase('Fetching final risk profiles...');
        addLog({ type: 'system', text: 'Waiting 5s for risk engine to process all events...' });
        await sleep(5000);

        const [normal, attacker, scanner] = await Promise.all([
          fetchRiskProfile(NORMAL_IP),
          fetchRiskProfile(ATTACKER_IP),
          fetchRiskProfile(SCANNER_IP),
        ]);
        setProfiles({ normal, attacker, scanner });

        addLog({ type: 'header', text: '═══ Final Risk Profiles ═══' });
        addLog({ type: 'profile', label: `Normal (${NORMAL_IP})`, data: normal });
        addLog({ type: 'profile', label: `Attacker (${ATTACKER_IP})`, data: attacker });
        addLog({ type: 'profile', label: `Scanner (${SCANNER_IP})`, data: scanner });
      }
    } catch (err) {
      addLog({ type: 'error', text: `Simulation error: ${err.message}` });
    } finally {
      setRunning(false);
      setPhase('');
    }
  };

  const stopSimulation = () => {
    abortRef.current = true;
    addLog({ type: 'system', text: 'Simulation stopped by user.' });
  };

  const renderLog = (log) => {
    if (log.type === 'header') {
      return <Text key={log.id} style={logStyles.header}>{log.text}</Text>;
    }
    if (log.type === 'system') {
      return <Text key={log.id} style={logStyles.system}>{log.text}</Text>;
    }
    if (log.type === 'error') {
      return <Text key={log.id} style={logStyles.error}>{log.text}</Text>;
    }
    if (log.type === 'summary') {
      return (
        <View key={log.id} style={logStyles.summaryRow}>
          <Text style={logStyles.summaryText}>{log.text}</Text>
        </View>
      );
    }
    if (log.type === 'profile') {
      const d = log.data;
      const score = d?.score ?? 0;
      const tierColor =
        score <= 30 ? '#4caf50' :
        score <= 60 ? '#ff9800' :
        score <= 80 ? '#f44336' : '#b71c1c';
      return (
        <View key={log.id} style={logStyles.profileCard}>
          <Text style={logStyles.profileLabel}>{log.label}</Text>
          <Text style={[logStyles.profileScore, { color: tierColor }]}>
            Score: {score}  ({d?.tier || 'unknown'})
          </Text>
          <Text style={logStyles.profileDetail}>
            Login fails: {d?.totalLoginFails ?? 0} | UAs: {d?.uniqueUAs ?? 0} | Endpoints: {d?.uniqueEndpoints ?? 0}
          </Text>
        </View>
      );
    }
    if (log.type === 'request') {
      const statusColor = getStatusColor(log.status);
      return (
        <View key={log.id} style={logStyles.requestRow}>
          <Text style={logStyles.requestLabel}>{log.label}</Text>
          <Text style={logStyles.requestMethod}>{log.method}</Text>
          <Text style={logStyles.requestPath} numberOfLines={1}>{log.path}</Text>
          <Text style={[logStyles.requestStatus, { color: statusColor }]}>{log.status}</Text>
          <Text style={logStyles.requestRisk}>{log.riskTier}</Text>
        </View>
      );
    }
    return null;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>{'< DASHBOARD'}</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>LIVE SIMULATION</Text>
        {phase ? <Text style={styles.phaseText}>{phase}</Text> : null}
      </View>

      {/* Log output */}
      <ScrollView
        ref={scrollRef}
        style={styles.logContainer}
        contentContainerStyle={styles.logContent}
      >
        {logs.length === 0 && !running && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>NO SIMULATION RUNNING</Text>
            <Text style={styles.emptyDesc}>
              Press "RUN FULL SIMULATION" to start.{'\n\n'}
              This will simulate three client types hitting the gateway simultaneously:{'\n'}
              • Normal User — browsing, one login, cart use{'\n'}
              • Attacker — brute-force login attempts{'\n'}
              • Scanner — rapid endpoint scanning with rotating user-agents{'\n\n'}
              Watch the risk scores escalate and the gateway start blocking abusive clients in real-time.
            </Text>
          </View>
        )}
        {logs.map(renderLog)}
      </ScrollView>

      {/* Controls */}
      <View style={styles.controls}>
        {!running ? (
          <TouchableOpacity style={styles.runBtn} onPress={runFullSimulation}>
            <Text style={styles.runBtnText}>RUN FULL SIMULATION</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.stopBtn} onPress={stopSimulation}>
            <ActivityIndicator color={colors.error} size="small" style={{ marginRight: 8 }} />
            <Text style={styles.stopBtnText}>STOP SIMULATION</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const logStyles = StyleSheet.create({
  header: {
    color: colors.primary, fontSize: 14, fontWeight: '700',
    marginTop: 16, marginBottom: 8, letterSpacing: 1,
  },
  system: { color: colors.outline, fontSize: 12, marginBottom: 4, fontFamily: 'monospace' },
  error: { color: '#f44336', fontSize: 12, marginBottom: 4 },
  summaryRow: {
    backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 6,
    padding: 10, marginVertical: 8,
  },
  summaryText: { color: colors.onSurface, fontSize: 13, fontWeight: '600' },
  profileCard: {
    backgroundColor: 'rgba(30,30,30,0.8)', borderRadius: 8,
    padding: 12, marginVertical: 4, borderLeftWidth: 3, borderLeftColor: colors.primary,
  },
  profileLabel: { color: colors.onSurface, fontSize: 13, fontWeight: '700', marginBottom: 4 },
  profileScore: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  profileDetail: { fontSize: 11, color: colors.onSurfaceVariant },
  requestRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  requestLabel: { color: colors.onSurfaceVariant, fontSize: 10, width: 70, fontFamily: 'monospace' },
  requestMethod: { color: colors.outline, fontSize: 10, width: 35 },
  requestPath: { color: colors.onSurfaceVariant, fontSize: 10, flex: 1 },
  requestStatus: { fontSize: 11, fontWeight: '700', width: 30, textAlign: 'right' },
  requestRisk: { fontSize: 10, color: colors.outline, width: 60, textAlign: 'right' },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { padding: 20, paddingTop: 60, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  backButton: { marginBottom: 12 },
  backText: { color: colors.onSurfaceVariant, fontSize: 13, letterSpacing: 2, fontWeight: '600' },
  screenTitle: { fontSize: 22, fontWeight: '700', color: colors.primary, letterSpacing: 2 },
  phaseText: { fontSize: 12, color: colors.onSurfaceVariant, marginTop: 4, letterSpacing: 1 },

  logContainer: { flex: 1 },
  logContent: { padding: 16, paddingBottom: 20 },

  emptyState: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.onSurface, letterSpacing: 2, marginBottom: 16 },
  emptyDesc: { fontSize: 13, color: colors.onSurfaceVariant, lineHeight: 20, textAlign: 'center' },

  controls: {
    padding: 20, paddingBottom: 40,
    borderTopWidth: 1, borderTopColor: colors.outlineVariant,
    backgroundColor: colors.surfaceDim,
  },
  runBtn: {
    backgroundColor: colors.primary, borderRadius: 8,
    padding: 16, alignItems: 'center',
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 5,
  },
  runBtnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 15, letterSpacing: 1 },
  stopBtn: {
    flexDirection: 'row', borderRadius: 8, borderWidth: 1, borderColor: '#f44336',
    padding: 16, justifyContent: 'center', alignItems: 'center',
  },
  stopBtnText: { color: '#f44336', fontWeight: '700', fontSize: 15, letterSpacing: 1 },
});
