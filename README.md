# Abuse-Aware API Gateway

An intelligent, full-stack application consisting of a robust Node.js API gateway and a modern React Native dashboard. The system protects backend services from abuse using adaptive rate limiting, real-time risk scoring, a Kafka-based event streaming pipeline, and provides an interactive "Attacker Studio" frontend to visualize these defenses in real-time.

## 🏗️ Architecture & Stack

### Backend (Node.js / Express)
- **Cache/State:** Redis (rate limiting, risk scores, hard blocks)
- **Streaming:** Apache Kafka (access log pipeline)
- **In-Memory Cache:** Custom LRU implementation with stampede guards
- **Logging:** Winston (structured JSON)
- **Rate Limiting:** Token Bucket & Sliding Window algorithms via Redis Lua scripts

### Frontend (React Native)
- **Framework:** React Native & Expo / CLI
- **State Management:** Zustand
- **Navigation:** React Navigation v7
- **API Client:** Axios
- **Theme:** Custom Slate & Sky Blue Dark Theme

---

## 🛡️ Key Features

### Backend Risk Engine & Adaptive Limits
- **Real-Time Analysis:** A Kafka consumer reads every access log instantly.
- **Behavioral Scoring:** Scores IPs based on login failure rates, user-agent switching, endpoint scatter (probing), request spikes, and block rates.
- **Adaptive Control:** Automatically throttles users into 4 tiers: `Normal`, `Suspicious`, `High Risk`, and `Critical` (Hard Blocked).

### Frontend Command Center & Attacker Studio
- **System Dashboard:** View LRU Cache stats, Redis health, and gateway uptime.
- **Risk Monitor:** Check live IP block statuses and manually unblock users.
- **Interactive Attacker Studio:** Manually spoof IPs, rotate User-Agents, and launch "Flood" or "Brute Force" attacks directly from the UI to watch the backend mitigation react in real-time.

---

## 🚀 Getting Started

### Prerequisites
- **Node.js:** v18+
- **Docker & Docker Compose** (for Redis & Kafka)
- **React Native Environment** (Xcode / Android Studio)

### 1. Start the Backend Infrastructure

```bash
cd backend

# Install dependencies
npm install

# Start Redis and Kafka via Docker
docker-compose up -d

# Copy environment variables
cp .env.example .env

# Start the Node.js API Gateway
npm run dev
```

### 2. Start the Frontend App

Open a new terminal window.

```bash
cd frontend

# Install dependencies
npm install

# Run on iOS Simulator (Mac only)
npm run ios

# Run on Android Emulator
npm run android
```

---

## 🧪 Testing the Defenses

To see the system in action:
1. Log into the mobile app using standard credentials (e.g., `alice` / `password123`).
2. Navigate to the **Interactive Attacker Studio**.
3. Select an endpoint (like `POST /api/auth/login`).
4. Click **LAUNCH FLOOD**.
5. Watch the **Live Target Perspective** gauge. You will see the backend detect the automated/malicious behavior, rapidly escalate the IP's Risk Score to 100, and immediately intercept further requests with `429 Too Many Requests` or `403 Forbidden` responses.

---

## 📂 Project Structure

```text
abuse-aware-gateway/
├── backend/                  # Node.js API Gateway
│   ├── src/
│   │   ├── cache/            # LRU cache implementation
│   │   ├── config/           # Redis & Kafka configurations
│   │   ├── middleware/       # Rate limiters & Kafka request loggers
│   │   ├── riskEngine/       # Kafka consumer and scoring algorithms
│   │   └── routes/           # Protected API endpoints
│   └── docker-compose.yml    # Infrastructure
└── frontend/                 # React Native Dashboard
    ├── src/
    │   ├── api/              # Axios API clients
    │   ├── navigation/       # AppNavigator
    │   ├── screens/          # Dashboard, Attacker Studio, E-Commerce UI
    │   ├── store/            # Zustand state
    │   └── theme/            # Color palettes
    └── App.tsx               # App entry point
```
