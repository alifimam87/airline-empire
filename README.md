# ✈️ AIRLINE EMPIRE
## Aviation Management & Tycoon Simulation Game

A deep, realistic airline management simulator built with **Next.js 14**, **TypeScript**, **Tailwind CSS**, and **React Leaflet**.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm or pnpm

### Installation

```bash
cd airline-empire
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000)

---

## 🎮 Gameplay Overview

You are the **Founder, Owner, and CEO** of an airline. Build from a startup to a global carrier.

### Game Stages
| Stage | Requirements |
|-------|-------------|
| ✈️ Startup | < 5 routes, < 10 aircraft |
| 🛫 Regional | 5+ routes, 10+ aircraft, $1M/month revenue |
| 🌐 National | 15+ routes, 25+ aircraft, $10M/month revenue |
| 🌍 International | 30+ routes, 50+ aircraft, $50M/month revenue |
| 🌎 Global | 60+ routes, 100+ aircraft, $200M/month revenue |

---

## 🏗️ Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── layout/             # GameLayout, Sidebar, TopBar
│   ├── screens/            # Main game screens
│   ├── dashboard/          # Dashboard components
│   ├── fleet/              # Fleet management
│   ├── routes/             # Route management
│   ├── airports/           # Airport management
│   ├── finance/            # Financial components
│   ├── map/                # Leaflet map
│   ├── competitors/        # Competitor system
│   └── ui/                 # Reusable UI components
├── engine/                 # Simulation engine (pure logic)
│   ├── SimulationEngine.ts
│   ├── MarketSimulator.ts
│   ├── FinancialEngine.ts
│   ├── CompetitorAI.ts
│   ├── RouteSimulator.ts
│   └── AircraftManager.ts
├── store/                  # Zustand state management
│   ├── gameStore.ts
│   └── uiStore.ts
├── hooks/                  # React hooks
│   ├── useSimulation.ts
│   ├── useFinancials.ts
│   ├── useRoutes.ts
│   └── useFleet.ts
├── data/                   # Static game data
│   ├── airports.ts         # 80+ real airports
│   ├── aircraft.ts         # 25+ real aircraft models
│   ├── competitors.ts      # AI competitor airlines
│   └── gameConfig.ts       # Game configuration
├── types/                  # TypeScript types
│   ├── index.ts
│   └── game.ts
└── lib/                    # Utilities
    ├── saveGame.ts
    └── utils.ts
```

---

## ✈️ Aircraft Roster

### Regional Aircraft
- Bombardier Q400 (78 seats)
- ATR 72-600 (70 seats)
- Embraer E175 (80 seats)
- Embraer E190 (100 seats)

### Narrow-Body
- Boeing 737-800 (162 seats)
- Boeing 737 MAX 8 (178 seats)
- Airbus A320neo (165 seats)
- Airbus A321neo (194 seats)

### Wide-Body
- Boeing 787-8 Dreamliner (242 seats)
- Boeing 787-9 Dreamliner (296 seats)
- Airbus A330-300 (290 seats)
- Airbus A350-900 (325 seats)

### Long-Haul / VLGA
- Boeing 777-300ER (396 seats)
- Boeing 777X-9 (426 seats)
- Airbus A380-800 (555 seats)

---

## 💰 Financial Model

Realistic economics:
- **Fuel**: ~$0.80/liter (fluctuates with market events)
- **Break-even load factor**: typically 65-70%
- **Aircraft depreciation**: ~5% per year
- **Maintenance**: 15-20% of aircraft value per year
- **Airport fees**: $1,000–$50,000 per landing

---

## 🛠️ Tech Stack

| Technology | Purpose |
|-----------|---------|
| Next.js 14 | Framework |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| Zustand | State management |
| React Leaflet | Interactive world map |
| Recharts | Financial charts |
| Lucide React | Icons |
| Radix UI | Accessible components |

---

## 🎯 Key Features

- **Real-time simulation**: Game runs continuously with configurable speed (1x, 2x, 4x, 8x)
- **Realistic economics**: Every decision has financial consequences
- **AI Competitors**: 8 independent airlines that grow, compete, and can go bankrupt
- **World Map**: Interactive Leaflet map with all 80+ airports and your routes
- **Deep financial system**: P&L, cash flow, balance sheet, loans
- **Fleet management**: Purchase, lease, configure, and maintain aircraft
- **Market simulation**: Demand varies by season, economy, competition, and pricing
- **Save system**: Auto-save with multiple save slots

---

## 📝 License

Built for simulation and educational purposes.
