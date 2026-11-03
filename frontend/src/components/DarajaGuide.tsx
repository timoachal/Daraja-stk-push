import React, { useState } from 'react';
import { ExternalLink, Copy, Check, Key, Globe } from 'lucide-react';
import type { ConfigStatus } from '../types';

interface DarajaGuideProps {
  config: ConfigStatus | null;
}

export const DarajaGuide: React.FC<DarajaGuideProps> = ({ config }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copySnippet = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const devVarsSnippet = `# backend/.dev.vars
MPESA_ENVIRONMENT=sandbox
MPESA_SHORTCODE=174379
MPESA_PASSKEY=bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919
MPESA_CONSUMER_KEY=your_daraja_app_consumer_key_here
MPESA_CONSUMER_SECRET=your_daraja_app_consumer_secret_here

# Local Cloudflare tunnel / ngrok URL for live Safaricom webhook callbacks:
MPESA_CALLBACK_URL=https://your-public-tunnel.trycloudflare.com/api/mpesa/callback`;

  const cloudflaredSnippet = `# In another terminal, expose your local Hono backend (port 8787):
npx cloudflared tunnel --url http://127.0.0.1:8787`;

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-8 animate-fade-in">
      {/* Hero */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
          <Globe className="w-3.5 h-3.5" />
          <span>Safaricom Daraja API Documentation & Step-by-Step Guide</span>
        </div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">
          Integrating M-Pesa STK Push with Cloudflare & Hono
        </h1>
        <p className="text-slate-400 text-sm max-w-2xl mx-auto">
          Follow these practical steps to connect your Daraja developer portal credentials, test STK pushes to real phones, and deploy to Cloudflare Workers.
        </p>
      </div>

      {/* Configuration Status Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
          <Key className="w-4 h-4 text-emerald-400" />
          <span>Current Backend Configuration Status</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-slate-400 block mb-1">Environment</span>
            <span className="font-mono font-bold text-white uppercase">{config?.environment || 'sandbox'}</span>
          </div>
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-slate-400 block mb-1">Business Shortcode</span>
            <span className="font-mono font-bold text-emerald-400">{config?.shortcode || '174379'}</span>
          </div>
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-slate-400 block mb-1">Consumer Key & Secret</span>
            <span
              className={`font-semibold ${config?.configured ? 'text-emerald-400' : 'text-amber-400'}`}
            >
              {config?.configured ? '✓ Configured' : '⚠ Missing in .dev.vars'}
            </span>
          </div>
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-slate-400 block mb-1">Passkey</span>
            <span className="font-semibold text-emerald-400">
              {config?.hasPasskey ? '✓ Standard Sandbox' : 'Missing'}
            </span>
          </div>
        </div>
      </div>

      {/* Step by Step Guide */}
      <div className="space-y-6">
        {/* Step 1 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <span className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center text-sm border border-emerald-500/30">
              1
            </span>
            <h2 className="text-lg font-bold text-white">Get Sandbox Credentials from Safaricom Daraja</h2>
          </div>
          <div className="space-y-3 text-sm text-slate-300 pl-10">
            <p>
              1. Head over to the official Daraja portal:{' '}
              <a
                href="https://developer.safaricom.co.ke/"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 hover:underline inline-flex items-center gap-1 font-semibold"
              >
                https://developer.safaricom.co.ke/
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </p>
            <p>2. Create a free developer account or sign in.</p>
            <p>
              3. Click <strong>My Apps</strong> &gt; <strong>Create App</strong>. Give your app a name and check the box for <strong>Lipa Na M-Pesa Sandbox</strong>.
            </p>
            <p>
              4. Copy your generated <strong className="text-emerald-300">Consumer Key</strong> and <strong className="text-emerald-300">Consumer Secret</strong>.
            </p>
          </div>
        </div>

        {/* Step 2 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <span className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center text-sm border border-emerald-500/30">
              2
            </span>
            <h2 className="text-lg font-bold text-white">Configure Your Local Backend (.dev.vars)</h2>
          </div>
          <div className="space-y-3 text-sm text-slate-300 pl-10">
            <p>
              Open <code className="text-emerald-300 font-mono bg-slate-950 px-1.5 py-0.5 rounded">backend/.dev.vars</code> (or copy from <code className="text-emerald-300 font-mono bg-slate-950 px-1.5 py-0.5 rounded">.dev.vars.example</code>) and paste your credentials:
            </p>
            <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800">
              <div className="px-4 py-2 bg-slate-850 border-b border-slate-800 flex justify-between items-center text-xs text-slate-400 font-mono">
                <span>backend/.dev.vars</span>
                <button
                  onClick={() => copySnippet('devvars', devVarsSnippet)}
                  className="hover:text-white flex items-center gap-1"
                >
                  {copiedId === 'devvars' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === 'devvars' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-emerald-300/90 overflow-x-auto">
                {devVarsSnippet}
              </pre>
            </div>
          </div>
        </div>

        {/* Step 3 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <span className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center text-sm border border-emerald-500/30">
              3
            </span>
            <h2 className="text-lg font-bold text-white">Receiving Real Callbacks from Safaricom (Webhook Tunnel)</h2>
          </div>
          <div className="space-y-3 text-sm text-slate-300 pl-10">
            <p>
              When a customer completes or cancels a payment on their phone, Safaricom's servers make an HTTP POST request to your <strong>CallBackURL</strong>.
            </p>
            <p>
              Because Safaricom cannot reach <code className="text-slate-400 bg-slate-950 px-1 py-0.5 rounded">localhost</code> directly, you can either:
            </p>
            <ul className="list-disc list-inside space-y-2 text-xs sm:text-sm text-slate-300">
              <li>
                <strong>Option A (Zero Setup with Simulator):</strong> Use our built-in <em>"Simulate PIN OK"</em> button in the payment modal and dashboard to test full callback handling instantly!
              </li>
              <li>
                <strong>Option B (Cloudflare Tunnel - Recommended):</strong> Expose your local Hono worker to a live public HTTPS URL with one free command:
              </li>
            </ul>
            <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800">
              <div className="px-4 py-2 bg-slate-850 border-b border-slate-800 flex justify-between items-center text-xs text-slate-400 font-mono">
                <span>Terminal (Tunnel)</span>
                <button
                  onClick={() => copySnippet('tunnel', cloudflaredSnippet)}
                  className="hover:text-white flex items-center gap-1"
                >
                  {copiedId === 'tunnel' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === 'tunnel' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-emerald-300/90 overflow-x-auto">
                {cloudflaredSnippet}
              </pre>
            </div>
            <p className="text-xs text-slate-400">
              Copy the generated <code className="text-emerald-300">https://xxxx.trycloudflare.com</code> URL and append <code className="text-emerald-300">/api/mpesa/callback</code> into your <code className="text-emerald-300">.dev.vars</code> as <code className="text-emerald-300">MPESA_CALLBACK_URL</code>.
            </p>
          </div>
        </div>

        {/* Step 4 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <span className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center text-sm border border-emerald-500/30">
              4
            </span>
            <h2 className="text-lg font-bold text-white">Deploying to Cloudflare Workers</h2>
          </div>
          <div className="space-y-3 text-sm text-slate-300 pl-10">
            <p>
              When ready to deploy your Hono backend to Cloudflare's global edge network:
            </p>
            <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 font-mono text-xs text-emerald-300/90 space-y-2">
              <p># 1. Login to Cloudflare</p>
              <p className="text-white">npx wrangler login</p>
              <p># 2. Add your secrets to Cloudflare</p>
              <p className="text-white">npx wrangler secret put MPESA_CONSUMER_KEY</p>
              <p className="text-white">npx wrangler secret put MPESA_CONSUMER_SECRET</p>
              <p># 3. Deploy in seconds</p>
              <p className="text-white">npm run deploy</p>
            </div>
          </div>
        </div>

        {/* Step 5: Going to Production */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <span className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center text-sm border border-emerald-500/30">
              5
            </span>
            <h2 className="text-lg font-bold text-white">Transitioning to Production (Go-Live)</h2>
          </div>
          <div className="space-y-3 text-sm text-slate-300 pl-10">
            <p>To accept real money into your Safaricom Business Paybill or Till:</p>
            <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-slate-300">
              <li>Log in to the Daraja portal and click <strong>Go Live</strong>.</li>
              <li>Provide your registered Safaricom Paybill / Till Number and Business Administrator details (KYC).</li>
              <li>Safaricom will issue your production <strong>Consumer Key</strong>, <strong>Consumer Secret</strong>, and live <strong>Passkey</strong>.</li>
              <li>
                In your backend environment, set <code className="text-emerald-300">MPESA_ENVIRONMENT=production</code> and your live Shortcode and Passkey. The codebase automatically points to Safaricom's production endpoint: <code className="text-slate-400">https://api.safaricom.co.ke</code>!
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
