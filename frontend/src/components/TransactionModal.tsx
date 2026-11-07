import React, { useState } from 'react';
import type { Transaction } from '../types';
import { CheckCircle2, XCircle, Clock, AlertCircle, Copy, Check, Code } from 'lucide-react';

interface TransactionModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  transaction,
  isOpen,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [viewRaw, setViewRaw] = useState(false);

  if (!isOpen || !transaction) return null;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getStatusBadge = (status: Transaction['status']) => {
    switch (status) {
      case 'SUCCESS':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-3.5 h-3.5 animate-spin" /> Awaiting PIN
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
            <XCircle className="w-3.5 h-3.5" /> Cancelled by User
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <AlertCircle className="w-3.5 h-3.5" /> Failed
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-800/80 px-6 py-4 flex items-center justify-between border-b border-slate-700/60">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold text-white">Transaction Details</span>
            {getStatusBadge(transaction.status)}
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors text-2xl leading-none"
          >
            &times;
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Top Key Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Amount</p>
              <p className="text-lg font-bold text-white font-mono">KES {transaction.amount.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Receipt No</p>
              <p className="text-sm font-bold text-emerald-400 font-mono">
                {transaction.mpesaReceiptNumber || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Phone</p>
              <p className="text-sm font-mono text-slate-300">{transaction.phone}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Account Ref</p>
              <p className="text-sm text-slate-300 truncate">{transaction.accountReference}</p>
            </div>
          </div>

          {/* Detailed key-value pairs */}
          <div className="space-y-3 text-sm">
            <div className="flex justify-between items-center py-2 border-b border-slate-800">
              <span className="text-slate-400">Payment Channel:</span>
              <span className="font-semibold text-xs text-white">
                {transaction.paymentMethod === 'C2B_PAYBILL' ? 'Manual Paybill (SIM Toolkit)' : 'Lipa Na M-Pesa (STK Push)'}
              </span>
            </div>

            {transaction.customerName && (
              <div className="flex justify-between items-center py-2 border-b border-slate-800">
                <span className="text-slate-400">Payer Name:</span>
                <span className="font-semibold text-xs text-emerald-400">{transaction.customerName}</span>
              </div>
            )}

            <div className="flex justify-between items-center py-2 border-b border-slate-800">
              <span className="text-slate-400">Transaction ID / Request:</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-200">{transaction.checkoutRequestId}</span>
                <button
                  onClick={() => copyToClipboard(transaction.checkoutRequestId)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  title="Copy"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-800">
              <span className="text-slate-400">Merchant Request ID:</span>
              <span className="font-mono text-xs text-slate-300">{transaction.merchantRequestId}</span>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-800">
              <span className="text-slate-400">Created At:</span>
              <span className="text-slate-300 text-xs">{new Date(transaction.createdAt).toLocaleString()}</span>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-800">
              <span className="text-slate-400">Result Code:</span>
              <span className="font-mono text-xs text-slate-300">
                {transaction.resultCode !== undefined ? transaction.resultCode : 'Pending Callback'}
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-b border-slate-800">
              <span className="text-slate-400">Result Description:</span>
              <span className="text-xs text-slate-300 text-right max-w-sm">
                {transaction.resultDesc || 'STK push initialized'}
              </span>
            </div>

            {transaction.transactionDate && (
              <div className="flex justify-between items-center py-2 border-b border-slate-800">
                <span className="text-slate-400">Safaricom Transaction Date:</span>
                <span className="font-mono text-xs text-slate-300">{transaction.transactionDate}</span>
              </div>
            )}
          </div>

          {/* Raw Daraja Callback JSON */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
            <button
              onClick={() => setViewRaw(!viewRaw)}
              className="w-full px-4 py-3 bg-slate-900 hover:bg-slate-850 flex items-center justify-between text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Code className="w-4 h-4 text-emerald-400" />
                <span>Raw Daraja API Webhook Payload</span>
              </div>
              <span className="text-slate-500">{viewRaw ? 'Hide JSON' : 'Show JSON'}</span>
            </button>

            {viewRaw && (
              <div className="p-4 bg-slate-950 border-t border-slate-800">
                <pre className="text-[11px] font-mono text-emerald-300/90 overflow-x-auto p-3 bg-black/60 rounded-lg max-h-60">
                  {JSON.stringify(transaction.rawCallback || { notice: 'Callback payload has not arrived yet.' }, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-800/80 px-6 py-4 flex justify-end border-t border-slate-700/60">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-sm font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
