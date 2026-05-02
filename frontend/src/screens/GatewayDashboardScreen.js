import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { colors } from '../theme/colors';
import { fetchHealth, fetchCacheStats } from '../api/gatewayClient';

// ── Tier config (mirrors backend adaptiveLimits.js) ────────────────────────
const TIERS = [
  { name: 'normal',     range: '0–30',   color: '#4caf50', windowMax: 60, burstMax: 20, refillRate: 5,   throttle: '0ms',    block: false },
  { name: 'suspicious', range: '31–60',  color: '#ff9800', windowMax: 30, burstMax: 10, refillRate: 2,   throttle: '200ms',  block: false },
  { name: 'high-risk',  range: '61–80',  color: '#f44336', windowMax: 10, burstMax: 5,  refillRate: 0.5, throttle: '1000ms', block: false },
  { name: 'critical',   range: '81–100', color: '#b71c1c', windowMax: 3,  burstMax: 2,  refillRate: 0.1, throttle: '—',      block: true  },
];

export default function GatewayDashboardScreen({ navigation }) {
  const [health, setHealth] = useState(null);
  const [cache, setCache] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [h, c] = await Promise.all([fetchHealth(), fetchCacheStats()]);
      setHealth(h);
      setCache(c);
    } catch (err) {
      setHealth({ status: 'unreachable', error: err.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = () => { setRefreshing(true); loadData(); };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* ── Header ────────────────────────────────────────────────────── */}
      <Text style={styles.screenTitle}>GATEWAY COMMAND CENTER</Text>
      <Text style={styles.screenSubtitle}>Abuse-Aware API Gateway — Admin Panel</Text>

      {/* ── Health Card ───────────────────────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>SYSTEM HEALTH</Text>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Gateway</Text>
          <View style={[styles.statusDot, { backgroundColor: health?.status === 'ok' ? '#4caf50' : '#f44336' }]} />
          <Text style={[styles.statusValue, { color: health?.status === 'ok' ? '#4caf50' : '#f44336' }]}>
            {health?.status?.toUpperCase() || 'UNKNOWN'}
          </Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Redis</Text>
          <View style={[styles.statusDot, { backgroundColor: health?.dependencies?.redis === 'ok' ? '#4caf50' : '#f44336' }]} />
          <Text style={[styles.statusValue, { color: health?.dependencies?.redis === 'ok' ? '#4caf50' : '#f44336' }]}>
            {health?.dependencies?.redis?.toUpperCase() || 'UNKNOWN'}
          </Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Uptime</Text>
          <Text style={styles.statusValue}>
            {health?.uptime ? `${Math.floor(health.uptime / 60)}m ${Math.floor(health.uptime % 60)}s` : '—'}
          </Text>
        </View>
      </View>

      {/* ── Cache Stats ───────────────────────────────────────────────── */}
      {cache?.cache && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>LRU CACHE</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{cache.cache.size || 0}</Text>
              <Text style={styles.statLabel}>ENTRIES</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{cache.cache.hits || 0}</Text>
              <Text style={styles.statLabel}>HITS</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{cache.cache.misses || 0}</Text>
              <Text style={styles.statLabel}>MISSES</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>
                {(cache.cache.hits + cache.cache.misses) > 0
                  ? `${((cache.cache.hits / (cache.cache.hits + cache.cache.misses)) * 100).toFixed(0)}%`
                  : '—'}
              </Text>
              <Text style={styles.statLabel}>HIT RATE</Text>
            </View>
          </View>
        </View>
      )}

      {/* ── Risk Tiers Reference ──────────────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>ADAPTIVE RATE LIMIT TIERS</Text>
        <Text style={styles.cardDescription}>
          The gateway dynamically adjusts rate limits based on each client's risk score.
        </Text>
        {TIERS.map((tier) => (
          <View key={tier.name} style={[styles.tierRow, { borderLeftColor: tier.color }]}>
            <View style={styles.tierHeader}>
              <Text style={[styles.tierName, { color: tier.color }]}>{tier.name.toUpperCase()}</Text>
              <Text style={styles.tierRange}>Score {tier.range}</Text>
            </View>
            <View style={styles.tierStats}>
              <Text style={styles.tierStat}>Window: {tier.windowMax} req/min</Text>
              <Text style={styles.tierStat}>Burst: {tier.burstMax}</Text>
              <Text style={styles.tierStat}>Refill: {tier.refillRate}/s</Text>
              <Text style={styles.tierStat}>Throttle: {tier.throttle}</Text>
              {tier.block && <Text style={[styles.tierStat, { color: '#f44336' }]}>HARD BLOCK</Text>}
            </View>
          </View>
        ))}
      </View>

      {/* ── Navigation Cards ──────────────────────────────────────────── */}
      <TouchableOpacity style={styles.navCard} onPress={() => navigation.navigate('RiskMonitor')}>
        <Text style={styles.navCardTitle}>IP RISK MONITOR</Text>
        <Text style={styles.navCardDesc}>Look up risk scores, block status, and manage IPs</Text>
        <Text style={styles.navCardArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navCard} onPress={() => navigation.navigate('AttackerStudio')}>
        <Text style={styles.navCardTitle}>INTERACTIVE ATTACKER STUDIO</Text>
        <Text style={styles.navCardDesc}>Manually craft and launch abusive requests to see the real-time gateway defense perspective</Text>
        <Text style={styles.navCardArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navCard} onPress={() => navigation.navigate('Simulation')}>
        <Text style={styles.navCardTitle}>AUTOMATED SIMULATION</Text>
        <Text style={styles.navCardDesc}>Run automated multi-actor simulations</Text>
        <Text style={styles.navCardArrow}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navCard} onPress={() => navigation.navigate('Catalog')}>
        <Text style={styles.navCardTitle}>E-COMMERCE FRONTEND</Text>
        <Text style={styles.navCardDesc}>Browse the protected product catalog</Text>
        <Text style={styles.navCardArrow}>→</Text>
      </TouchableOpacity>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },

  screenTitle: {
    fontSize: 26, fontWeight: '700', color: colors.primary,
    letterSpacing: 2, marginBottom: 4,
  },
  screenSubtitle: {
    fontSize: 14, color: colors.onSurfaceVariant, letterSpacing: 1,
    marginBottom: 32, textTransform: 'uppercase',
  },

  card: {
    backgroundColor: 'rgba(30, 30, 30, 0.6)', borderRadius: 12,
    padding: 20, marginBottom: 20,
    borderWidth: 1, borderColor: colors.outlineVariant,
  },
  cardTitle: {
    fontSize: 14, fontWeight: '700', color: colors.primary,
    letterSpacing: 2, marginBottom: 16,
  },
  cardDescription: {
    fontSize: 13, color: colors.onSurfaceVariant, marginBottom: 16, lineHeight: 18,
  },

  statusRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 12,
  },
  statusLabel: {
    color: colors.onSurfaceVariant, fontSize: 14, width: 80,
  },
  statusDot: {
    width: 8, height: 8, borderRadius: 4, marginRight: 8,
  },
  statusValue: {
    color: colors.onSurface, fontSize: 14, fontWeight: '600',
  },

  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12,
  },
  statBox: {
    flex: 1, minWidth: '40%', backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 8, padding: 16, alignItems: 'center',
  },
  statValue: {
    fontSize: 28, fontWeight: '700', color: colors.primary, marginBottom: 4,
  },
  statLabel: {
    fontSize: 10, color: colors.onSurfaceVariant, letterSpacing: 2, fontWeight: '600',
  },

  tierRow: {
    borderLeftWidth: 3, paddingLeft: 12, marginBottom: 16,
  },
  tierHeader: {
    flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6,
  },
  tierName: { fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  tierRange: { fontSize: 12, color: colors.outline },
  tierStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tierStat: {
    fontSize: 11, color: colors.onSurfaceVariant,
    backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4,
  },

  navCard: {
    backgroundColor: 'rgba(30, 30, 30, 0.6)', borderRadius: 12,
    padding: 20, marginBottom: 16,
    borderWidth: 1, borderColor: colors.outlineVariant,
    position: 'relative',
  },
  navCardTitle: {
    fontSize: 16, fontWeight: '700', color: colors.onSurface,
    letterSpacing: 1, marginBottom: 6,
  },
  navCardDesc: {
    fontSize: 13, color: colors.onSurfaceVariant, lineHeight: 18, paddingRight: 30,
  },
  navCardArrow: {
    position: 'absolute', right: 20, top: '50%',
    fontSize: 24, color: colors.primary, fontWeight: '700',
  },
});
