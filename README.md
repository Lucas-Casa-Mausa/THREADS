# 🧵 THREADS

> **Interactive Educational Platform for Concurrency Concepts**  
> Full-stack application exploring threads, concurrency, and parallelism through stunning visual animations

[![FastAPI](https://img.shields.io/badge/FastAPI-0.111+-00C7B7?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19+-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17+-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

---

## 🎯 Overview

**THREADS** is an immersive learning experience that transforms abstract concurrency concepts into interactive visual narratives. Through animated SVG threads, split-screen terminal simulations, and an intelligent quiz system, users grasp the difference between concurrency and parallelism in an intuitive way. The interface is in Brazilian Portuguese.

### Why This Project?

- **🎨 Visual-First Learning**: Watch threads weave and interleave in real-time
- **⚡ Modern Stack**: Built with Vite for lightning-fast HMR and Tailwind CSS
- **🧠 Progressive Difficulty**: From concept cards to interactive code terminals
- **📊 Progress & Quiz Tracking**: PostgreSQL 17-backed user progress and quiz analytics
- **🛡️ Secure & Robust**: JWT authentication, rate limiting, and automated CI test suite

---

## ✨ Features

### 🎭 Hero Section — ThreadCanvas
- **SVG Path Animations** powered by Framer Motion
- Threads draw themselves when the page opens
- Mouse parallax effects on desktop (subtle, performance-optimized)
- Color-coded threads representing different execution paths

### 📈 Visual Timeline
- Deterministic scheduler simulation: Sequential vs Concurrent vs Parallel
- I/O-bound and CPU-bound workloads, showing when one core is enough and when more cores pay off
- Running, blocked and waiting states per task, what each core is doing, and total times side by side

### 🏁 Race Condition Lab
- You are the scheduler: step two threads one instruction at a time and lose an update
- Turn on a lock and try to break it again, or run 1,000 random orders
- Runnable Python program for each case

### 🔒 Deadlock Lab
- Two transfers, two locks: choose the order of the steps and make both threads wait forever
- Take the locks in the same order and try to get stuck again, or run 1,000 random orders
- Runnable Python program for each case

### 💻 Split Terminal
- Eight runnable Python programs: sequential, threads, asyncio and processes, each with waiting (I/O) and computing (CPU) work
- Code, sample output and measured total times, showing where each approach helps and where it doesn't
- Syntax highlighting via `shiki` (GitHub Dark theme)

### 🧩 Dynamic Quiz System
- Questions seeded in PostgreSQL and served by the API, which also checks the answers: the quiz needs the backend running
- Instant feedback, with a link back to the lesson when the answer is wrong
- Score tracking, summaries, and historical analytics for authenticated users

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  FRONTEND (React + Vite)                 │
│         Tailwind · Framer Motion · Zustand               │
└──────────────────────┬──────────────────────────────────┘
                       │ REST API (JSON)
                       ▼
┌─────────────────────────────────────────────────────────┐
│                  BACKEND (FastAPI)                       │
│      SQLAlchemy 2 Async · Pydantic · JWT Auth            │
└──────────────────────┬──────────────────────────────────┘
                       │ asyncpg
                       ▼
┌─────────────────────────────────────────────────────────┐
│               DATABASE (PostgreSQL 17+)                  │
│   users · progress · quiz_questions · quiz_results       │
└─────────────────────────────────────────────────────────┘
```

---

## 🚀 Tech Stack

### Frontend
- **Framework**: React 19 + Vite 8
- **Styling**: Tailwind CSS 4 + PostCSS
- **Animations**: Framer Motion 12
- **State Management**: Zustand
- **HTTP Client**: Axios (with auth interceptors)
- **Syntax Highlighting**: Shiki
- **Fonts**: Syne (headings), JetBrains Mono (code)

### Backend
- **Framework**: FastAPI 0.111+
- **Server**: Uvicorn (ASGI)
- **ORM**: SQLAlchemy 2 (Async)
- **Database Driver**: asyncpg 0.31+
- **Migrations**: Alembic
- **Validation**: Pydantic v2
- **Auth**: JWT (`python-jose` + native `bcrypt`)
- **Rate Limiting**: SlowAPI

### Database & DevOps
- **PostgreSQL 17+** (via Docker Compose)
- **CI/CD**: GitHub Actions (automated test runner and build checks on PRs to `main`)

---

## 📦 Installation & Setup

### Prerequisites
- **Node.js** 22.22+ (for frontend)
- **Python** 3.11+ (Python 3.13 recommended)
- **Docker** and Docker Compose

### 1️⃣ Clone the Repository
```bash
git clone https://github.com/Lucas-Casa-Mausa/THREADS.git
cd THREADS
```

### 2️⃣ Start the Database (PostgreSQL 17)
```bash
docker compose up -d
```

### 3️⃣ Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configure environment (the API refuses to start with the placeholder key)
cp .env.example .env
sed -i.bak "s/^SECRET_KEY=.*/SECRET_KEY=$(openssl rand -hex 32)/" .env && rm .env.bak

# Run database migrations
alembic upgrade head

# Start API server
uvicorn app.main:app --reload  # Runs on http://localhost:8000
```

> **Behind a reverse proxy**, tell uvicorn which address to trust, or the rate limits treat all
> visitors as a single one: `FORWARDED_ALLOW_IPS=<proxy IP> uvicorn app.main:app`. It is not needed
> when the proxy runs on the same host. Set it in the environment of the process, not in
> `backend/.env`: uvicorn doesn't read that file, and the API refuses to start with unknown settings.

### 4️⃣ Frontend Setup
```bash
cd frontend
npm install
npm run dev                    # Starts on http://localhost:5173
```

---

## 🌐 API Endpoints

### System & Health
```http
GET    /health                 # Checks API & PostgreSQL connectivity
GET    /                       # API metadata and documentation link
```

### Authentication
```http
POST   /api/auth/register      # Create new user account
POST   /api/auth/login         # Login and receive JWT access token
GET    /api/auth/me            # Get current authenticated user profile
```

### Progress Tracking
```http
GET    /api/progress/{user_id} # Fetch completed sections for user
POST   /api/progress/          # Mark section as complete
```

### Quiz
```http
GET    /api/quiz/questions          # Fetch all active questions (sanitized)
POST   /api/quiz/submit             # Submit answer → receive score & feedback (stored only when logged in)
GET    /api/quiz/results/{user_id} # Get user's quiz submission history
GET    /api/quiz/summary/{user_id} # Get user's score summary & percentage
```

---

## 🧪 Testing & CI Pipeline

### Run Backend Tests (Automated with Pytest)
```bash
cd backend
pytest -v
```
The suite covers health checks, registration and login, JWT handling, progress and quiz
persistence, IDOR protection, input validation and seed idempotency.

By default it runs on in-memory SQLite and skips the concurrency tests, which need a real
PostgreSQL. To run everything, point `TEST_DATABASE_URL` at a **disposable** database
(the suite drops all tables):
```bash
docker compose exec postgres createdb -U threads threads_test
TEST_DATABASE_URL=postgresql+asyncpg://threads:threads123@localhost:5432/threads_test pytest -v
```

### Lint, Test and Build Frontend
```bash
cd frontend
npm run lint
npm test
npm run build
```

### Continuous Integration (CI)
A GitHub Actions workflow is located at [`.github/workflows/ci.yml`](.github/workflows/ci.yml), automatically triggering on pushes to `main` and on every pull request:
- Applies the migrations to PostgreSQL 17 and checks that they match the models
- Runs the backend suite against PostgreSQL, including the concurrency tests
- Lints, tests and builds the frontend from the lockfile

---

## 🗺️ Roadmap

- [x] Core ThreadCanvas animation system
- [x] Interactive Visual Timeline simulation
- [x] Split Terminal with Shiki syntax highlighting
- [x] Quiz with instant feedback, results stored in PostgreSQL 17
- [x] Quiz questions and answers checked by the API
- [x] User authentication (JWT + bcrypt + protected endpoints)
- [x] Automated test suite & GitHub Actions CI pipeline
- [ ] Progress tracking dashboard
- [ ] Dark/Light theme toggle
- [ ] Export quiz results as PDF
- [ ] Multiplayer quiz mode (WebSocket)

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.
