import { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { PaymentForm } from './components/PaymentForm';
import { Dashboard } from './components/Dashboard';
import { STKPushModal } from './components/STKPushModal';
import { TransactionModal } from './components/TransactionModal';
import type { Transaction, ConfigStatus } from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<'payment' | 'dashboard'>('payment');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [config, setConfig] = useState<ConfigStatus | null>(null);
  const [loading, setLoading] = useState(false);

  // Modals state
  const [stkTx, setStkTx] = useState<Transaction | null>(null);
  const [isStkModalOpen, setIsStkModalOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  // Fetch backend configuration status
  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/mpesa/config-status');
      if (res.ok) {
        const data = await res.json();
        setConfig(data);
      }
    } catch (err) {
      console.warn('Backend connection warning:', err);
    }
  }, []);

  // Fetch transactions list
  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/mpesa/transactions');
      if (res.ok) {
        const data = await res.json();
        if (data.transactions) {
          setTransactions(data.transactions);
        }
      }
    } catch (err) {
      console.error('Error fetching transactions:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
    fetchTransactions();

    // Auto-refresh transactions list every 6 seconds if on dashboard
    const interval = setInterval(() => {
      fetchTransactions();
    }, 6000);

    return () => clearInterval(interval);
  }, [fetchConfig, fetchTransactions]);

  // When switching to the dashboard, always do a fresh fetch
  useEffect(() => {
    if (activeTab === 'dashboard') {
      fetchTransactions();
    }
  }, [activeTab, fetchTransactions]);

  // Handle live status query directly with Safaricom Daraja API
  const handleQueryStatus = async (checkoutRequestId: string): Promise<void> => {
    try {
      const res = await fetch(`/api/mpesa/query/${checkoutRequestId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.transaction) {
          // Update in state
          setTransactions((prev) =>
            prev.map((t) => (t.checkoutRequestId === checkoutRequestId ? data.transaction : t))
          );
          if (stkTx && stkTx.checkoutRequestId === checkoutRequestId) {
            setStkTx(data.transaction);
          }
        }
      }
    } catch (err) {
      console.error('Query STK status error:', err);
    }
  };

  // Handle simulation helper (useful for sandbox tests before tunnel is up)
  const handleSimulate = async (checkoutRequestId: string, action: 'approve' | 'cancel') => {
    try {
      const res = await fetch('/api/mpesa/simulate-callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkoutRequestId, action }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.transaction) {
          setTransactions((prev) =>
            prev.map((t) => (t.checkoutRequestId === checkoutRequestId ? data.transaction : t))
          );
          if (stkTx && stkTx.checkoutRequestId === checkoutRequestId) {
            setStkTx(data.transaction);
          }
        }
      }
    } catch (err) {
      console.error('Simulate callback error:', err);
    }
  };

  const handlePaymentInitiated = (newTx: Transaction) => {
    setTransactions((prev) => [newTx, ...prev.filter((t) => t.id !== newTx.id)]);
    if (newTx.paymentMethod === 'C2B_PAYBILL') {
      // SIM Toolkit payments are already confirmed & completed
      setSelectedTx(newTx);
    } else {
      // STK Push prompts require PIN polling
      setStkTx(newTx);
      setIsStkModalOpen(true);
    }
  };

  const handleOpenTransactionDetails = (tx: Transaction) => {
    setSelectedTx(tx);
    setIsDetailsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} config={config} />

      <main className="flex-1">
        {activeTab === 'payment' && (
          <PaymentForm
            config={config}
            onPaymentSuccess={handlePaymentInitiated}
            openModalForTransaction={(tx) => {
              if (tx.paymentMethod === 'C2B_PAYBILL') {
                setSelectedTx(tx);
                setIsDetailsModalOpen(true);
              } else {
                setStkTx(tx);
                setIsStkModalOpen(true);
              }
            }}
            onViewDashboard={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'dashboard' && (
          <Dashboard
            transactions={transactions}
            loading={loading}
            onRefresh={fetchTransactions}
            onQueryStatus={handleQueryStatus}
            onSimulate={handleSimulate}
            onSelectTransaction={handleOpenTransactionDetails}
            onMakePaymentClick={() => setActiveTab('payment')}
          />
        )}
      </main>

      {/* STK Push Live Status & Phone Simulator Modal */}
      <STKPushModal
        transaction={stkTx}
        isOpen={isStkModalOpen}
        onClose={() => setIsStkModalOpen(false)}
        onViewInDashboard={() => {
          setIsStkModalOpen(false);
          setActiveTab('dashboard');
        }}
        onRefreshStatus={async (id) => {
          const res = await fetch(`/api/mpesa/transactions/${id}`);
          if (res.ok) {
            const data = await res.json();
            if (data.transaction) {
              setTransactions((prev) =>
                prev.map((t) => (t.checkoutRequestId === id ? data.transaction : t))
              );
              return data.transaction;
            }
          }
          return null;
        }}
        onSimulate={handleSimulate}
      />

      {/* Transaction Details & Raw Webhook JSON Inspector Modal */}
      <TransactionModal
        transaction={selectedTx}
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
      />

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 Lipa Na M-Pesa Online Integration • Powered by Cloudflare Workers & Hono</p>
          <div className="flex items-center gap-4">
            <a
              href="https://developer.safaricom.co.ke/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-emerald-400 transition-colors"
            >
              Safaricom Daraja Portal
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
