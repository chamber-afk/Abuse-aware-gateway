import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Alert,
} from 'react-native';
import { colors } from '../theme/colors';
import { fetchRiskProfile, fetchBlockStatus, unblockIp, resetIpState } from '../api/gatewayClient';

function getTierColor(tier) {
  switch (tier) {
    case 'normal':     return '#4caf50';
    case 'suspicious': return '#ff9800';
    case 'high-risk':  return '#f44336';
    case 'critical':   return '#b71c1c';
    default:           return colors.outline;
  }
}

function ScoreMeter({ score }) {
  const percentage = Math.min(100, Math.max(0, score));
  const meterColor =
    percentage <= 30 ? '#4caf50' :
    percentage <= 60 ? '#ff9800' :
    percentage <= 80 ? '#f44336' : '#b71c1c';

  return (
    <View style={meterStyles.container}>
      <View style={meterStyles.track}>
        <View style={[meterStyles.fill, { width: `${percentage}%`, backgroundColor: meterColor }]} />
      </View>
      <View style={meterStyles.labels}>
        <Text style={meterStyles.label}>0</Text>
        <Text style={[meterStyles.label, { left: '30%' }]}>30</Text>
        <Text style={[meterStyles.label, { left: '60%' }]}>60</Text>
        <Text style={[meterStyles.label, { left: '80%' }]}>80</Text>
        <Text style={[meterStyles.label, { left: '100%' }]}>100</Text>
      </View>
    </View>
  );
}

const meterStyles = StyleSheet.create({
  container: { marginVertical: 16 },
  track: {
    height: 12, backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 6, overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 6 },
  labels: {
    flexDirection: 'row', justifyContent: 'space-between',
    marginTop: 4, position: 'relative',
  },
  label: { fontSize: 10, color: colors.outline },
});

export default function RiskMonitorScreen({ navigation }) {
  const [ipInput, setIpInput] = useState('');
  const [risk, setRisk] = useState(null);
  const [block, setBlock] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleLookup = async () => {
    const ip = ipInput.trim();
    if (!ip) return;
    setLoading(true);
    setError(null);
    try {
      const [riskData, blockData] = await Promise.all([
        fetchRiskProfile(ip),
        fetchBlockStatus(ip),
      ]);
      setRisk(riskData);
      setBlock(blockData);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUnblock = async () => {
    try {
      await unblockIp(ipInput.trim());
      Alert.alert('Success', `${ipInput.trim()} has been unblocked.`);
      handleLookup();
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleFullReset = async () => {
    Alert.alert(
      'Full Reset',
      `This will wipe ALL state (risk score, block, rate limits) for ${ipInput.trim()}. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset', style: 'destructive', onPress: async () => {
            try {
              await resetIpState(ipInput.trim());
              Alert.alert('Success', 'All state has been reset.');
              setRisk(null);
              setBlock(null);
            } catch (err) {
              Alert.alert('Error', err.message);
            }
          }
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Header */}
      <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
        <Text style={styles.backText}>{'< DASHBOARD'}</Text>
      </TouchableOpacity>
      <Text style={styles.screenTitle}>IP RISK MONITOR</Text>
      <Text style={styles.screenSubtitle}>Inspect risk scores, block status, and manage IPs</Text>

      {/* IP Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Enter IP address (e.g. 10.0.0.2)"
          placeholderTextColor={colors.outline}
          value={ipInput}
          onChangeText={setIpInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.lookupBtn} onPress={handleLookup} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.surface} size="small" />
          ) : (
            <Text style={styles.lookupBtnText}>SCAN</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Quick-access IPs */}
      <View style={styles.quickAccess}>
        <Text style={styles.quickLabel}>QUICK ACCESS:</Text>
        {['10.0.0.1', '10.0.0.2', '10.0.0.3'].map((ip) => (
          <TouchableOpacity key={ip} style={styles.quickChip} onPress={() => { setIpInput(ip); }}>
            <Text style={styles.quickChipText}>{ip}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* ── Risk Profile Card ────────────────────────────────────────── */}
      {risk && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>RISK PROFILE</Text>
            <View style={[styles.tierBadge, { borderColor: getTierColor(risk.tier) }]}>
              <Text style={[styles.tierBadgeText, { color: getTierColor(risk.tier) }]}>
                {(risk.tier || 'unknown').toUpperCase()}
              </Text>
            </View>
          </View>

          <Text style={styles.bigScore}>{risk.score ?? 0}</Text>
          <Text style={styles.bigScoreLabel}>RISK SCORE</Text>

          <ScoreMeter score={risk.score ?? 0} />

          {risk.exists !== false && (
            <>
              <View style={styles.divider} />
              <Text style={styles.sectionLabel}>BREAKDOWN</Text>
              <View style={styles.breakdownGrid}>
                <View style={styles.breakdownItem}>
                  <Text style={styles.breakdownValue}>{risk.totalLoginFails ?? 0}</Text>
                  <Text style={styles.breakdownLabel}>LOGIN FAILS</Text>
                </View>
                <View style={styles.breakdownItem}>
                  <Text style={styles.breakdownValue}>{risk.totalLoginAttempts ?? 0}</Text>
                  <Text style={styles.breakdownLabel}>LOGIN ATTEMPTS</Text>
                </View>
                <View style={styles.breakdownItem}>
                  <Text style={styles.breakdownValue}>{risk.batchLoginFails ?? 0}</Text>
                  <Text style={styles.breakdownLabel}>BATCH FAILS</Text>
                </View>
                <View style={styles.breakdownItem}>
                  <Text style={styles.breakdownValue}>{risk.uniqueUAs ?? 0}</Text>
                  <Text style={styles.breakdownLabel}>UNIQUE UAs</Text>
                </View>
                <View style={styles.breakdownItem}>
                  <Text style={styles.breakdownValue}>{risk.uniqueEndpoints ?? 0}</Text>
                  <Text style={styles.breakdownLabel}>ENDPOINTS HIT</Text>
                </View>
                <View style={styles.breakdownItem}>
                  <Text style={styles.breakdownValue}>{risk.batchPenalty ?? 0}</Text>
                  <Text style={styles.breakdownLabel}>BATCH PENALTY</Text>
                </View>
              </View>
              {risk.lastUpdated && (
                <Text style={styles.timestamp}>Last updated: {risk.lastUpdated}</Text>
              )}
            </>
          )}

          {risk.exists === false && (
            <Text style={styles.noDataText}>No risk data found for this IP. It has not been seen by the gateway yet.</Text>
          )}
        </View>
      )}

      {/* ── Block Status Card ────────────────────────────────────────── */}
      {block && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>BLOCK STATUS</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: block.blocked ? '#f44336' : '#4caf50' }]} />
            <Text style={[styles.statusText, { color: block.blocked ? '#f44336' : '#4caf50' }]}>
              {block.blocked ? 'BLOCKED' : 'NOT BLOCKED'}
            </Text>
          </View>
          {block.blocked && block.unblocksIn && (
            <Text style={styles.unblockTimer}>Unblocks in: {block.unblocksIn}</Text>
          )}
        </View>
      )}

      {/* ── Action Buttons ────────────────────────────────────────────── */}
      {risk && (
        <View style={styles.actionsRow}>
          {block?.blocked && (
            <TouchableOpacity style={styles.actionBtn} onPress={handleUnblock}>
              <Text style={styles.actionBtnText}>UNBLOCK IP</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.actionBtn, styles.dangerBtn]} onPress={handleFullReset}>
            <Text style={[styles.actionBtnText, { color: '#f44336' }]}>FULL RESET</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40 },

  backButton: { marginBottom: 16 },
  backText: { color: colors.onSurfaceVariant, fontSize: 13, letterSpacing: 2, fontWeight: '600' },
  screenTitle: { fontSize: 24, fontWeight: '700', color: colors.primary, letterSpacing: 2, marginBottom: 4 },
  screenSubtitle: { fontSize: 13, color: colors.onSurfaceVariant, letterSpacing: 1, marginBottom: 24 },

  inputRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  input: {
    flex: 1, backgroundColor: colors.surfaceBright, color: colors.onSurface,
    padding: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.outlineVariant,
    fontSize: 15,
  },
  lookupBtn: {
    backgroundColor: colors.primary, borderRadius: 8,
    paddingHorizontal: 20, justifyContent: 'center',
  },
  lookupBtnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 14, letterSpacing: 1 },

  quickAccess: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 24 },
  quickLabel: { fontSize: 10, color: colors.outline, letterSpacing: 1 },
  quickChip: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4,
    borderWidth: 1, borderColor: colors.outlineVariant,
  },
  quickChipText: { fontSize: 12, color: colors.onSurfaceVariant, fontFamily: 'monospace' },

  errorText: { color: colors.error, marginBottom: 16 },

  card: {
    backgroundColor: 'rgba(30, 30, 30, 0.6)', borderRadius: 12,
    padding: 20, marginBottom: 20,
    borderWidth: 1, borderColor: colors.outlineVariant,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: colors.primary, letterSpacing: 2 },
  tierBadge: {
    borderWidth: 1, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 3,
  },
  tierBadgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },

  bigScore: { fontSize: 64, fontWeight: '700', color: colors.onSurface, textAlign: 'center' },
  bigScoreLabel: { fontSize: 11, color: colors.outline, letterSpacing: 2, textAlign: 'center', marginBottom: 8 },

  divider: { height: 1, backgroundColor: colors.outlineVariant, marginVertical: 16 },
  sectionLabel: { fontSize: 11, color: colors.outline, letterSpacing: 2, marginBottom: 12 },

  breakdownGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  breakdownItem: {
    width: '30%', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 8,
    padding: 12, alignItems: 'center',
  },
  breakdownValue: { fontSize: 22, fontWeight: '700', color: colors.onSurface, marginBottom: 2 },
  breakdownLabel: { fontSize: 8, color: colors.onSurfaceVariant, letterSpacing: 1, textAlign: 'center' },
  timestamp: { fontSize: 11, color: colors.outline, marginTop: 12 },
  noDataText: { fontSize: 13, color: colors.onSurfaceVariant, textAlign: 'center', marginTop: 8, lineHeight: 18 },

  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  unblockTimer: { fontSize: 13, color: colors.onSurfaceVariant, marginTop: 8 },

  actionsRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  actionBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 8,
    borderWidth: 1, borderColor: colors.primary, alignItems: 'center',
  },
  actionBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13, letterSpacing: 1 },
  dangerBtn: { borderColor: '#f44336' },
});
