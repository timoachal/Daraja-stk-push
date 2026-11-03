import React, { useState } from 'react';
import { Smartphone, ShieldCheck, ArrowRight, Loader2, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ConfigStatus, Transaction } from '../types';

interface PaymentFormProps {
  config: ConfigStatus | null;
  onPaymentSuccess: (tx: Transaction) => void;
  openModalForTransaction: (tx: Transaction) => void;
}

export const PaymentForm: React.FC<PaymentFormProps> = ({
  config,
  onPaymentSuccess,
  openModalForTransaction,
}) => {
  const [phone, setPhone] = useState('0712345678');
  const [amount, setAmount] = useState('1');
  const [accountRef, setAccountRef] = useState('ORDER-101');
  const [desc, setDesc] = useState('Payment for Goods');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const quickAmounts = [1, 50, 100, 500, 1000, 2500];

  const handlePhoneChange = (val: string) => {
    // allow digits, spaces, and plus
    setPhone(val);
    setErrorMessage(null);
  };

  const isKenyanPhoneValid = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    return (
      (clean.startsWith('07') || clean.startsWith('01')) && clean.length === 10
    ) || (
      clean.startsWith('254') && clean.length === 12
    ) || (
      (clean.startsWith('7') || clean.startsWith('1')) && clean.length === 9
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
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

  const phoneValid = isKenyanPhoneValid(phone);

  return (
    <div className="max-w-xl mx-auto py-8 px-4">
      {/* M-Pesa Branded Card Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-green-600 rounded-t-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
        <div className="flex items-center justify-between mb-3 relative z-10">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-bold tracking-wide uppercase">
              Lipa Na M-Pesa Online
            </span>
          </div>
          <span className="text-xs bg-black/20 px-2.5 py-1 rounded-full font-mono">
            STK Push (Express)
          </span>
        </div>
        <h2 className="text-2xl font-black tracking-tight mb-1">Make M-Pesa Payment</h2>
        <p className="text-emerald-100 text-xs sm:text-sm">
          Enter your phone number and an instant SIM toolkit prompt will appear on your screen.
        </p>
      </div>

      {/* Main Form Body */}
      <div className="bg-slate-900 border-x border-b border-slate-800 rounded-b-3xl p-6 shadow-2xl space-y-6">
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-300 text-sm animate-fade-in">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">STK Push Notice</p>
              <p className="text-xs text-rose-200/90 mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {config && !config.configured && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-300 text-sm">
            <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-xs sm:text-sm">Daraja API Keys Not Configured Yet</p>
              <p className="text-xs text-amber-200/80 mt-1">
                To test live STK pushes to actual phones, add your Daraja Consumer Key & Secret in{' '}
                <code className="bg-black/40 px-1 py-0.5 rounded text-amber-300">backend/.dev.vars</code>.
                You can still initiate and test full-stack flows with the built-in Sandbox Simulator!
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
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
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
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
              <p className="text-[10px] text-slate-500 mt-0.5">Shown on customer phone prompt (max 12 chars)</p>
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
              <p className="text-[10px] text-slate-500 mt-0.5">Payment memo (max 32 chars)</p>
            </div>
          </div>

          {/* Security note */}
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <p className="text-xs text-slate-400">
              Secured with Safaricom Daraja Lipa Na M-Pesa Online. You will never be asked for your M-Pesa PIN on this website.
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
      </div>
    </div>
  );
};
