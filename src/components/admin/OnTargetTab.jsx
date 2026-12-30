import React, { useMemo, useState } from 'react';
import { Filter, Mail, Send, Sparkles } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.jsx';

export default function OnTargetTab({ firm, activeIndustry, industryTemplates }) {
  const { user, contacts, campaigns, saveCampaign } = usePlatform();

  const [selectedTemplateId, setSelectedTemplateId] = useState(industryTemplates[0]?.id || '');
  const [category, setCategory] = useState(industryTemplates[0]?.category || 'Reminder');
  const [subject, setSubject] = useState(industryTemplates[0]?.subject || '');
  const [preheader, setPreheader] = useState(industryTemplates[0]?.preheader || '');
  const [body, setBody] = useState(industryTemplates[0]?.body || '');
  const [selectedTags, setSelectedTags] = useState([]);
  const [customFieldFilter, setCustomFieldFilter] = useState('');
  const [scheduledFor, setScheduledFor] = useState('2027-01-10T08:30');
  const [saving, setSaving] = useState(false);

  const activeContacts = useMemo(
    () => contacts.filter((c) => c.status !== 'unsubscribed'),
    [contacts]
  );

  const availableTags = useMemo(() => {
    const set = new Set();
    activeContacts.forEach((c) => (c.tags || []).forEach((t) => set.add(t)));
    if (set.size === 0) {
      return ['Tax Planning', 'S-Corp', 'CAS', 'COI / Referral Partner', 'Business Owner'];
    }
    return Array.from(set).sort();
  }, [activeContacts]);

  const matchedRecipients = useMemo(() => {
    const cf = customFieldFilter.trim().toLowerCase();
    return activeContacts.filter((c) => {
      if (selectedTags.length > 0) {
        const hasTag = selectedTags.some((t) => (c.tags || []).includes(t));
        if (!hasTag) return false;
      }
      if (cf) {
        const combined = `${c.customFieldLabel || ''} ${c.customFieldValue || ''} ${c.segmentType || ''}`.toLowerCase();
        if (!combined.includes(cf)) return false;
      }
      return true;
    });
  }, [activeContacts, selectedTags, customFieldFilter]);

  function applyTemplate(tpl) {
    setSelectedTemplateId(tpl.id);
    setCategory(tpl.category || 'Update & News');
    setSubject(tpl.subject || '');
    setPreheader(tpl.preheader || '');
    setBody(tpl.body || '');
    if (Array.isArray(tpl.recommendedTags)) {
      const matching = tpl.recommendedTags.filter((t) => availableTags.includes(t));
      setSelectedTags(matching);
    }
  }

  function toggleTag(tag) {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  const previewBody = useMemo(() => {
    const sample = matchedRecipients[0] || {
      firstName: 'Hannah',
      company: 'Lone Star Manufacturing',
    };
    return String(body || '')
      .replace(/\{\{first_name\}\}/gi, sample.firstName || 'Valued Client')
      .replace(/\{\{company\}\}/gi, sample.company || 'your organization')
      .replace(/\{\{firm_name\}\}/gi, firm?.name || 'Your Advisory Firm')
      .replace(/\{\{service_line\}\}/gi, activeIndustry?.serviceOfferings?.[0] || 'Advisory Services');
  }, [body, matchedRecipients, firm, activeIndustry]);

  async function handleSave(status) {
    setSaving(true);
    try {
      const recipientCount = matchedRecipients.length || (user ? 0 : 120);
      await saveCampaign({
        firmId: firm?.id || 'default-firm',
        industryId: activeIndustry?.id || 'accounting',
        category,
        subject,
        preheader,
        body,
        targetTags: selectedTags,
        customFieldFilter,
        recipientCount,
        status,
        scheduledFor,
        opens: status === 'sent' ? Math.round(recipientCount * 0.56) : 0,
        clicks: status === 'sent' ? Math.round(recipientCount * 0.19) : 0,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="paper paper-padded">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
          <div>
            <div className="eyebrow">Unlimited OnTarget Emails</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              Targeted Client &amp; Referral Communications
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)', maxWidth: 680 }}>
              Send unlimited standalone updates, deadline reminders, holiday greetings, announcements, and event invitations—segmented precisely by Tags and Custom Fields without interrupting your scheduled newsletter cadence.
            </p>
          </div>
          <span className="tag tag-emerald">Unlimited Monthly Sends Included</span>
        </div>

        {/* Template Shelf */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)', marginBottom: 8 }}>
            Ready-to-Use {activeIndustry?.name} Templates ({industryTemplates.length})
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {industryTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={`edition-tab ${selectedTemplateId === tpl.id ? 'active' : ''}`}
                onClick={() => applyTemplate(tpl)}
              >
                <Sparkles size={13} />
                <span>{tpl.name}</span>
                <span style={{ opacity: 0.72, fontSize: 11 }}>({tpl.category})</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* Composer */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="ontarget-category">Communication Category</label>
                <select
                  id="ontarget-category"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="Reminder">Deadline Reminder</option>
                  <option value="Update & News">Update &amp; Regulatory News</option>
                  <option value="Holiday Greeting">Holiday Greeting</option>
                  <option value="Announcement">Firm Announcement</option>
                  <option value="Event Invitation">Event / Webinar Invitation</option>
                  <option value="Referral Nurture">Referral Source Briefing</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="ontarget-schedule">Schedule Time</label>
                <input
                  id="ontarget-schedule"
                  type="datetime-local"
                  className="input"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="ontarget-subject">Subject Line</label>
              <input
                id="ontarget-subject"
                className="input"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Important Q1 Planning & Deadline Reminder"
              />
            </div>

            <div className="field">
              <label htmlFor="ontarget-preheader">Inbox Preheader</label>
              <input
                id="ontarget-preheader"
                className="input"
                value={preheader}
                onChange={(e) => setPreheader(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ontarget-body">
                Message Body (supports {'{{first_name}}'}, {'{{company}}'}, {'{{firm_name}}'})
              </label>
              <textarea
                id="ontarget-body"
                className="textarea"
                style={{ minHeight: 190 }}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>

            {/* Segment Targeting */}
            <div className="paper-subtle" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Filter size={14} /> Target Group (Tags &amp; Custom Fields)
                </strong>
                <span className="tag tag-emerald">
                  {matchedRecipients.length} matched {matchedRecipients.length === 1 ? 'contact' : 'contacts'}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {availableTags.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`tag ${active ? 'tag-emerald' : ''}`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => toggleTag(tag)}
                    >
                      {active ? '✓ ' : '+ '}
                      {tag}
                    </button>
                  );
                })}
              </div>
              <div className="field">
                <label htmlFor="ontarget-cf-filter">Custom Field Filter (optional, e.g. S-Corp, LLC, Partner)</label>
                <input
                  id="ontarget-cf-filter"
                  className="input"
                  value={customFieldFilter}
                  onChange={(e) => setCustomFieldFilter(e.target.value)}
                  placeholder="Match custom field label or value..."
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                id="btn-send-ontarget-now"
                type="button"
                className="btn btn-primary"
                disabled={saving || !subject.trim()}
                onClick={() => handleSave('sent')}
              >
                <Send size={14} />
                {saving ? 'Sending...' : 'Send OnTarget Email'}
              </button>
              <button
                id="btn-schedule-ontarget"
                type="button"
                className="btn btn-secondary"
                disabled={saving || !subject.trim()}
                onClick={() => handleSave('scheduled')}
              >
                Schedule for Later
              </button>
            </div>
          </div>

          {/* Live Personalized Inbox Preview */}
          <div className="broadsheet">
            <div
              style={{
                padding: '14px 20px',
                background: 'var(--bg-subtle)',
                borderBottom: '1px solid var(--border-hairline)',
                fontSize: 12.5,
              }}
            >
              <div><strong>From:</strong> {firm?.name || 'Your Advisory Firm'}</div>
              <div><strong>Subject:</strong> {subject || '(No subject)'}</div>
              {preheader ? <div style={{ color: 'var(--ink-muted)' }}>{preheader}</div> : null}
            </div>
            <div style={{ padding: 24 }}>
              <div
                style={{
                  borderLeft: `3px solid ${firm?.accentColor || activeIndustry?.accentColor || '#0F5132'}`,
                  paddingLeft: 14,
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'var(--ink-muted)' }}>
                  OnTarget {category}
                </div>
                <div className="font-serif" style={{ fontSize: 24 }}>{firm?.name || 'Your Advisory Firm'}</div>
              </div>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 14.5, lineHeight: 1.7, color: 'var(--ink-primary)' }}>
                {previewBody || 'Select a template or draft your OnTarget email to preview personalized merge fields.'}
              </div>
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-hairline)',
                  fontSize: 11.5,
                  color: 'var(--ink-muted)',
                }}
              >
                Delivered to opt-in contacts of {firm?.name || 'Your Advisory Firm'}.{' '}
                {firm?.address || ''} · Instant one-click unsubscribe enforced.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign History */}
      <div className="paper paper-padded">
        <h3 className="font-serif" style={{ fontSize: 24, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Mail size={18} color="var(--brand-emerald)" />
          OnTarget Broadcast History ({campaigns.length})
        </h3>
        {campaigns.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-muted)' }}>
            No OnTarget campaigns saved yet. Send or schedule your first targeted communication above.
          </p>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subject &amp; Category</th>
                  <th>Target Group</th>
                  <th>Recipients</th>
                  <th>Status</th>
                  <th>Opens / Clicks</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.subject}</div>
                      <span className="tag" style={{ marginTop: 4 }}>{c.category}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {(c.targetTags || []).length > 0
                          ? c.targetTags.map((t) => <span key={t} className="tag tag-emerald">{t}</span>)
                          : <span style={{ color: 'var(--ink-muted)', fontSize: 12.5 }}>All Active Subscribers</span>}
                      </div>
                      {c.customFieldFilter ? (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>{c.customFieldFilter}</div>
                      ) : null}
                    </td>
                    <td className="font-mono">{c.recipientCount || 0}</td>
                    <td>
                      <span className={`tag ${c.status === 'sent' ? 'tag-emerald' : 'tag-ochre'}`}>{c.status}</span>
                    </td>
                    <td className="font-mono">
                      {c.opens || 0} opens · {c.clicks || 0} clicks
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
