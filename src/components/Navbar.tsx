import React from 'react';
import type { User } from 'firebase/auth';

export type AppView = 'home' | 'organizer' | 'vault';

interface NavbarProps {
  activeView: AppView;
  user: User | null;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onPrimaryAction: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  user,
  onNavigate,
  onPrimaryAction,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          CivicDraft
        </button>

        {/* Zone 2: Clean Single-line Navigation Links (no pricing/payment) */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigate('home', 'schemes')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'home'
                ? 'border-[#1D4ED8] text-slate-900'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Govt Schemes
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home', 'how-it-works')}
            className="py-1 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => onNavigate('organizer')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'organizer'
                ? 'border-[#1D4ED8] text-slate-900'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Document Organizer
          </button>
          <button
            type="button"
            onClick={() => onNavigate('vault')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'vault'
                ? 'border-[#1D4ED8] text-slate-900'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Saved Packets
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? 'Organize Documents' : 'Sign In'}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile"
        className="flex md:hidden items-center justify-around border-t border-slate-100 px-3 py-2 text-xs font-medium text-slate-600 bg-white"
      >
        <button
          type="button"
          onClick={() => onNavigate('home', 'schemes')}
          className={`px-2 py-1 whitespace-nowrap shrink-0 ${
            activeView === 'home' ? 'text-[#1D4ED8] font-semibold' : ''
          }`}
        >
          Schemes
        </button>
        <button
          type="button"
          onClick={() => onNavigate('organizer')}
          className={`px-2 py-1 whitespace-nowrap shrink-0 ${
            activeView === 'organizer' ? 'text-[#1D4ED8] font-semibold' : ''
          }`}
        >
          Organizer
        </button>
        <button
          type="button"
          onClick={() => onNavigate('vault')}
          className={`px-2 py-1 whitespace-nowrap shrink-0 ${
            activeView === 'vault' ? 'text-[#1D4ED8] font-semibold' : ''
          }`}
        >
          Saved Packets
        </button>
      </nav>
    </header>
  );
};
