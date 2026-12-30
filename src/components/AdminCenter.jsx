import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Database,
  HelpCircle,
  LayoutDashboard,
  Mail,
  Newspaper,
  Palette,
  Plus,
  Share2,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.jsx';
import { SEED_ARTICLES, ONTARGET_TEMPLATES } from '../data/industriesAndLibrary.js';
import NewsletterComposerTab from './admin/NewsletterComposerTab.jsx';
import ContentLibraryTab from './admin/ContentLibraryTab.jsx';
import ContactsAndFormsTab from './admin/ContactsAndFormsTab.jsx';
import OnTargetTab from './admin/OnTargetTab.jsx';
import SocialAndReportingTab from './admin/SocialAndReportingTab.jsx';
import IntegrationsAndBrandingTab from './admin/IntegrationsAndBrandingTab.jsx';

export default function AdminCenter({ onNavigate, onOpenSubscribeForm }) {
  const {
    user,
    firms,
    activeFirm,
    activeFirmId,
    setActiveFirmId,
    allIndustries,
    activeIndustry,
    activeIndustryId,
    setActiveIndustryId,
    customArticles,
    newsletters,
    contacts,
    campaigns,
    socialPosts,
    createFirm,
    seedStarterWorkspace,
  } = usePlatform();

  const [subTab, setSubTab] = useState('overview');
  const [showNewFirmModal, setShowNewFirmModal] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Create Firm Modal state
  const [firmName, setFirmName] = useState('');
  const [firmIndustry, setFirmIndustry] = useState(activeIndustryId || 'accounting');
  const [firmWebsite, setFirmWebsite] = useState('https://');
  const [firmAddress, setFirmAddress] = useState('');
  const [firmPhone, setFirmPhone] = useState('');
  const [firmCadence, setFirmCadence] = useState('bi-weekly');
  const [firmConcierge, setFirmConcierge] = useState(true);
  const [savingFirm, setSavingFirm] = useState(false);

  const availableArticles = useMemo(() => {
    const custom = customArticles.filter((a) => a.industryId === activeIndustryId);
    const seeded = SEED_ARTICLES.filter((a) => a.industryId === activeIndustryId);
    return [...custom, ...(seeded.length > 0 ? seeded : SEED_ARTICLES.slice(0, 6))];
  }, [customArticles, activeIndustryId]);

  const industryTemplates = useMemo(() => {
    const matched = ONTARGET_TEMPLATES.filter((t) => t.industryId === activeIndustryId);
    return matched.length > 0 ? matched : ONTARGET_TEMPLATES.slice(0, 6);
  }, [activeIndustryId]);

  async function handleCreateFirm(e) {
    e.preventDefault();
    if (!firmName.trim()) return;
    setSavingFirm(true);
    try {
      const ind = allIndustries.find((i) => i.id === firmIndustry);
      const created = await createFirm({
        name: firmName,
        industryId: firmIndustry,
        websiteUrl: firmWebsite === 'https://' ? '' : firmWebsite,
        address: firmAddress,
        phone: firmPhone,
        accentColor: ind?.accentColor || '#0F5132',
        cadence: firmCadence,
        serviceOfferings: ind?.serviceOfferings || [],
        contentManagementActive: firmConcierge,
        antiSpamAttested: true,
      });
      if (created) {
        setShowNewFirmModal(false);
        setFirmName('');
        setFirmAddress('');
        setFirmPhone('');
      }
    } finally {
      setSavingFirm(false);
    }
  }

  async function handleSeed() {
    setSeeding(true);
    try {
      await seedStarterWorkspace();
    } finally {
      setSeeding(false);
    }
  }

  const railItems = [
    { id: 'overview', label: 'Overview & Online Help', icon: LayoutDashboard },
    { id: 'composer', label: 'Newsletter Builder', icon: Newspaper, count: newsletters.length || null },
    { id: 'library', label: 'Content Library', icon: BookOpen, count: activeIndustry?.categories?.length || null },
    { id: 'contacts', label: 'Member DB & Sign-Up Form', icon: Database, count: contacts.length || null },
    { id: 'ontarget', label: 'OnTarget Emails', icon: Mail, count: campaigns.length || null },
    { id: 'social', label: 'Social & Engagement Report', icon: Share2, count: socialPosts.length || null },
    { id: 'integrations', label: 'Branding, Billing & Delivery', icon: Palette },
  ];

  const activeSubscribers = contacts.filter((c) => c.status !== 'unsubscribed').length;
  const totalSocialClicks = socialPosts.reduce((s, p) => s + (Number(p.clicks) || 0), 0);

  return (
    <main className="container" style={{ padding: '28px 24px 64px' }}>
      {/* Multi-Tenant Firm & Edition Header */}
      <div
        className="paper paper-padded"
        style={{
          marginBottom: 22,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div>
          <div className="eyebrow">Administrative Center · Multi-Tenant Workspace</div>
          <h1 className="font-serif" style={{ fontSize: 34, marginTop: 4 }}>
            {activeFirm?.name || 'McElroy & Company PC, CPAs'}
          </h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8, alignItems: 'center' }}>
            <span className="tag tag-emerald">{activeIndustry?.name}</span>
            <span className="tag">Cadence: {activeFirm?.cadence || 'bi-weekly'}</span>
            {activeFirm?.contentManagementActive ? (
              <span className="tag tag-ochre">Concierge Content Management Active</span>
            ) : null}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          {firms.length > 0 ? (
            <select
              id="select-active-firm"
              className="select"
              style={{ width: 'auto', minWidth: 210 }}
              value={activeFirmId || firms[0]?.id || ''}
              onChange={(e) => {
                const next = firms.find((f) => f.id === e.target.value);
                setActiveFirmId(e.target.value);
                if (next?.industryId) setActiveIndustryId(next.industryId);
              }}
            >
              {firms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.industryId})
                </option>
              ))}
            </select>
          ) : null}

          <select
            id="select-admin-industry"
            className="select"
            style={{ width: 'auto' }}
            value={activeIndustryId}
            onChange={(e) => setActiveIndustryId(e.target.value)}
            aria-label="Active Industry Edition"
          >
            {allIndustries.map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.name}
              </option>
            ))}
          </select>

          <button
            id="btn-new-firm-workspace"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setFirmIndustry(activeIndustryId);
              setShowNewFirmModal(true);
            }}
          >
            <Plus size={14} />
            Add Firm
          </button>

          {firms.length === 0 ? (
            <button
              id="btn-seed-starter-workspace"
              type="button"
              className="btn btn-primary btn-sm"
              disabled={seeding}
              onClick={handleSeed}
            >
              <Sparkles size={14} />
              {seeding ? 'Loading Demo Firms...' : 'Load Multi-Industry Demo Data'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Left Rail + Tab Body */}
      <div className="split-left-rail">
        <aside className="rail" aria-label="Administrative Center sections">
          <div className="rail-section">Publishing &amp; Growth</div>
          {railItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                id={`admin-rail-${item.id}`}
                type="button"
                className={`rail-item ${subTab === item.id ? 'active' : ''}`}
                onClick={() => setSubTab(item.id)}
              >
                <span className="rail-item-left">
                  <Icon size={15} strokeWidth={1.9} />
                  <span>{item.label}</span>
                </span>
                {item.count ? <span className="rail-count">{item.count}</span> : null}
              </button>
            );
          })}
          <div className="divider" style={{ margin: '10px 0' }} />
          <div className="rail-section">Operations</div>
          <button type="button" className="rail-item" onClick={() => onNavigate('concierge')}>
            <span className="rail-item-left">
              <Sparkles size={15} />
              <span>Concierge Review Desk</span>
            </span>
          </button>
          <button type="button" className="rail-item" onClick={() => onNavigate('sales-order')}>
            <span className="rail-item-left">
              <Building2 size={15} />
              <span>Contracts &amp; Orders</span>
            </span>
          </button>
        </aside>

        <div>
          {subTab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div className="kpi-strip">
                <div className="kpi-cell">
                  <div className="kpi-label">Active Opt-In Members</div>
                  <div className="kpi-value">{activeSubscribers}</div>
                  <div className="kpi-note">Unlimited contacts included</div>
                </div>
                <div className="kpi-cell">
                  <div className="kpi-label">Library Categories</div>
                  <div className="kpi-value">{activeIndustry?.categories?.length || 0}</div>
                  <div className="kpi-note">{activeIndustry?.shortName} edition</div>
                </div>
                <div className="kpi-cell">
                  <div className="kpi-label">Newsletter Editions</div>
                  <div className="kpi-value">{newsletters.length}</div>
                  <div className="kpi-note">Bi-weekly / monthly automated</div>
                </div>
                <div className="kpi-cell">
                  <div className="kpi-label">Social Article Clicks</div>
                  <div className="kpi-value">{totalSocialClicks}</div>
                  <div className="kpi-note">{campaigns.length} OnTarget emails</div>
                </div>
              </div>

              <div className="grid-2">
                <div className="paper paper-padded">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <BarChart3 size={18} color="var(--brand-emerald)" />
                    <h2 className="font-serif" style={{ fontSize: 26 }}>Quick Actions &amp; Workflow</h2>
                  </div>
                  <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--ink-secondary)' }}>
                    {user
                      ? 'Your firm workspace is live and synced. Launch a newsletter, target a client segment with OnTarget emails, or embed your sign-up form.'
                      : 'Explore every tool below freely. When you save your first firm, contact, edition, or sales order, you will sign in with Google to save securely.'}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setSubTab('composer')}>
                      Compose Newsletter
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSubTab('library')}>
                      Browse {activeIndustry?.categories?.length || 0} Categories
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSubTab('ontarget')}>
                      Send OnTarget Email
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSubTab('contacts')}>
                      Embed Sign-Up Form
                    </button>
                  </div>
                </div>

                {/* Built-in Online Help Center */}
                <div className="paper paper-padded">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <HelpCircle size={18} color="var(--brand-emerald)" />
                    <h2 className="font-serif" style={{ fontSize: 26 }}>Online Help &amp; Unlimited Support</h2>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <li>
                      <strong>White-Glove Setup Included:</strong> Custom newsletter design, CSV contact import assistance, and live platform training.
                    </li>
                    <li>
                      <strong>Unlimited Support Channels:</strong> Phone <code>(240) 408-4002</code>, email support, or live concierge ticket queue in the Concierge Desk.
                    </li>
                    <li>
                      <strong>Reputation Guardrail:</strong> Only upload direct clients, active prospects, and referral partners—never purchased or harvested lists.
                    </li>
                    <li>
                      <strong>Multi-Channel Reuse:</strong> Every article in the library can be edited and copied directly onto your firm website, blog, and social profiles.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {subTab === 'composer' && (
            <NewsletterComposerTab
              firm={activeFirm}
              activeIndustry={activeIndustry}
              availableArticles={availableArticles}
            />
          )}

          {subTab === 'library' && (
            <ContentLibraryTab
              firm={activeFirm}
              activeIndustry={activeIndustry}
              seedArticles={SEED_ARTICLES}
            />
          )}

          {subTab === 'contacts' && (
            <ContactsAndFormsTab firm={activeFirm} onOpenSubscribeForm={onOpenSubscribeForm} />
          )}

          {subTab === 'ontarget' && (
            <OnTargetTab
              firm={activeFirm}
              activeIndustry={activeIndustry}
              industryTemplates={industryTemplates}
            />
          )}

          {subTab === 'social' && (
            <SocialAndReportingTab firm={activeFirm} availableArticles={availableArticles} />
          )}

          {subTab === 'integrations' && (
            <IntegrationsAndBrandingTab firm={activeFirm} activeIndustry={activeIndustry} />
          )}
        </div>
      </div>

      {/* Add New Client Firm Modal */}
      {showNewFirmModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create firm workspace">
          <div className="modal-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="font-serif" style={{ fontSize: 28 }}>Create Client Firm Workspace</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNewFirmModal(false)}>
                Close
              </button>
            </div>
            <form onSubmit={handleCreateFirm} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label htmlFor="nf-name">Firm Legal Name *</label>
                <input
                  id="nf-name"
                  className="input"
                  required
                  value={firmName}
                  onChange={(e) => setFirmName(e.target.value)}
                  placeholder="McElroy & Company PC, CPAs"
                />
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="nf-industry">Industry Edition</label>
                  <select
                    id="nf-industry"
                    className="select"
                    value={firmIndustry}
                    onChange={(e) => setFirmIndustry(e.target.value)}
                  >
                    {allIndustries.map((ind) => (
                      <option key={ind.id} value={ind.id}>{ind.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="nf-cadence">Delivery Cadence</label>
                  <select
                    id="nf-cadence"
                    className="select"
                    value={firmCadence}
                    onChange={(e) => setFirmCadence(e.target.value)}
                  >
                    <option value="bi-weekly">Bi-Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="nf-website">Firm Website URL</label>
                  <input
                    id="nf-website"
                    className="input"
                    value={firmWebsite}
                    onChange={(e) => setFirmWebsite(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="nf-phone">Phone Number</label>
                  <input
                    id="nf-phone"
                    className="input"
                    value={firmPhone}
                    onChange={(e) => setFirmPhone(e.target.value)}
                    placeholder="(972) 555-0148"
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="nf-address">Mailing Address (for CAN-SPAM Compliance Footer)</label>
                <input
                  id="nf-address"
                  className="input"
                  value={firmAddress}
                  onChange={(e) => setFirmAddress(e.target.value)}
                  placeholder="5002 Morris Ave, Addison TX 75001"
                />
              </div>
              <label className="checkbox-row">
                <input
                  id="nf-concierge"
                  type="checkbox"
                  checked={firmConcierge}
                  onChange={(e) => setFirmConcierge(e.target.checked)}
                />
                <span>Enable $50/mo Content Management Service Agreement (Concierge review before each send)</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowNewFirmModal(false)}>
                  Cancel
                </button>
                <button id="btn-submit-new-firm" type="submit" className="btn btn-primary" disabled={savingFirm}>
                  {savingFirm ? 'Creating Workspace...' : 'Create Firm Workspace'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </main>
  );
}
