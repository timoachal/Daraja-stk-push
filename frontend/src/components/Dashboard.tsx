import React, { useState, useMemo } from 'react';
import type { Transaction, TransactionStatus } from '../types';
import {
  Search,
  Filter,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Eye,
  Sparkles,
  CreditCard,
  DollarSign,
  Smartphone,
  Zap,
} from 'lucide-react';

interface DashboardProps {
  transactions: Transaction[];
  loading: boolean;
  onRefresh: () => void;
  onQueryStatus: (checkoutRequestId: string) => Promise<void>;
  onSimulate: (checkoutRequestId: string, action: 'approve' | 'cancel') => Promise<void>;
  onSelectTransaction: (tx: Transaction) => void;
  onMakePaymentClick: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  transactions,
  loading,
  onRefresh,
  onQueryStatus,
  onSimulate,
  onSelectTransaction,
  onMakePaymentClick,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const matchesStatus = statusFilter === 'ALL' || tx.status === statusFilter;
      const isC2B = tx.paymentMethod === 'C2B_PAYBILL';
      const isSTK = tx.paymentMethod === 'STK_PUSH' || !tx.paymentMethod;

      const matchesMethod =
        methodFilter === 'ALL' ||
        (methodFilter === 'STK_PUSH' && isSTK) ||
        (methodFilter === 'C2B_PAYBILL' && isC2B);

      const term = searchTerm.toLowerCase();
      const matchesSearch =
        tx.phone.toLowerCase().includes(term) ||
        (tx.customerName && tx.customerName.toLowerCase().includes(term)) ||
        (tx.mpesaReceiptNumber && tx.mpesaReceiptNumber.toLowerCase().includes(term)) ||
        tx.accountReference.toLowerCase().includes(term) ||
        tx.checkoutRequestId.toLowerCase().includes(term);

      return matchesStatus && matchesMethod && matchesSearch;
    });
  }, [transactions, statusFilter, methodFilter, searchTerm]);

  // Metrics calculation
  const metrics = useMemo(() => {
    const totalCount = transactions.length;
    const completed = transactions.filter((t) => t.status === 'SUCCESS');
    const pending = transactions.filter((t) => t.status === 'PENDING');
    const cancelled = transactions.filter((t) => t.status === 'CANCELLED');
    const failed = transactions.filter((t) => t.status === 'FAILED' || t.status === 'TIMEOUT');

    // Method breakdown
    const c2bTransactions = transactions.filter((t) => t.paymentMethod === 'C2B_PAYBILL');
    const stkTransactions = transactions.filter((t) => t.paymentMethod === 'STK_PUSH' || !t.paymentMethod);

    const totalVolume = completed.reduce((sum, t) => sum + t.amount, 0);
    const c2bVolume = c2bTransactions
      .filter((t) => t.status === 'SUCCESS')
      .reduce((sum, t) => sum + t.amount, 0);
    const stkVolume = stkTransactions
      .filter((t) => t.status === 'SUCCESS')
      .reduce((sum, t) => sum + t.amount, 0);

    const successRate = totalCount > 0 ? Math.round((completed.length / totalCount) * 100) : 0;

    return {
      totalCount,
      completedCount: completed.length,
      pendingCount: pending.length,
      cancelledCount: cancelled.length,
      failedCount: failed.length,
      totalVolume,
      c2bCount: c2bTransactions.length,
      c2bVolume,
      stkCount: stkTransactions.length,
      stkVolume,
      successRate,
    };
  }, [transactions]);

  const handleQuery = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setProcessingId(id);
    try {
      await onQueryStatus(id);
    } finally {
      setProcessingId(null);
    }
  };

  const handleSimulateAction = async (id: string, action: 'approve' | 'cancel', e: React.MouseEvent) => {
    e.stopPropagation();
    setProcessingId(id);
    try {
      await onSimulate(id, action);
    } finally {
      setProcessingId(null);
    }
  };

  const renderStatusBadge = (status: TransactionStatus) => {
    switch (status) {
      case 'SUCCESS':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" /> Completed
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3 animate-spin" /> Pending PIN
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
            <XCircle className="w-3 h-3" /> Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <AlertCircle className="w-3 h-3" /> Failed
          </span>
        );
    }
  };

  const renderMethodBadge = (method?: 'STK_PUSH' | 'C2B_PAYBILL') => {
    if (method === 'C2B_PAYBILL') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wide bg-purple-500/15 text-purple-300 border border-purple-500/30">
          <Smartphone className="w-3.5 h-3.5 text-purple-400" />
          <span>SIM Toolkit (Paybill)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wide bg-blue-500/15 text-blue-300 border border-blue-500/30">
        <Zap className="w-3.5 h-3.5 text-blue-400" />
        <span>STK Push (Express)</span>
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Title & Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Transactions Dashboard</h1>
          <p className="text-sm text-slate-400">
            Real-time feed showing both <strong>STK Push prompts</strong> and <strong>Manual SIM Toolkit (Paybill)</strong> payments
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-sm font-medium border border-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={onMakePaymentClick}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-medium shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>New Payment</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Volume */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-slate-400">Total Volume Received</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono">
            KES {metrics.totalVolume.toLocaleString()}
          </div>
          <p className="text-xs text-slate-400 mt-1">Confirmed payments across all channels</p>
        </div>

        {/* SIM Toolkit (Paybill) Volume & Count */}
        <div className="bg-slate-900 border border-purple-500/20 rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-purple-300">SIM Toolkit (Paybill)</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <Smartphone className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono">
            KES {metrics.c2bVolume.toLocaleString()}
          </div>
          <p className="text-xs text-purple-300/80 mt-1">
            <strong>{metrics.c2bCount}</strong> manual Paybill transactions
          </p>
        </div>

        {/* STK Push Volume & Count */}
        <div className="bg-slate-900 border border-blue-500/20 rounded-2xl p-5 shadow-lg relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-blue-300">STK Push (Express)</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono">
            KES {metrics.stkVolume.toLocaleString()}
          </div>
          <p className="text-xs text-blue-300/80 mt-1">
            <strong>{metrics.stkCount}</strong> automated phone prompts
          </p>
        </div>

        {/* Overall Completion Rate */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase text-slate-400">Total Transactions</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-white font-mono">{metrics.totalCount}</div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
            <span className="text-emerald-400 font-semibold">{metrics.completedCount} successful</span>
            <span>•</span>
            <span className="text-slate-400">{metrics.successRate}% rate</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Phone (2547...), Payer Name, Receipt No, Account Ref..."
            className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
          />
        </div>

        {/* Channel and Status Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Payment Method / Channel Filter */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setMethodFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                methodFilter === 'ALL'
                  ? 'bg-slate-800 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All Channels ({metrics.totalCount})
            </button>
            <button
              onClick={() => setMethodFilter('C2B_PAYBILL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                methodFilter === 'C2B_PAYBILL'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-purple-400 hover:text-purple-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>SIM Toolkit ({metrics.c2bCount})</span>
            </button>
            <button
              onClick={() => setMethodFilter('STK_PUSH')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                methodFilter === 'STK_PUSH'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-blue-400 hover:text-blue-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>STK Push ({metrics.stkCount})</span>
            </button>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1">
            <span className="text-xs text-slate-400 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5" />
            </span>
            {['ALL', 'SUCCESS', 'PENDING', 'CANCELLED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                    : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
              >
                {st === 'ALL' ? 'All' : st === 'SUCCESS' ? 'Completed' : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950 text-xs font-semibold uppercase text-slate-400 tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-6 py-4">Receipt / Status</th>
                <th className="px-6 py-4">Payment Channel</th>
                <th className="px-6 py-4">Payer / Phone</th>
                <th className="px-6 py-4">Amount</th>
                <th className="px-6 py-4">Account Ref</th>
                <th className="px-6 py-4">Date & Time</th>
                <th className="px-6 py-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="flex flex-col items-center justify-center text-slate-500">
                      <CreditCard className="w-12 h-12 mb-3 text-slate-600" />
                      <p className="text-base font-semibold text-slate-300">No Transactions Found</p>
                      <p className="text-xs text-slate-400 max-w-sm mt-1 mb-4">
                        {searchTerm || statusFilter !== 'ALL' || methodFilter !== 'ALL'
                          ? 'Try adjusting your search query or channel filter.'
                          : 'Trigger an STK Push or SIM Toolkit Paybill payment to see transactions.'}
                      </p>
                      <button
                        onClick={onMakePaymentClick}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition-all cursor-pointer"
                      >
                        Make First Payment
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => onSelectTransaction(tx)}
                    className="hover:bg-slate-800/50 cursor-pointer transition-colors group"
                  >
                    {/* Receipt & Status */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono font-bold text-white text-sm">
                          {tx.mpesaReceiptNumber || '—'}
                        </span>
                        <div>{renderStatusBadge(tx.status)}</div>
                      </div>
                    </td>

                    {/* Payment Channel Badge */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      {renderMethodBadge(tx.paymentMethod)}
                    </td>

                    {/* Payer Name & Phone */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      {tx.customerName ? (
                        <>
                          <div className="text-xs font-bold text-white">{tx.customerName}</div>
                          <div className="font-mono text-[11px] text-slate-400">{tx.phone}</div>
                        </>
                      ) : (
                        <div className="font-mono text-xs text-slate-200">{tx.phone}</div>
                      )}
                    </td>

                    {/* Amount */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-emerald-400 text-base">
                        KES {tx.amount.toLocaleString()}
                      </span>
                    </td>

                    {/* Account Ref */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-slate-200 font-semibold text-xs truncate max-w-[140px]">
                        {tx.accountReference}
                      </div>
                      <div className="text-slate-500 text-[11px] truncate max-w-[140px]">
                        {tx.transactionDesc}
                      </div>
                    </td>

                    {/* Timestamp */}
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-400">
                      {new Date(tx.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                      <div className="text-[10px] text-slate-500">
                        {new Date(tx.createdAt).toLocaleDateString()}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* If pending STK push, show Query or Simulate */}
                        {tx.status === 'PENDING' && (
                          <>
                            <button
                              onClick={(e) => handleQuery(tx.checkoutRequestId, e)}
                              disabled={processingId === tx.checkoutRequestId}
                              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-slate-700 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer"
                              title="Query Daraja API"
                            >
                              <RefreshCw
                                className={`w-3 h-3 ${processingId === tx.checkoutRequestId ? 'animate-spin' : ''}`}
                              />
                              <span>Query</span>
                            </button>

                            <button
                              onClick={(e) => handleSimulateAction(tx.checkoutRequestId, 'approve', e)}
                              disabled={processingId === tx.checkoutRequestId}
                              className="px-2 py-1 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer"
                              title="Simulate Callback Success"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Simulate OK</span>
                            </button>
                          </>
                        )}

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTransaction(tx);
                          }}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs transition-colors cursor-pointer"
                          title="View Full Transaction Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
