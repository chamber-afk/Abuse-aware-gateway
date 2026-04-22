# Abuse-Aware API Gateway

An intelligent API gateway built with Node.js that protects backend services
from abuse using adaptive rate limiting, real-time risk scoring, and a
Kafka-based event streaming pipeline.

## Architecture

Client → API Gateway → Fake Product API
↓
Kafka topic (gateway-access-logs)
↓
Risk Engine (Kafka consumer)
↓
Redis (risk scores)
↑
Gateway reads scores → adapts limits

## Tech Stack

- **Runtime**: Node.js + Express
- **Cache/State**: Redis (rate limiting, risk scores, hard blocks)
- **Streaming**: Apache Kafka (access log pipeline)
- **In-Memory Cache**: Custom LRU implementation
- **Logging**: Winston (structured JSON)
- **Infrastructure**: Docker + Docker Compose

## Features

### Rate Limiting

- **Token Bucket** algorithm for burst control
- **Sliding Window** algorithm for accurate per-minute limits
- Both use Lua scripts in Redis for atomic, race-condition-free operations
- Separate tighter limits on the login endpoint

### Risk Engine

- Kafka consumer reads every access log in real time
- Scores each IP based on: login failure rate, user-agent switching,
  endpoint scatter, request spikes, and block rate
- Scores persist in Redis and accumulate over time
- Automatic decay for good behaviour

### Adaptive Control

Four risk tiers with automatic limit adjustment:

| Score  | Tier       | Limits               | Extra          |
| ------ | ---------- | -------------------- | -------------- |
| 0–30   | Normal     | 60 req/min, burst 20 | None           |
| 31–60  | Suspicious | 30 req/min, burst 10 | +200ms delay   |
| 61–80  | High risk  | 10 req/min, burst 5  | +1s delay      |
| 81–100 | Critical   | Hard blocked         | 403 for 10 min |

### LRU Cache

- In-process cache reduces Redis reads by ~90% for hot keys
- Custom stampede protection prevents thundering herd on cache expiry
- 500 client capacity, 3s TTL for risk scores

## Getting Started

### Prerequisites

- Node.js v18+
- Docker + Docker Compose

### Setup

```bash
# Clone the repo
git clone https://github.com/yourusername/abuse-aware-gateway
cd abuse-aware-gateway/backend

# Install dependencies and start infrastructure
npm run setup

# Copy environment variables
cp .env.example .env

# Start the gateway
npm run dev
```

### Run the replay simulation

Open a second terminal while the gateway is running:

```bash
npm run replay
```

This simulates three concurrent clients:

- **Normal user** — browses at realistic speed, score stays at 0
- **Attacker** — brute-forces login endpoint, score escalates to 100, gets hard blocked
- **Scanner** — rotates user agents and hits many endpoints, flagged as suspicious

## API Endpoints

### Product API (protected)

GET /api/products List all products
GET /api/products/:id Get single product
POST /api/auth/login Login (strict rate limit)
GET /api/cart View cart
POST /api/cart Add to cart

### Internal / Diagnostics

GET /health Server + Redis health check
GET /internal/cache-stats LRU cache hit rate and stats
GET /internal/risk/:ip Risk profile for an IP
GET /internal/block/:ip Check if IP is hard blocked
DELETE /internal/block/:ip Manually unblock an IP

## Response Headers

Every API response includes:
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 47
X-RateLimit-Window: 60s
X-Risk-Score: 0
X-Risk-Tier: normal

## Project Structure

src/
├── config/ Redis, Kafka, Winston logger config
├── middleware/ Express middleware chain
│ ├── extractClient.js IP + API key extraction
│ ├── riskCheck.js Risk score reading + hard block
│ ├── tokenBucket.js Burst rate limiting (Lua)
│ ├── slidingWindow.js Window rate limiting (Lua)
│ └── requestLogger.js Kafka access log publisher
├── riskEngine/ Kafka consumer + scoring logic
│ ├── consumer.js Batches messages by IP
│ ├── scorer.js Computes risk score signals
│ └── adaptiveLimits.js Score → limit tier mapping
├── cache/ LRU cache with stampede guard
├── kafka/ Kafka producer
├── routes/ Fake Product API endpoints
└── replay/ Traffic simulation script
