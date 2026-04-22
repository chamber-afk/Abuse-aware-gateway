const TIERS = [
  {
    name: "normal",
    minScore: 0,
    maxScore: 30,
    windowMax: 60,
    burstMax: 20,
    refillRate: 5,
    throttleMs: 0,
    forceReauth: false,
    hardBlock: false, 
  },
  {
    name: "suspicious",
    minScore: 31,
    maxScore: 60,
    windowMax: 30,
    burstMax: 10,
    refillRate: 2,
    throttleMs: 200,
    forceReauth: false,
    hardBlock: false,
  },
  {
    name: "high-risk",
    minScore: 61,
    maxScore: 80,
    windowMax: 10,
    burstMax: 5,
    refillRate: 0.5,
    throttleMs: 1000,
    forceReauth: false,
    hardBlock: false,
  },
  {
    name: "critical",
    minScore: 81,
    maxScore: 100,
    windowMax: 3,
    burstMax: 2,
    refillRate: 0.1,
    throttleMs: 0, 
    forceReauth: false, 
    hardBlock: true, 
  },
];

function getLimitsForScore(score) {
  const tier = TIERS.find((t) => score >= t.minScore && score <= t.maxScore);
  return tier || TIERS[0];
}

function getTierName(score) {
  return getLimitsForScore(score).name;
}

module.exports = { getLimitsForScore, getTierName, TIERS };
