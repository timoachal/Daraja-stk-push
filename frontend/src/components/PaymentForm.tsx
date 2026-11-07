import React, { useState } from 'react';
import {
  Smartphone,
  ShieldCheck,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  Zap,
  Radio,
} from 'lucide-react';
import type { ConfigStatus, Transaction } from '../types';

interface PaymentFormProps {
  config: ConfigStatus | null;
  onPaymentSuccess: (tx: Transaction) => void;
  openModalForTransaction: (tx: Transaction) => void;
  onViewDashboard: () => void;
}

export const PaymentForm: React.FC<PaymentFormProps> = ({
  config,
  onPaymentSuccess,
  openModalForTransaction,
  onViewDashboard,
}) => {
  const [paymentMode, setPaymentMode] = useState<'stk' | 'c2b'>('stk');
  const [phone, setPhone] = useState('0712345678');
  const [amount, setAmount] = useState('1');
  const [accountRef, setAccountRef] = useState('ORDER-101');
  const [desc, setDesc] = useState('Payment for Goods');
  const [loading, setLoading] = useState(false);
  const [simulatingC2B, setSimulatingC2B] = useState(false);
  const [testingTunnel, setTestingTunnel] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [c2bSuccessTx, setC2bSuccessTx] = useState<Transaction | null>(null);

  const quickAmounts = [1, 50, 100, 500, 1000, 2500];
  const shortcode = config?.shortcode || '174379';

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Live polling listener when on C2B tab to detect real incoming payments for this accountRef
  React.useEffect(() => {
    if (paymentMode !== 'c2b') return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch('/api/mpesa/transactions');
        if (res.ok) {
          const data = await res.json();
          if (data.transactions && Array.isArray(data.transactions)) {
            // Find if any recent C2B payment matches our accountRef
            const match = data.transactions.find(
              (t: Transaction) =>
                t.paymentMethod === 'C2B_PAYBILL' &&
                (t.accountReference.toLowerCase() === accountRef.toLowerCase() ||
                  (c2bSuccessTx && t.id === c2bSuccessTx.id))
            );
            if (match && (!c2bSuccessTx || match.id !== c2bSuccessTx.id)) {
              setC2bSuccessTx(match);
              onPaymentSuccess(match);
            }
          }
        }
      } catch (e) {
        // quiet polling error
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [paymentMode, accountRef, c2bSuccessTx, onPaymentSuccess]);

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    setErrorMessage(null);
  };

  const isKenyanPhoneValid = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    return (
      ((clean.startsWith('07') || clean.startsWith('01')) && clean.length === 10) ||
      (clean.startsWith('254') && clean.length === 12) ||
      ((clean.startsWith('7') || clean.startsWith('1')) && clean.length === 9)
    );
  };

  const handleSTKSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount < 1) {
      setErrorMessage('Amount must be at least 1 KES');
      return;
    }

    if (!isKenyanPhoneValid(phone)) {
      setErrorMessage('Please enter a valid Kenyan phone number (e.g., 0712345678 or 0112345678).');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/mpesa/stkpush', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          amount: numAmount,
          accountReference: accountRef || 'Payment',
          transactionDesc: desc || 'Mpesa Payment',
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to trigger STK Push');
      }

      onPaymentSuccess(data.transaction);
      openModalForTransaction(data.transaction);
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error connecting to backend');
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateC2BPayment = async (andViewDashboard = false) => {
    setSimulatingC2B(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/mpesa/c2b/simulate-local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone || '0712345678',
          amount: parseFloat(amount || '100'),
          accountReference: accountRef || 'INV-101',
          firstName: 'John',
          lastName: 'Mugo',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to simulate C2B payment');
      }

      setC2bSuccessTx(data.transaction);
      onPaymentSuccess(data.transaction);

      if (andViewDashboard) {
        onViewDashboard();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to simulate manual Paybill payment');
    } finally {
      setSimulatingC2B(false);
    }
  };

  const handleDarajaSandboxTunnelTest = async () => {
    setTestingTunnel(true);
    setErrorMessage(null);
    try {
      // 1. Register tunnel with Safaricom C2B
      const regRes = await fetch('/api/mpesa/c2b/register', { method: 'POST' });
      const regData = await regRes.json();
      if (!regRes.ok || !regData.success) {
        throw new Error(regData.error || 'Failed to register C2B URLs with Safaricom');
      }

      // 2. Trigger Safaricom Sandbox to post a real payment through our Cloudflare Tunnel
      const simRes = await fetch('/api/mpesa/c2b/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(amount || '100'),
          phone: phone || '0708374149',
          accountReference: accountRef || 'INV-101',
        }),
      });

      const simData = await simRes.json();
      if (!simRes.ok || !simData.success) {
        throw new Error(simData.error || 'Failed to trigger Daraja Sandbox C2B simulation');
      }

      // Allow 1.5 seconds for Safaricom to hit the tunnel callback, then redirect to Dashboard
      setTimeout(() => {
        onViewDashboard();
      }, 1500);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error communicating with Daraja C2B through tunnel');
    } finally {
      setTestingTunnel(false);
    }
  };

  const phoneValid = isKenyanPhoneValid(phone);

  return (
    <div className="max-w-xl mx-auto py-8 px-4">
      {/* Mode Switcher Tabs */}
      <div className="flex bg-slate-900 p-1.5 rounded-2xl border border-slate-800 mb-4 shadow-lg">
        <button
          type="button"
          onClick={() => {
            setPaymentMode('stk');
            setC2bSuccessTx(null);
          }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            paymentMode === 'stk'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span>STK Push (Auto Prompt)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPaymentMode('c2b');
            setC2bSuccessTx(null);
          }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            paymentMode === 'c2b'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Manual SIM Toolkit (Paybill)</span>
        </button>
      </div>

      {/* Branded Card Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-green-600 rounded-t-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
        <div className="flex items-center justify-between mb-3 relative z-10">
          <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-bold tracking-wide uppercase">
            {paymentMode === 'stk' ? 'Lipa Na M-Pesa Online' : 'M-Pesa Paybill (C2B)'}
          </span>
          <span className="text-xs bg-black/20 px-2.5 py-1 rounded-full font-mono">
            {paymentMode === 'stk' ? 'Express STK Push' : 'SIM Toolkit / USSD'}
          </span>
        </div>
        <h2 className="text-2xl font-black tracking-tight mb-1">
          {paymentMode === 'stk' ? 'Make M-Pesa Payment' : 'Pay via M-Pesa SIM Toolkit'}
        </h2>
        <p className="text-emerald-100 text-xs sm:text-sm">
          {paymentMode === 'stk'
            ? 'Enter your phone number and an instant SIM toolkit prompt will appear on your screen.'
            : 'Open M-Pesa on your phone, navigate to Lipa Na M-Pesa > Paybill, and enter the details below.'}
        </p>
      </div>

      {/* Main Form Body */}
      <div className="bg-slate-900 border-x border-b border-slate-800 rounded-b-3xl p-6 shadow-2xl space-y-6">
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-300 text-sm animate-fade-in">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Notice</p>
              <p className="text-xs text-rose-200/90 mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* MODE 1: STK PUSH (Automatic prompt on phone)                  */}
        {/* ------------------------------------------------------------- */}
        {paymentMode === 'stk' && (
          <form onSubmit={handleSTKSubmit} className="space-y-5">
            {/* Phone Number Field */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                Safaricom Phone Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <span className="text-sm font-semibold text-slate-400 mr-1.5">🇰🇪 +254</span>
                  <span className="h-4 w-[1px] bg-slate-700"></span>
                </div>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="0712345678 or 0112345678"
                  className={`w-full pl-28 pr-10 py-3 bg-slate-950 border ${
                    phoneValid ? 'border-emerald-500/50 focus:border-emerald-500' : 'border-slate-700 focus:border-slate-500'
                  } rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-sm font-medium transition-all`}
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                  {phoneValid ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Smartphone className="w-4 h-4 text-slate-500" />
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Supports <span className="text-slate-300">07XXXXXXXX</span>, <span className="text-slate-300">01XXXXXXXX</span>, or <span className="text-slate-300">254...</span>
              </p>
            </div>

            {/* Amount Field */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Amount (KES)
                </label>
                <span className="text-[11px] text-emerald-400 font-medium">Min: KES 1</span>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <span className="text-sm font-bold text-slate-400 font-mono">KES</span>
                </div>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-16 pr-4 py-3 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl text-white font-mono text-lg font-bold placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                  required
                />
              </div>

              {/* Quick Amount Selectors */}
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {quickAmounts.map((q) => (
                  <button
                    type="button"
                    key={q}
                    onClick={() => setAmount(String(q))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      amount === String(q)
                        ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/40'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    KES {q.toLocaleString()} {q === 1 && '(Test)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Reference & Description */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Account Reference
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={accountRef}
                  onChange={(e) => setAccountRef(e.target.value)}
                  placeholder="e.g. INV-101"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Transaction Note
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="e.g. Order #101"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                />
              </div>
            </div>

            {/* Security note */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <p className="text-xs text-slate-400">
                Secured with Safaricom Daraja STK Push. You will enter your PIN only on your phone.
              </p>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 active:scale-[0.99] text-white font-bold rounded-xl transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Connecting to Daraja API...</span>
                </>
              ) : (
                <>
                  <span>Pay KES {parseFloat(amount || '0').toLocaleString()} via STK Push</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        )}

        {/* ------------------------------------------------------------- */}
        {/* MODE 2: C2B MANUAL PAYBILL (Customer uses SIM Toolkit)         */}
        {/* ------------------------------------------------------------- */}
        {paymentMode === 'c2b' && (
          <div className="space-y-6">
            {/* Step-by-step SIM Toolkit instructions */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span>Follow Steps on Your Phone's M-Pesa Menu</span>
              </h3>

              {/* Step 1 */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <p className="text-xs text-slate-300">
                  Open <strong>M-Pesa</strong> &rarr; Select <strong>Lipa Na M-Pesa</strong> &rarr; Select <strong>Pay Bill</strong>
                </p>
              </div>

              {/* Step 2: Paybill number */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Business Number (Paybill)</span>
                    <span className="text-base font-bold font-mono text-emerald-400">{shortcode}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(shortcode, 'paybill')}
                  className="px-2.5 py-1.5 bg-slate-850 hover:bg-slate-800 border border-slate-700 text-slate-300 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedField === 'paybill' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'paybill' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Step 3: Account Reference */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center">
                    3
                  </span>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Account Number</span>
                    <span className="text-base font-bold font-mono text-white">{accountRef}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(accountRef, 'acc')}
                  className="px-2.5 py-1.5 bg-slate-850 hover:bg-slate-800 border border-slate-700 text-slate-300 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedField === 'acc' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'acc' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Step 4: Amount */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center">
                    4
                  </span>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">Amount to Pay</span>
                    <span className="text-base font-bold font-mono text-white">KES {parseFloat(amount || '0').toLocaleString()}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(amount, 'amount')}
                  className="px-2.5 py-1.5 bg-slate-850 hover:bg-slate-800 border border-slate-700 text-slate-300 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedField === 'amount' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'amount' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Step 5 */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center">
                  5
                </span>
                <p className="text-xs text-slate-300">
                  Enter your <strong>M-Pesa PIN</strong> and press Send. You will receive an SMS confirmation from M-PESA.
                </p>
              </div>
            </div>

            {/* Live Webhook Listener Status Indicator */}
            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative flex items-center justify-center">
                  <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
                  <span className="absolute w-7 h-7 rounded-full bg-emerald-500/20 animate-ping"></span>
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Listening for C2B Webhook Confirmation...</p>
                  <p className="text-[11px] text-slate-400">
                    Once customer finishes on SIM Toolkit, Safaricom sends payment directly to our backend.
                  </p>
                </div>
              </div>
            </div>

            {/* Success state if C2B payment detected */}
            {c2bSuccessTx && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-center animate-fade-in space-y-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <div>
                  <h4 className="text-sm font-bold text-white">M-Pesa Payment Received!</h4>
                  <p className="text-xs text-emerald-300 font-mono mt-0.5">
                    Receipt: <strong>{c2bSuccessTx.mpesaReceiptNumber}</strong> • KES {c2bSuccessTx.amount.toLocaleString()}
                  </p>
                  {c2bSuccessTx.customerName && (
                    <p className="text-xs text-slate-300 mt-0.5">
                      Payer: <strong className="text-white">{c2bSuccessTx.customerName}</strong>
                    </p>
                  )}
                </div>
                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    onClick={onViewDashboard}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/30 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>View in Transactions Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalForTransaction(c2bSuccessTx)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-all border border-slate-700 cursor-pointer"
                  >
                    Full Receipt
                  </button>
                </div>
              </div>
            )}

            {/* Test C2B Simulation Button */}
            <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sandbox SIM Toolkit Simulator</span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">Instant Test</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                In Daraja Sandbox, test Paybill <code className="text-emerald-300 font-mono font-bold">{shortcode}</code> is on the developer testnet. Test how Safaricom posts the payment directly into your dashboard:
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  disabled={simulatingC2B || testingTunnel}
                  onClick={() => handleSimulateC2BPayment(true)}
                  className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {simulatingC2B ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4" />
                      <span>Simulate & View on Dashboard &rarr;</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={simulatingC2B || testingTunnel}
                  onClick={handleDarajaSandboxTunnelTest}
                  className="py-2.5 px-3 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Sends request to Safaricom Sandbox which posts back through your Cloudflare Tunnel"
                >
                  {testingTunnel ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                      <span>Sending to Daraja Tunnel...</span>
                    </>
                  ) : (
                    <>
                      <Radio className="w-3.5 h-3.5 text-purple-400" />
                      <span>Test via Cloudflare Tunnel</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
