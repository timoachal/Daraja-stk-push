import React, { useState, useEffect } from 'react';
import { Smartphone, CheckCircle, XCircle, AlertTriangle, Loader2, ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import type { Transaction } from '../types';

interface STKPushModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  onViewInDashboard: () => void;
  onRefreshStatus: (checkoutRequestId: string) => Promise<Transaction | null>;
  onSimulate: (checkoutRequestId: string, action: 'approve' | 'cancel') => Promise<void>;
}

export const STKPushModal: React.FC<STKPushModalProps> = ({
  transaction,
  isOpen,
  onClose,
  onViewInDashboard,
  onRefreshStatus,
  onSimulate,
}) => {
  const [currentTx, setCurrentTx] = useState<Transaction | null>(transaction);
  const [isQuerying, setIsQuerying] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);

  useEffect(() => {
    setCurrentTx(transaction);
  }, [transaction]);

  // Polling loop while status is PENDING
  useEffect(() => {
    if (!isOpen || !currentTx || currentTx.status !== 'PENDING') return;

    const interval = setInterval(async () => {
      try {
        const updated = await onRefreshStatus(currentTx.checkoutRequestId);
        if (updated) {
          setCurrentTx(updated);
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [isOpen, currentTx, onRefreshStatus]);

  if (!isOpen || !currentTx) return null;

  const handleManualQuery = async () => {
    setIsQuerying(true);
    try {
      const updated = await onRefreshStatus(currentTx.checkoutRequestId);
      if (updated) setCurrentTx(updated);
    } finally {
      setIsQuerying(false);
    }
  };

  const handleSimulate = async (action: 'approve' | 'cancel') => {
    setIsSimulating(true);
    try {
      await onSimulate(currentTx.checkoutRequestId, action);
      const updated = await onRefreshStatus(currentTx.checkoutRequestId);
      if (updated) setCurrentTx(updated);
    } finally {
      setIsSimulating(false);
    }
  };

  const isPending = currentTx.status === 'PENDING';
  const isSuccess = currentTx.status === 'SUCCESS';
  const isCancelled = currentTx.status === 'CANCELLED';
  const isFailed = currentTx.status === 'FAILED' || currentTx.status === 'TIMEOUT';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header bar */}
        <div className="bg-slate-800/80 px-6 py-4 flex items-center justify-between border-b border-slate-700/60">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-sm font-semibold text-slate-200">Lipa Na M-Pesa STK Push</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors text-xl leading-none"
          >
            &times;
          </button>
        </div>

        <div className="p-6">
          {/* Animated Status Area */}
          {isPending && (
            <div className="text-center py-4">
              {/* Phone Mockup with M-Pesa Prompt */}
              <div className="mx-auto w-64 bg-slate-950 border-2 border-slate-700 rounded-3xl p-4 shadow-xl mb-5 relative">
                {/* Speaker pill */}
                <div className="w-16 h-1.5 bg-slate-700 rounded-full mx-auto mb-3"></div>

                {/* Simulated STK Dialog */}
                <div className="bg-slate-800 rounded-xl p-3 border border-emerald-500/40 text-left shadow-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wide">M-PESA SIM TOOLKIT</span>
                  </div>
                  <p className="text-xs text-slate-200 font-mono leading-relaxed mb-3">
                    Do you want to pay <strong className="text-emerald-300">KES {currentTx.amount.toLocaleString()}</strong> to{' '}
                    <strong>Paybill 174379</strong> Acc. <strong>{currentTx.accountReference}</strong>?
                  </p>
                  <div className="bg-slate-900 rounded px-2.5 py-1.5 border border-slate-700 flex items-center justify-between">
                    <span className="text-xs text-slate-400">Enter M-Pesa PIN</span>
                    <span className="text-xs text-emerald-400 font-mono tracking-widest">••••</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-400">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Prompt sent to {currentTx.phone}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-slate-300 font-medium mb-1">
                <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
                <span>Awaiting Customer PIN Entry...</span>
              </div>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Please check your phone screen. Enter your secret M-Pesa PIN and press OK.
              </p>

              {/* Sandbox Quick Simulator */}
              <div className="mt-5 p-3 rounded-xl bg-slate-800/60 border border-slate-700 text-left">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mb-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sandbox Testing Helper:</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2">
                  Testing locally without a public webhook tunnel? Simulate customer response:
                </p>
                <div className="flex gap-2">
                  <button
                    disabled={isSimulating}
                    onClick={() => handleSimulate('approve')}
                    className="flex-1 py-1.5 px-2 bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 text-emerald-200 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {isSimulating ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3 text-emerald-400" />}
                    <span>Simulate PIN OK</span>
                  </button>
                  <button
                    disabled={isSimulating}
                    onClick={() => handleSimulate('cancel')}
                    className="flex-1 py-1.5 px-2 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {isSimulating ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3 text-rose-400" />}
                    <span>Simulate Cancel</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Success State */}
          {isSuccess && (
            <div className="text-center py-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border-2 border-emerald-500 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-emerald-500/20">
                <CheckCircle className="w-10 h-10 text-emerald-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-1">Payment Successful!</h3>
              <p className="text-xs text-slate-400 mb-4">M-Pesa transaction confirmed by Safaricom</p>

              <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700/80 text-left space-y-2 mb-6">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400">Receipt No:</span>
                  <span className="font-mono font-bold text-emerald-400 text-base">{currentTx.mpesaReceiptNumber || 'M-PESA-OK'}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400">Amount Paid:</span>
                  <span className="font-bold text-white">KES {currentTx.amount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400">Phone:</span>
                  <span className="font-mono text-slate-300">{currentTx.phone}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400">Account Ref:</span>
                  <span className="text-slate-300">{currentTx.accountReference}</span>
                </div>
                <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-700">
                  <span className="text-slate-500">Status Desc:</span>
                  <span className="text-slate-400 truncate max-w-[200px]">{currentTx.resultDesc || 'Completed'}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={onViewInDashboard}
                  className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>View in Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium transition-colors border border-slate-700 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {/* Cancelled / Failed State */}
          {(isCancelled || isFailed) && (
            <div className="text-center py-4">
              <div className="w-16 h-16 rounded-full bg-rose-500/10 border-2 border-rose-500 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-rose-500/20">
                {isCancelled ? (
                  <XCircle className="w-10 h-10 text-rose-400" />
                ) : (
                  <AlertTriangle className="w-10 h-10 text-amber-400" />
                )}
              </div>
              <h3 className="text-xl font-bold text-white mb-1">
                {isCancelled ? 'Payment Cancelled' : 'Payment Failed'}
              </h3>
              <p className="text-sm text-slate-300 mb-2">
                {currentTx.resultDesc || 'The transaction was cancelled or declined on the phone.'}
              </p>
              {currentTx.resultCode && (
                <div className="inline-block px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-xs font-mono text-slate-400 mb-5">
                  ResultCode: {currentTx.resultCode}
                </div>
              )}

              <div className="flex gap-3 mt-4">
                <button
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-medium transition-all border border-slate-700 cursor-pointer"
                >
                  Try Again
                </button>
                <button
                  onClick={onViewInDashboard}
                  className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium transition-colors border border-slate-700 cursor-pointer"
                >
                  Dashboard
                </button>
              </div>
            </div>
          )}

          {/* Footer query trigger */}
          {isPending && (
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono truncate max-w-[180px]">{currentTx.checkoutRequestId}</span>
              <button
                disabled={isQuerying}
                onClick={handleManualQuery}
                className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isQuerying ? 'animate-spin' : ''}`} />
                <span>Query Safaricom Now</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
