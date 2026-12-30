import React, { useMemo, useState } from 'react';
import { Calendar, Check, Code, Copy, ExternalLink, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.jsx';

export default function NewsletterComposerTab({ firm, activeIndustry, availableArticles }) {
  const {
    user,
    newsletters,
    contacts,
    saveNewsletter,
    updateFirm,
    requireUser,
    showToast,
  } = usePlatform();

  const [editionTitle, setEditionTitle] = useState(`${activeIndustry?.shortName || 'Client'} Advisory Briefing — Q1 2027`);
  const [subjectLine, setSubjectLine] = useState('Timely Planning Strategies, Deadlines & Client Updates');
  const [cadence, setCadence] = useState(firm?.cadence || 'bi-weekly');
  const [scheduledFor, setScheduledFor] = useState('2027-01-19T09:00');
  const [selectedIds, setSelectedIds] = useState(() => availableArticles.slice(0, 3).map((a) => a.id));
  const [bannerHeadline, setBannerHeadline] = useState('Schedule Your Annual Strategic Review With Our Partner Team');
  const [bannerCta, setBannerCta] = useState('Book Consultation');
  const [bannerLinkUrl, setBannerLinkUrl] = useState(firm?.websiteUrl || 'https://yourfirm.example.com/contact');
  const [saving, setSaving] = useState(false);
  const [compiledHtml, setCompiledHtml] = useState('');
  const [copiedHtml, setCopiedHtml] = useState(false);

  const selectedArticles = useMemo(() => {
    const byId = new Map(availableArticles.map((a) => [a.id, a]));
    return selectedIds.map((id) => byId.get(id)).filter(Boolean);
  }, [availableArticles, selectedIds]);

  function toggleArticle(articleId) {
    setSelectedIds((prev) =>
      prev.includes(articleId) ? prev.filter((id) => id !== articleId) : [...prev, articleId]
    );
  }

  async function handleSaveEdition(status) {
    setSaving(true);
    try {
      await saveNewsletter({
        firmId: firm?.id || 'default-firm',
        industryId: activeIndustry?.id || 'accounting',
        title: editionTitle,
        subjectLine,
        cadence,
        scheduledFor,
        status,
        articleIds: selectedIds,
        bannerHeadline,
        bannerCta,
        bannerLinkUrl,
        conciergeNotes:
          status === 'in_concierge_review'
            ? 'Submitted to Concierge Content Management desk for service-line review & optimization.'
            : '',
        recipientCount: contacts.filter((c) => c.status !== 'unsubscribed').length || 0,
        openRate: status === 'sent' ? 49.6 : 0,
        clickRate: status === 'sent' ? 14.2 : 0,
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleCompileHtml() {
    const u = await requireUser();
    if (!u) return;
    try {
      const token = await u.getIdToken();
      const resp = await fetch('/api/newsletters/compile-html', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          firmName: firm?.name || 'Your Advisory Firm',
          accentColor: firm?.accentColor || activeIndustry?.accentColor || '#0F5132',
          editionTitle,
          bannerHeadline,
          bannerCta,
          bannerLinkUrl,
          address: firm?.address || '',
          articles: selectedArticles,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.html) {
        setCompiledHtml(data.html);
        showToast('Responsive newsletter HTML compiled and ready to export.');
      }
    } catch {
      showToast('Unable to compile HTML right now.');
    }
  }

  function copyBlogExport() {
    const md = [
      `# ${editionTitle}`,
      '',
      ...selectedArticles.flatMap((a) => [`## ${a.title}`, `*${a.category} (${a.articleType})*`, '', a.body || a.summary, '']),
    ].join('\n');
    navigator.clipboard?.writeText(md);
    showToast('Edition copied as Website/Blog Markdown.');
  }

  const accent = firm?.accentColor || activeIndustry?.accentColor || '#0F5132';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left Composer Controls */}
        <div className="paper paper-padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div className="eyebrow">Automated Delivery &amp; Branded Designer</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>Newsletter Edition Composer</h2>
          </div>

          <div className="field">
            <label htmlFor="nl-title">Edition Title</label>
            <input
              id="nl-title"
              className="input"
              value={editionTitle}
              onChange={(e) => setEditionTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="nl-subject">Email Subject Line</label>
            <input
              id="nl-subject"
              className="input"
              value={subjectLine}
              onChange={(e) => setSubjectLine(e.target.value)}
            />
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label htmlFor="nl-cadence">Automatic Delivery Cadence</label>
              <select
                id="nl-cadence"
                className="select"
                value={cadence}
                onChange={(e) => {
                  setCadence(e.target.value);
                  if (user && firm?.id && !String(firm.id).startsWith('sample-')) {
                    updateFirm(firm.id, { cadence: e.target.value });
                  }
                }}
              >
                <option value="bi-weekly">Bi-Weekly (Every 2 Weeks)</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom Frequency</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="nl-schedule-dt">Next Scheduled Send</label>
              <input
                id="nl-schedule-dt"
                type="datetime-local"
                className="input"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
              />
            </div>
          </div>

          {/* Custom Promotional Banner linked to website */}
          <div className="paper-subtle" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: 13 }}>Custom Website-Linked Banner</strong>
            <div className="field">
              <label htmlFor="nl-banner-headline">Banner Headline</label>
              <input
                id="nl-banner-headline"
                className="input"
                value={bannerHeadline}
                onChange={(e) => setBannerHeadline(e.target.value)}
              />
            </div>
            <div className="grid-2" style={{ gap: 8 }}>
              <div className="field">
                <label htmlFor="nl-banner-cta">CTA Label</label>
                <input
                  id="nl-banner-cta"
                  className="input"
                  value={bannerCta}
                  onChange={(e) => setBannerCta(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="nl-banner-url">Website Link URL</label>
                <input
                  id="nl-banner-url"
                  className="input"
                  value={bannerLinkUrl}
                  onChange={(e) => setBannerLinkUrl(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Article Picker */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>Select Articles ({selectedIds.length} in edition)</strong>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Includes library + custom firm articles</span>
            </div>
            <div style={{ maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
              {availableArticles.map((art) => {
                const picked = selectedIds.includes(art.id);
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => toggleArticle(art.id)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      textAlign: 'left',
                      padding: '9px 11px',
                      borderRadius: 4,
                      border: `1px solid ${picked ? accent : 'var(--border-hairline)'}`,
                      background: picked ? 'var(--brand-emerald-soft)' : '#ffffff',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{art.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        {art.category} · {art.articleType}
                      </div>
                    </div>
                    {picked ? <Trash2 size={14} color={accent} /> : <Plus size={14} color="var(--ink-muted)" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
            <button
              id="btn-schedule-edition"
              type="button"
              className="btn btn-primary"
              disabled={saving || selectedIds.length === 0}
              onClick={() => handleSaveEdition('scheduled')}
            >
              <Calendar size={14} />
              Schedule Automated Send
            </button>
            <button
              id="btn-submit-concierge"
              type="button"
              className="btn btn-ochre"
              disabled={saving || selectedIds.length === 0}
              onClick={() => handleSaveEdition('in_concierge_review')}
            >
              <Sparkles size={14} />
              Send to Concierge Review
            </button>
            <button
              id="btn-compile-email-html"
              type="button"
              className="btn btn-secondary"
              onClick={handleCompileHtml}
            >
              <Code size={14} />
              Export Email HTML
            </button>
            <button
              id="btn-copy-blog-md"
              type="button"
              className="btn btn-ghost"
              onClick={copyBlogExport}
            >
              <Copy size={14} />
              Copy for Website / Blog
            </button>
          </div>

          {compiledHtml ? (
            <div className="paper-subtle" style={{ padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong style={{ fontSize: 12.5 }}>Compiled Email-Safe HTML</strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(compiledHtml);
                    setCopiedHtml(true);
                    showToast('Email HTML copied.');
                    window.setTimeout(() => setCopiedHtml(false), 2000);
                  }}
                >
                  {copiedHtml ? <Check size={12} /> : <Copy size={12} />}
                  {copiedHtml ? 'Copied' : 'Copy HTML'}
                </button>
              </div>
              <pre
                className="font-mono"
                style={{ maxHeight: 150, overflow: 'auto', fontSize: 11, margin: 0, background: '#fff', padding: 10 }}
              >
                {compiledHtml}
              </pre>
            </div>
          ) : null}
        </div>

        {/* Right Live Branded Broadsheet Preview */}
        <div className="broadsheet">
          <div className="broadsheet-masthead" style={{ background: accent }}>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.12em', opacity: 0.85 }}>
              {activeIndustry?.name} · {cadence.toUpperCase()} EDITION
            </div>
            <h3 className="font-serif" style={{ fontSize: 32, color: '#ffffff', marginTop: 6 }}>
              {firm?.name || 'McElroy & Company PC, CPAs'}
            </h3>
            <div style={{ fontSize: 14, opacity: 0.92, marginTop: 4 }}>{editionTitle}</div>
          </div>

          <img
            src="/images/newsletter-banner.jpg"
            alt="Editorial newsletter masthead artwork"
            className="broadsheet-banner-img"
          />

          {bannerHeadline ? (
            <div className="broadsheet-promo">
              <div>
                <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: accent, fontWeight: 700 }}>
                  Featured Firm Announcement
                </div>
                <div style={{ fontWeight: 600, fontSize: 15, marginTop: 2 }}>{bannerHeadline}</div>
              </div>
              {bannerLinkUrl ? (
                <a
                  href={bannerLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                  style={{ background: accent, color: '#ffffff', flexShrink: 0 }}
                >
                  {bannerCta || 'Learn More'}
                  <ExternalLink size={12} />
                </a>
              ) : null}
            </div>
          ) : null}

          {selectedArticles.length === 0 ? (
            <div style={{ padding: 28, color: 'var(--ink-muted)', textAlign: 'center' }}>
              Select at least one article on the left to preview your branded edition.
            </div>
          ) : (
            selectedArticles.map((art) => (
              <article key={art.id} className="broadsheet-article">
                <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.09em', color: accent, fontWeight: 700 }}>
                  {art.category} · {art.articleType}
                </div>
                <h4 className="font-serif" style={{ fontSize: 25, marginTop: 6 }}>{art.title}</h4>
                <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                  {art.summary || String(art.body || '').slice(0, 260)}
                </p>
              </article>
            ))
          )}

          <div
            style={{
              padding: '18px 28px',
              background: 'var(--bg-canvas)',
              borderTop: '1px solid var(--border-hairline)',
              fontSize: 12,
              color: 'var(--ink-muted)',
            }}
          >
            Published by <strong>{firm?.name || 'Your Advisory Firm'}</strong> · {firm?.address || 'Direct Opt-In Client List'} · No purchased or harvested lists permitted.
          </div>
        </div>
      </div>

      {/* Scheduled & Sent Editions History */}
      <div className="paper paper-padded">
        <h3 className="font-serif" style={{ fontSize: 24, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Send size={17} color="var(--brand-emerald)" />
          Scheduled, Concierge-Review &amp; Delivered Editions ({newsletters.length})
        </h3>
        {newsletters.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-muted)' }}>
            No editions scheduled yet. Compose your first edition above or submit it to Concierge Review.
          </p>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Edition Title</th>
                  <th>Cadence &amp; Schedule</th>
                  <th>Articles</th>
                  <th>Status</th>
                  <th>Performance</th>
                </tr>
              </thead>
              <tbody>
                {newsletters.map((n) => (
                  <tr key={n.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{n.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{n.subjectLine}</div>
                    </td>
                    <td className="font-mono" style={{ fontSize: 12.5 }}>
                      <div>{n.cadence}</div>
                      <div style={{ color: 'var(--ink-muted)' }}>{n.scheduledFor}</div>
                    </td>
                    <td className="font-mono">{(n.articleIds || []).length} articles</td>
                    <td>
                      <span
                        className={`tag ${
                          n.status === 'sent' || n.status === 'approved'
                            ? 'tag-emerald'
                            : n.status === 'in_concierge_review'
                              ? 'tag-ochre'
                              : ''
                        }`}
                      >
                        {String(n.status || 'draft').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="font-mono" style={{ fontSize: 12.5 }}>
                      {n.status === 'sent' ? `${n.openRate}% open · ${n.clickRate}% click` : 'Pending delivery'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
