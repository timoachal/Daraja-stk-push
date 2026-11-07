# Safaricom M-Pesa Daraja STK Push Integration

A complete, production-ready full-stack integration of **Safaricom Lipa Na M-Pesa Online (STK Push)** featuring:
- **Backend**: Built with **Cloudflare Workers** and **Hono** framework (`backend/`).
- **Frontend**: Built with **React**, **Vite**, **TypeScript**, and modern **Tailwind CSS** (`frontend/`).
- **Interactive Transactions Dashboard**: Real-time transaction statuses, M-Pesa receipt verification, status queries, and raw Daraja webhook callback inspection.
- **Daraja Sandbox Simulator**: Built-in test simulator allowing instant full-stack callback testing without waiting for an active public tunnel.

---

## 📁 Project Architecture

```
STK/
├── backend/                       # Cloudflare Workers + Hono backend
│   ├── src/
│   │   ├── index.ts               # Hono app routes & webhook callback handler
│   │   ├── mpesa.ts               # Daraja OAuth, STK Push, & Query logic
│   │   ├── store.ts               # KV / memory transaction repository
│   │   └── types.ts               # TypeScript interfaces
│   ├── .dev.vars                  # Local environment secrets (ignored in git)
│   ├── .dev.vars.example          # Template for credentials
│   ├── wrangler.jsonc             # Cloudflare Workers configuration
│   └── package.json
│
├── frontend/                      # React + Vite application
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.tsx         # Top bar with environment badge
│   │   │   ├── PaymentForm.tsx    # Lipa Na M-Pesa payment terminal
│   │   │   ├── STKPushModal.tsx   # Live phone prompt simulation & poller
│   │   │   ├── Dashboard.tsx      # Metrics, transactions table, & filters
│   │   │   ├── TransactionModal.tsx # Full detail & raw JSON inspector
│   │   │   └── DarajaGuide.tsx    # Interactive Daraja setup walkthrough
│   │   ├── App.tsx
│   │   └── types.ts
│   ├── vite.config.ts             # Proxies /api requests to local worker
│   └── package.json
└── README.md
```

---

## 🚀 Quick Start (Running Locally)

### 1. Start the Cloudflare Hono Backend
Open a terminal in `backend/`:
```bash
cd backend
npm install
npm run dev
```
The Cloudflare Worker will start on `http://127.0.0.1:8787`.

### 2. Start the React Frontend
Open another terminal in `frontend/`:
```bash
cd frontend
npm install
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## 🔑 Safaricom Daraja Credentials Setup

1. Register or log in to the official [Safaricom Daraja Developer Portal](https://developer.safaricom.co.ke/).
2. Navigate to **My Apps** &gt; **Create App**.
3. Name your app (e.g. `MyStoreApp`) and enable the **Lipa Na M-Pesa Sandbox** checkbox.
4. Copy your **Consumer Key** and **Consumer Secret**.
5. Paste them into `backend/.dev.vars`:
   ```ini
   MPESA_ENVIRONMENT=sandbox
   MPESA_SHORTCODE=174379
   MPESA_PASSKEY=bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919
   MPESA_CONSUMER_KEY=your_consumer_key_here
   MPESA_CONSUMER_SECRET=your_consumer_secret_here
   MPESA_CALLBACK_URL=https://your-domain.com/api/mpesa/callback
   ```

---

## 📱 Payment Methods Supported

### 1. Lipa Na M-Pesa Online (STK Push / Express)
* Triggered directly from the website.
* Safaricom sends an instant pop-up prompt to the customer's phone asking for their M-Pesa PIN.
* Webhook endpoint: `/api/mpesa/callback`

### 2. Manual SIM Toolkit / Paybill (C2B)
* Customer opens their phone SIM Toolkit / M-Pesa App / `*334#`.
* Manually selects **Lipa na M-Pesa** &rarr; **Pay Bill** and enters your Shortcode and Account Reference.
* Safaricom hits your validation endpoint (`/api/mpesa/c2b/validation`) and confirmation endpoint (`/api/mpesa/c2b/confirmation`) automatically.
* Included in UI: 1-click copy buttons for Paybill & Account Reference, live webhook listener, and sandbox test simulator.

---

## 🌐 Handling Webhook Callbacks (Local vs Production)

When a customer enters their PIN on their phone, Safaricom sends an asynchronous HTTP POST request to your `CallBackURL`.

### Local Development:
Safaricom cannot reach `localhost` directly. You have two options:
- **Option 1 (Fastest - Built-in Simulator)**: Click *"Simulate PIN OK"* or *"Simulate Cancel"* in the UI modal or dashboard.
- **Option 2 (Real Phone Callbacks via Cloudflare Tunnel)**:
  ```bash
  npx cloudflared tunnel --url http://127.0.0.1:8787
  ```
  Copy the generated `https://xxxx.trycloudflare.com` URL and set `MPESA_CALLBACK_URL=https://xxxx.trycloudflare.com/api/mpesa/callback` in `backend/.dev.vars`.

---

## ☁️ Deploying to Cloudflare Workers

1. Log in to your Cloudflare account via Wrangler:
   ```bash
   cd backend
   npx wrangler login
   ```
2. Store your Daraja secrets securely in Cloudflare:
   ```bash
   npx wrangler secret put MPESA_CONSUMER_KEY
   npx wrangler secret put MPESA_CONSUMER_SECRET
   ```
3. Deploy to Cloudflare's global edge:
   ```bash
   npm run deploy
   ```
4. Build the React frontend for deployment:
   ```bash
   cd ../frontend
   npm run build
   ```
   Deploy the `frontend/dist` directory to Cloudflare Pages, Vercel, or Netlify.

---

## 🏢 Moving to Production (Go-Live)

1. On the Daraja portal, click **Go Live**.
2. Select your business type (Paybill or Till Number) and upload required KYC verification documents.
3. Retrieve your live **Production Consumer Key**, **Consumer Secret**, and **Passkey**.
4. In your Cloudflare Worker settings or secrets:
   - Change `MPESA_ENVIRONMENT=production`
   - Set `MPESA_SHORTCODE` to your live Paybill or Buy Goods Till number.
   - Set `MPESA_PASSKEY` to the live passkey issued by Safaricom.
   - The backend automatically switches the Daraja endpoint to `https://api.safaricom.co.ke`!

