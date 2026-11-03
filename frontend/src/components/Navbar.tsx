import React from 'react';
import { CreditCard, LayoutDashboard, BookOpen, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { ConfigStatus } from '../types';

interface NavbarProps {
  activeTab: 'payment' | 'dashboard' | 'guide';
  setActiveTab: (tab: 'payment' | 'dashboard' | 'guide') => void;
  config: ConfigStatus | null;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, config }) => {
  return (
    <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Branding */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center shadow-lg shadow-green-500/20 text-white font-extrabold text-lg">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-white tracking-tight">Daraja M-Pesa</span>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Cloudflare Hono
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">Lipa Na M-Pesa Online STK Push Integration</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setActiveTab('payment')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'payment'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>Make Payment</span>
            </button>

            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'dashboard'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Transactions</span>
            </button>

            <button
              onClick={() => setActiveTab('guide')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'guide'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Setup Guide</span>
            </button>
          </nav>

          {/* Config Status Pill */}
          <div className="hidden lg:flex items-center gap-2">
            {config ? (
              config.configured ? (
                <div
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                  title={`Environment: ${config.environment.toUpperCase()} | Shortcode: ${config.shortcode}`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Daraja {config.environment.toUpperCase()}</span>
                </div>
              ) : (
                <button
                  onClick={() => setActiveTab('guide')}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition-all cursor-pointer"
                  title="Daraja Consumer Key & Secret missing in .dev.vars"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  <span>Setup API Keys</span>
                </button>
              )
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
                <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                <span>Checking backend...</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
