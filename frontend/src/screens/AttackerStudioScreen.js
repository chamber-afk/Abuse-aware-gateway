import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator,
} from 'react-native';
import { colors } from '../theme/colors';
import { simulateRequest, fetchRiskProfile, resetIpState } from '../api/gatewayClient';

const TARGET_ENDPOINTS = [
  { label: 'Login (POST /api/auth/login)', method: 'POST', path: '/api/auth/login' },
  { label: 'List Products (GET /api/products)', method: 'GET', path: '/api/products' },
  { label: 'View Cart (GET /api/cart)', method: 'GET', path: '/api/cart' },
  { label: 'Admin Panel (GET /api/admin)', method: 'GET', path: '/api/admin' },
];

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  'curl/7.88.1',
  'python-requests/2.28.2',
  'AttackBot/1.0',
];

export default function AttackerStudioScreen({ navigation }) {
  const [ip, setIp] = useState('10.0.9.9');
  const [targetIdx, setTargetIdx] = useState(0);
  const [logs, setLogs] = useState([]);
  const [running, setRunning] = useState(false);
  const [liveRisk, setLiveRisk] = useState(null);
  const scrollRef = useRef(null);
  const abortRef = useRef(false);

  const addLog = (entry) => {
    setLogs(prev => [...prev, { ...entry, id: Date.now() + Math.random() }]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  };

  const updateRisk = async () => {
    try {
      const data = await fetchRiskProfile(ip);
      setLiveRisk(data);
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    let interval = setInterval(updateRisk, 2000);
    return () => clearInterval(interval);
  }, [ip]);

  const clearLogs = () => setLogs([]);

  const fireSingleRequest = async () => {
    setRunning(true);
    const target = TARGET_ENDPOINTS[targetIdx];
    const body = target.method === 'POST' ? { username: 'admin', password: 'password' } : undefined;
    
    try {
      const res = await simulateRequest({
        method: target.method, path: target.path, body,
        ip, apiKey: 'attacker-key', userAgent: USER_AGENTS[0],
      });
      addLog({
        type: 'request', label: 'Single',
        method: target.method, path: target.path,
        status: res.status, riskTier: res.riskTier, riskScore: res.riskScore,
      });
      await updateRisk();
    } catch (e) {
      addLog({ type: 'error', text: e.message });
    }
    setRunning(false);
  };

  const launchRapidFire = async () => {
    setRunning(true);
    abortRef.current = false;
    const target = TARGET_ENDPOINTS[targetIdx];
    addLog({ type: 'system', text: `Launching Flood on ${target.path}...` });

    let blocked = 0;
    let allowed = 0;

    for (let i = 0; i < 30 && !abortRef.current; i++) {
      const body = target.method === 'POST' ? { username: 'admin', password: `pass_${i}` } : undefined;
      const ua = USER_AGENTS[i % USER_AGENTS.length]; // rotate UAs to trigger risk
      
      const res = await simulateRequest({
        method: target.method, path: target.path, body,
        ip, apiKey: 'attacker-key', userAgent: ua,
      });

      if (res.status === 429 || res.status === 403) blocked++;
      else allowed++;

      addLog({
        type: 'request', label: `Req-${i + 1}`,
        method: target.method, path: target.path,
        status: res.status, riskTier: res.riskTier, riskScore: res.riskScore,
      });

      if (i % 5 === 4) await updateRisk();
      await new Promise(r => setTimeout(r, 100)); // fast requests
    }

    addLog({ type: 'system', text: `Attack Complete: ${allowed} allowed, ${blocked} blocked.` });
    await updateRisk();
    setRunning(false);
  };

  const stopAttack = () => {
    abortRef.current = true;
  };

  const handleResetIp = async () => {
    await resetIpState(ip);
    addLog({ type: 'system', text: `Reset risk state for ${ip}` });
    await updateRisk();
  };

  const getStatusColor = (status) => {
    if (status === 200 || status === 201) return '#4caf50';
    if (status === 429) return '#ff9800';
    if (status === 403) return '#b71c1c';
    return colors.outline;
  };

  const getRiskColor = (score) => {
    if (score <= 30) return '#4caf50';
    if (score <= 60) return '#ff9800';
    if (score <= 80) return '#f44336';
    return '#b71c1c';
  };

  const currentScore = liveRisk?.score || 0;
  const currentTier = liveRisk?.tier || 'normal';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>{'< DASHBOARD'}</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>ATTACKER STUDIO</Text>
        <Text style={styles.screenSubtitle}>Interactive Threat Simulation</Text>
      </View>

      <ScrollView style={{ flex: 1 }}>
        {/* Controls Panel */}
        <View style={styles.controlsPanel}>
          <Text style={styles.sectionTitle}>ATTACK VECTOR CONFIGURATION</Text>
          
          <Text style={styles.label}>Spoofed IP Address</Text>
          <TextInput
            style={styles.input}
            value={ip}
            onChangeText={setIp}
            placeholderTextColor={colors.onSurfaceVariant}
          />

          <Text style={styles.label}>Target Endpoint</Text>
          <View style={styles.targetGrid}>
            {TARGET_ENDPOINTS.map((ep, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.targetBtn, targetIdx === idx && styles.targetBtnActive]}
                onPress={() => setTargetIdx(idx)}
              >
                <Text style={[styles.targetBtnText, targetIdx === idx && styles.targetBtnTextActive]}>
                  {ep.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionBtn} onPress={fireSingleRequest} disabled={running}>
              <Text style={styles.actionBtnText}>1x Request</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, styles.floodBtn]} onPress={launchRapidFire} disabled={running}>
              <Text style={styles.floodBtnText}>LAUNCH FLOOD</Text>
            </TouchableOpacity>
            {running && (
              <TouchableOpacity style={[styles.actionBtn, styles.stopBtn]} onPress={stopAttack}>
                <Text style={styles.stopBtnText}>STOP</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Live Target Perspective */}
        <View style={styles.liveRiskPanel}>
          <View style={styles.riskHeader}>
            <Text style={styles.sectionTitle}>TARGET SERVER PERSPECTIVE</Text>
            <TouchableOpacity onPress={handleResetIp}>
              <Text style={styles.resetText}>RESET IP</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.riskGauge}>
            <View style={styles.riskScoreCol}>
              <Text style={styles.riskValue}>{currentScore}</Text>
              <Text style={styles.riskLabel}>RISK SCORE</Text>
            </View>
            <View style={styles.riskTierCol}>
              <Text style={[styles.tierBadge, { backgroundColor: getRiskColor(currentScore) }]}>
                {currentTier.toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        {/* Terminal logs */}
        <View style={styles.terminalPanel}>
          <View style={styles.terminalHeader}>
            <Text style={styles.terminalTitle}>ATTACKER TERMINAL</Text>
            <TouchableOpacity onPress={clearLogs}>
              <Text style={styles.clearText}>CLEAR</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView 
            ref={scrollRef}
            style={styles.terminalScroll} 
            contentContainerStyle={{ paddingBottom: 20 }}
            nestedScrollEnabled
          >
            {logs.length === 0 ? (
              <Text style={styles.systemLog}>Ready to launch payload...</Text>
            ) : null}

            {logs.map(log => {
              if (log.type === 'system') return <Text key={log.id} style={styles.systemLog}>[SYS] {log.text}</Text>;
              if (log.type === 'error') return <Text key={log.id} style={styles.errorLog}>[ERR] {log.text}</Text>;
              if (log.type === 'request') {
                return (
                  <View key={log.id} style={styles.reqRow}>
                    <Text style={styles.reqLabel}>[{log.label}]</Text>
                    <Text style={styles.reqPath} numberOfLines={1}>{log.method} {log.path}</Text>
                    <Text style={styles.reqTier}>T:{log.riskTier}</Text>
                    <Text style={[styles.reqStatus, { color: getStatusColor(log.status) }]}>{log.status}</Text>
                  </View>
                );
              }
              return null;
            })}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { padding: 20, paddingTop: 60, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  backButton: { marginBottom: 12 },
  backText: { color: colors.onSurfaceVariant, fontSize: 13, letterSpacing: 2, fontWeight: '600' },
  screenTitle: { fontSize: 22, fontWeight: '700', color: '#ffb4ab', letterSpacing: 2 },
  screenSubtitle: { fontSize: 12, color: colors.onSurfaceVariant, marginTop: 4, letterSpacing: 1 },

  controlsPanel: { padding: 20, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.primary, letterSpacing: 1, marginBottom: 16 },
  
  label: { fontSize: 12, color: colors.onSurfaceVariant, marginBottom: 8, marginTop: 12 },
  input: { 
    backgroundColor: colors.surfaceBright, color: colors.onSurface, 
    borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: 8, 
    padding: 12, fontSize: 14 
  },
  
  targetGrid: { gap: 8 },
  targetBtn: { 
    backgroundColor: 'rgba(0,0,0,0.3)', padding: 12, borderRadius: 8, 
    borderWidth: 1, borderColor: colors.outlineVariant 
  },
  targetBtnActive: { borderColor: '#ffb4ab', backgroundColor: 'rgba(255, 180, 171, 0.1)' },
  targetBtnText: { color: colors.onSurfaceVariant, fontSize: 13 },
  targetBtnTextActive: { color: '#ffb4ab', fontWeight: '700' },

  actionRow: { flexDirection: 'row', gap: 12, marginTop: 24 },
  actionBtn: { 
    flex: 1, backgroundColor: colors.surfaceBright, padding: 14, 
    borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: colors.outlineVariant 
  },
  actionBtnText: { color: colors.onSurface, fontWeight: '600', fontSize: 14 },
  floodBtn: { backgroundColor: '#b71c1c', borderColor: '#ffb4ab' },
  floodBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14, letterSpacing: 1 },
  stopBtn: { backgroundColor: '#333', borderColor: '#f44336' },
  stopBtnText: { color: '#f44336', fontWeight: '700' },

  liveRiskPanel: { padding: 20, backgroundColor: 'rgba(30, 30, 30, 0.4)' },
  riskHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  resetText: { color: colors.outline, fontSize: 11, fontWeight: '600', letterSpacing: 1 },
  riskGauge: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  riskScoreCol: { flex: 1 },
  riskValue: { fontSize: 36, fontWeight: '700', color: colors.onSurface },
  riskLabel: { fontSize: 10, color: colors.onSurfaceVariant, letterSpacing: 2 },
  riskTierCol: { flex: 1, alignItems: 'flex-end' },
  tierBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, color: '#000', fontWeight: '700', fontSize: 12 },

  terminalPanel: { flex: 1, minHeight: 300, backgroundColor: '#000', padding: 20 },
  terminalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  terminalTitle: { color: '#ffb4ab', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  clearText: { color: colors.outline, fontSize: 11, fontWeight: '600' },
  terminalScroll: { flex: 1 },
  
  systemLog: { color: colors.outline, fontSize: 11, fontFamily: 'monospace', marginBottom: 4 },
  errorLog: { color: '#f44336', fontSize: 11, fontFamily: 'monospace', marginBottom: 4 },
  reqRow: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#222', paddingVertical: 4 },
  reqLabel: { color: '#ffb4ab', fontSize: 10, width: 70, fontFamily: 'monospace' },
  reqPath: { color: '#ccc', fontSize: 10, flex: 1, fontFamily: 'monospace' },
  reqTier: { color: '#888', fontSize: 10, width: 40, fontFamily: 'monospace' },
  reqStatus: { color: '#fff', fontSize: 11, fontWeight: '700', width: 30, textAlign: 'right', fontFamily: 'monospace' },
});
