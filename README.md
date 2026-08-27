# Zero-Credit Entitlement & Extension Portal

A production-ready, credential-gated authentication and extension distribution platform with centralized admin controls, multi-device management, granular entitlement validation, and real-time console interception.

---

## Features

- **Centralized Admin Dashboard** (`/admin`):
  - User Provisioning (Set exact duration: Days, Months, Years, or Lifetime).
  - Multi-device entitlement limits per account.
  - Active session monitoring & one-click remote device revocation.
  - Granular password resets and permanent user deletion.
  - Real-time audit logs with IP & User-Agent tracking.
- **Client Web Portal** (`/`):
  - 1-Click Extension Package (.ZIP) compilation with dynamic backend URL embedding.
  - In-browser entitlement credential tester.
  - Real-time device status and quick setup guides for Chrome, Brave, Edge & Opera.
- **Browser Extension (Manifest V3)**:
  - Token-based persistent authentication.
  - Periodic background entitlement heartbeats.
  - Dynamic device ID generation and multi-device concurrency control.
  - Real-time workspace detection and console interception engine.

---

## 🚀 Quick Start (Local Development)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/zerocredit-portal.git
   cd zerocredit-portal
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   ```bash
   cp .env.example .env
   ```

4. **Start the Development Server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## 🌐 Deploy to Vercel (Recommended)

This repository is pre-configured for instant **Vercel** deployment with Vite static hosting and Serverless API functions.

### Step-by-Step Vercel Deployment:

1. **Push your code to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "feat: initial production release"
   git branch -M main
   git remote add origin https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPO_NAME.git
   git push -u origin main
   ```

2. **Import to Vercel**:
   - Go to [Vercel Dashboard](https://vercel.com/new).
   - Click **"Add New..."** -> **"Project"**.
   - Select your GitHub repository and click **Import**.

3. **Configure Environment Variables on Vercel**:
   Under **Environment Variables** in project settings, add:
   - `ADMIN_EMAIL` : `faisalahmed1928@gmail.com` (or your preferred admin email)
   - `ADMIN_PASSWORD` : `19281928` (or your preferred secure password)
   - `JWT_SECRET` : `your-custom-production-secret-key-32-chars-long`

4. **Deploy**:
   - Click **Deploy**.
   - Your site will be live at `https://your-project.vercel.app`.

---

## 🔐 Default Master Admin Credentials

- **Admin Portal**: `/admin`
- **Default Email**: `faisalahmed1928@gmail.com`
- **Default Password**: `19281928`

> ⚠️ **Security Tip**: You can change these anytime in the Admin Dashboard or by setting `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your Vercel Environment Variables.

---

## 🧩 Installing the Browser Extension on Desktop

1. Visit your deployed website (e.g. `https://your-project.vercel.app`).
2. Click **"Download Extension (.ZIP)"**.
3. Extract the downloaded ZIP file to a folder on your computer.
4. Open Chrome / Brave / Edge and navigate to `chrome://extensions`.
5. Enable **"Developer mode"** in the top right corner.
6. Click **"Load unpacked"** and select the extracted folder.
7. Click the extension icon in your browser toolbar, enter your provisioned user credentials, and sign in!

---

## 📦 Project Structure

```
├── api/                  # Vercel Serverless Function entrypoints
│   ├── index.ts          # Serverless Express handler
│   └── server.ts         # Serverless API router
├── src/
│   ├── backend/
│   │   ├── api.ts        # Express REST API endpoints & auth routes
│   │   └── storage.ts    # User, session & audit persistence engine
│   ├── components/
│   │   ├── AdminDashboard.tsx # Comprehensive Admin Control Panel
│   │   └── AdminLogin.tsx     # Admin authentication view
│   ├── extension-source.ts   # Browser Extension Manifest V3 source generator
│   ├── App.tsx          # Main public portal & extension downloader
│   └── types.ts         # TypeScript data structures & contracts
├── server.ts            # Node.js Express + Vite server for local & VPS runtimes
├── vercel.json          # Vercel routing, rewrite & CORS configuration
└── package.json         # Scripts and dependencies
```

---

## 🛠️ Production Build & Verification

```bash
# Type check & lint
npm run lint

# Build production bundle
npm run build

# Start production server
npm start
```
