import React from 'react';
import { Building2, FileSignature, Layers, LogIn, LogOut, Sparkles, BookOpen } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.jsx';

export default function TopNav({ activeView, onNavigate }) {
  const { user, handleSignIn, handleSignOut, firms, salesOrders, conciergeTasks } = usePlatform();

  const navItems = [
    { id: 'landing', label: 'Editions & Overview', icon: Layers },
    { id: 'sales-order', label: 'Sales Orders', icon: FileSignature, count: salesOrders.length || null },
    { id: 'admin', label: 'Administrative Center', icon: Building2, count: firms.length || null },
    { id: 'concierge', label: 'Concierge Desk', icon: Sparkles, count: conciergeTasks.filter((t) => t.status !== 'completed').length || null },
    { id: 'playbook', label: 'Business Playbook', icon: BookOpen },
  ];

  return (
    <header className="top-nav">
      <div className="container top-nav-inner">
        <button
          id="nav-brand-home"
          type="button"
          className="brand-mark"
          onClick={() => onNavigate('landing')}
        >
          <span className="brand-monogram" aria-hidden="true">S</span>
          <div>
            <div className="brand-title">SectorBrief</div>
            <div className="brand-sub">Multi-Industry Client Briefings</div>
          </div>
        </button>

        <nav className="nav-links" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                id={`nav-tab-${item.id}`}
                type="button"
                className={`nav-link ${activeView === item.id ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Icon size={14} strokeWidth={1.9} />
                <span>{item.label}</span>
                {item.count ? (
                  <span className="rail-count" style={{ marginLeft: 2 }}>
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <span
                style={{
                  fontSize: 12.5,
                  color: 'var(--ink-secondary)',
                  maxWidth: 180,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={user.email || user.displayName}
              >
                {user.email || user.displayName}
              </span>
              <button
                id="btn-sign-out"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSignOut}
              >
                <LogOut size={14} />
                Sign out
              </button>
            </>
          ) : (
            <button
              id="btn-sign-in-google"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSignIn}
            >
              <LogIn size={14} />
              Sign in with Google
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
