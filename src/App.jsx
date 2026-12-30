import React, { useEffect, useState } from 'react';
import { usePlatform } from './context/PlatformContext.jsx';
import TopNav from './components/TopNav.jsx';
import AuthBanner from './components/AuthBanner.jsx';
import LandingView from './components/LandingView.jsx';
import SalesOrderStudio from './components/SalesOrderStudio.jsx';
import AdminCenter from './components/AdminCenter.jsx';
import { ConciergeDesk, BusinessPlaybookView } from './components/ConciergeAndPlaybook.jsx';
import PublicSubscribePage from './components/PublicSubscribePage.jsx';

function parseSubscribeSlug(pathname) {
  const match = pathname.match(/^\/subscribe\/([a-z0-9-]+)\/?$/i);
  return match ? match[1].toLowerCase() : null;
}

export default function App() {
  const { toast } = usePlatform();
  const [activeView, setActiveView] = useState('landing');
  const [subscribeSlug, setSubscribeSlug] = useState(() => parseSubscribeSlug(window.location.pathname));

  useEffect(() => {
    const onPop = () => {
      setSubscribeSlug(parseSubscribeSlug(window.location.pathname));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigateTo(view) {
    if (subscribeSlug) {
      window.history.pushState({}, '', '/');
      setSubscribeSlug(null);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openSubscribeForm(slug) {
    window.history.pushState({}, '', `/subscribe/${slug}`);
    setSubscribeSlug(slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (subscribeSlug) {
    return (
      <>
        <PublicSubscribePage slug={subscribeSlug} onBack={() => navigateTo('admin')} />
        {toast ? <div className="toast" role="status">{toast}</div> : null}
      </>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <TopNav activeView={activeView} onNavigate={navigateTo} />
      <AuthBanner />

      <div style={{ flex: 1 }}>
        {activeView === 'landing' && (
          <LandingView onNavigate={navigateTo} />
        )}
        {activeView === 'sales-order' && (
          <SalesOrderStudio onNavigate={navigateTo} />
        )}
        {activeView === 'admin' && (
          <AdminCenter onNavigate={navigateTo} onOpenSubscribeForm={openSubscribeForm} />
        )}
        {activeView === 'concierge' && (
          <ConciergeDesk onNavigate={navigateTo} />
        )}
        {activeView === 'playbook' && (
          <BusinessPlaybookView onNavigate={navigateTo} />
        )}
      </div>

      <footer
        style={{
          marginTop: 64,
          borderTop: '1px solid var(--border-hairline)',
          background: 'var(--bg-surface)',
          padding: '28px 0',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            fontSize: 13,
            color: 'var(--ink-muted)',
          }}
        >
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>SectorBrief</strong> — Multi-Industry Client Newsletter &amp; Advisory Communication Platform
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
            <span>411 Walnut St #9124, Green Cove Springs, FL 32043</span>
            <span>(240) 408-4002</span>
            <span>Strict Opt-In Policy: No Purchased or Harvested Lists</span>
          </div>
        </div>
      </footer>

      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
