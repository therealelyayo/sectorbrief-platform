import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserCheck,
  UserX,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.jsx';

export default function ContactsAndFormsTab({ firm, onOpenSubscribeForm }) {
  const {
    user,
    contacts,
    publicSignups,
    addContact,
    importContactsBulk,
    toggleContactStatus,
    showToast,
  } = usePlatform();

  const [searchTerm, setSearchTerm] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');

  // Add contact form
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [company, setCompany] = useState('');
  const [segmentType, setSegmentType] = useState('client');
  const [tagsInput, setTagsInput] = useState('Tax Planning, S-Corp');
  const [customFieldLabel, setCustomFieldLabel] = useState('Entity Type');
  const [customFieldValue, setCustomFieldValue] = useState('');
  const [consentAttested, setConsentAttested] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Bulk CSV modal
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'email,firstName,lastName,company,segmentType,tags,customFieldValue\nalex.rivera@oakridgebuilders.com,Alex,Rivera,Oakridge Builders,client,Construction|Tax Planning,S-Corp\nsarah.patel@meridianlegal.com,Sarah,Patel,Meridian Legal LLP,referral_source,COI / Referral Partner,Attorney'
  );
  const [csvConsent, setCsvConsent] = useState(false);
  const [csvError, setCsvError] = useState('');
  const [importing, setImporting] = useState(false);

  // Embed snippet copy state
  const [copiedMode, setCopiedMode] = useState('');

  const firmContacts = useMemo(() => {
    if (!user) return [];
    if (!firm?.id) return contacts;
    const matched = contacts.filter((c) => c.firmId === firm.id);
    return matched.length > 0 ? matched : contacts;
  }, [user, contacts, firm]);

  const firmSignups = useMemo(() => {
    if (!user) return [];
    if (!firm?.id) return publicSignups;
    const matched = publicSignups.filter((s) => s.firmId === firm.id);
    return matched.length > 0 ? matched : publicSignups;
  }, [user, publicSignups, firm]);

  const allTags = useMemo(() => {
    const set = new Set();
    firmContacts.forEach((c) => (c.tags || []).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [firmContacts]);

  const filteredContacts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return firmContacts.filter((c) => {
      if (segmentFilter !== 'all' && c.segmentType !== segmentFilter) return false;
      if (tagFilter && !(c.tags || []).includes(tagFilter)) return false;
      if (!q) return true;
      const haystack = `${c.firstName} ${c.lastName} ${c.email} ${c.company} ${c.customFieldValue} ${(c.tags || []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [firmContacts, segmentFilter, tagFilter, searchTerm]);

  async function handleAddContact(e) {
    e.preventDefault();
    setFormError('');
    if (!consentAttested) {
      setFormError('You must attest that this contact is NOT from a purchased or harvested list.');
      return;
    }
    setSaving(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await addContact({
        firmId: firm?.id || 'default-firm',
        email,
        firstName,
        lastName,
        company,
        segmentType,
        tags,
        customFieldLabel,
        customFieldValue,
        source: 'manual',
        consentAttested: true,
      });
      setEmail('');
      setFirstName('');
      setLastName('');
      setCompany('');
      setCustomFieldValue('');
      setConsentAttested(false);
    } catch (err) {
      setFormError(err?.message || 'Unable to add contact.');
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkImport(e) {
    e.preventDefault();
    setCsvError('');
    if (!csvConsent) {
      setCsvError('Anti-spam compliance attestation is mandatory before importing any CSV.');
      return;
    }
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setCsvError('Paste a CSV header row followed by at least one contact row.');
      return;
    }
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(',').map((v) => v.trim());
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = cols[i] || '';
      });
      return {
        email: obj.email || cols[0],
        firstName: obj.firstname || obj.first_name || '',
        lastName: obj.lastname || obj.last_name || '',
        company: obj.company || '',
        segmentType: obj.segmenttype || obj.segment || 'client',
        tags: (obj.tags || 'CSV Import')
          .split('|')
          .map((t) => t.trim())
          .filter(Boolean),
        customFieldLabel: 'Service Line / Segment',
        customFieldValue: obj.customfieldvalue || obj.custom || '',
      };
    });

    setImporting(true);
    try {
      const count = await importContactsBulk(rows, firm?.id || 'default-firm');
      if (count > 0) {
        setShowCsvModal(false);
        setCsvConsent(false);
      } else {
        setCsvError('No valid email rows were found.');
      }
    } catch (err) {
      setCsvError(err?.message || 'Bulk CSV import failed.');
    } finally {
      setImporting(false);
    }
  }

  const firmSlug = firm?.slug || 'mcelroy-cpa';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const hostedSubscribeUrl = `${origin}/subscribe/${firmSlug}`;

  const iframeSnippet = `<iframe src="${hostedSubscribeUrl}" width="100%" height="580" style="border:1px solid #e6e1d6;border-radius:8px;max-width:560px;" title="Newsletter Sign-Up — ${firm?.name || 'Firm'}"></iframe>`;
  const signatureSnippet = `<a href="${hostedSubscribeUrl}" style="color:#0F5132;font-weight:600;text-decoration:underline;">Subscribe to ${firm?.name || 'our firm'}'s Client Briefing &rarr;</a>`;

  function copySnippet(text, mode) {
    navigator.clipboard?.writeText(text);
    setCopiedMode(mode);
    showToast('Embed code copied to clipboard.');
    window.setTimeout(() => setCopiedMode(''), 2000);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="banner banner-info">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldCheck size={18} />
          <span>
            <strong>Unlimited Member Database &amp; Deliverability Protection:</strong> Store unlimited clients, prospects, and referral sources with Tags and Custom Fields. Purchased or harvested lists are strictly prohibited.
          </span>
        </div>
        <button
          id="btn-open-csv-import"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowCsvModal(true)}
        >
          <Upload size={14} />
          Import CSV
        </button>
      </div>

      <div className="split-aside">
        {/* Contacts List */}
        <div className="paper paper-padded">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div>
              <h2 className="font-serif" style={{ fontSize: 28 }}>Member Database</h2>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-muted)' }}>
                {filteredContacts.length} showing · {firmContacts.filter((c) => c.status === 'subscribed').length} active opt-in subscribers
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ position: 'relative', minWidth: 200 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--ink-muted)' }} />
                <input
                  id="input-search-contacts"
                  className="input"
                  style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7 }}
                  placeholder="Search name, email, tag..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <select
                id="select-segment-filter"
                className="select"
                style={{ width: 'auto', paddingTop: 7, paddingBottom: 7 }}
                value={segmentFilter}
                onChange={(e) => setSegmentFilter(e.target.value)}
              >
                <option value="all">All Segments</option>
                <option value="client">Clients</option>
                <option value="prospect">Prospects</option>
                <option value="referral_source">Referral Sources</option>
              </select>
              {allTags.length > 0 ? (
                <select
                  id="select-tag-filter"
                  className="select"
                  style={{ width: 'auto', paddingTop: 7, paddingBottom: 7 }}
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                >
                  <option value="">All Tags</option>
                  {allTags.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              ) : null}
            </div>
          </div>

          {filteredContacts.length === 0 ? (
            <div className="paper-subtle" style={{ padding: 28, textAlign: 'center', color: 'var(--ink-secondary)' }}>
              {user
                ? 'No contacts match this filter yet. Add an opt-in contact on the right, import a CSV, or use the live Sign-Up Form below.'
                : 'Sign in with Google or add your first verified contact on the right to start your live Member Database.'}
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Contact</th>
                    <th>Segment</th>
                    <th>Tags &amp; Custom Field</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContacts.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {[c.firstName, c.lastName].filter(Boolean).join(' ') || 'Subscriber'}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{c.email}</div>
                        {c.company ? <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{c.company}</div> : null}
                      </td>
                      <td>
                        <span className="tag">{String(c.segmentType || 'client').replace('_', ' ')}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {(c.tags || []).map((t) => (
                            <span key={t} className="tag tag-emerald">{t}</span>
                          ))}
                        </div>
                        {c.customFieldValue ? (
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 4 }}>
                            {c.customFieldLabel || 'Field'}: <strong>{c.customFieldValue}</strong>
                          </div>
                        ) : null}
                      </td>
                      <td style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                        {String(c.source || 'manual').replace('_', ' ')}
                      </td>
                      <td>
                        <span className={`tag ${c.status === 'subscribed' ? 'tag-emerald' : 'tag-danger'}`}>
                          {c.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            toggleContactStatus(c.id, c.status === 'subscribed' ? 'unsubscribed' : 'subscribed')
                          }
                          title={c.status === 'subscribed' ? 'Unsubscribe' : 'Resubscribe'}
                        >
                          {c.status === 'subscribed' ? <UserX size={14} /> : <UserCheck size={14} />}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add Contact Panel */}
        <div className="paper paper-padded">
          <h3 className="font-serif" style={{ fontSize: 24, marginBottom: 4 }}>Add Verified Contact</h3>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--ink-muted)' }}>
            Tag contacts by practice line or custom field for targeted OnTarget email groups.
          </p>

          {formError ? (
            <div className="banner banner-error" role="alert" style={{ marginBottom: 14 }}>
              <span>{formError}</span>
            </div>
          ) : null}

          <form onSubmit={handleAddContact} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label htmlFor="contact-email">Email Address *</label>
              <input
                id="contact-email"
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@clientcompany.com"
              />
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="contact-first">First Name</label>
                <input
                  id="contact-first"
                  className="input"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Elena"
                />
              </div>
              <div className="field">
                <label htmlFor="contact-last">Last Name</label>
                <input
                  id="contact-last"
                  className="input"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Morales"
                />
              </div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="contact-company">Company</label>
                <input
                  id="contact-company"
                  className="input"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Horizon Logistics"
                />
              </div>
              <div className="field">
                <label htmlFor="contact-segment">Relationship</label>
                <select
                  id="contact-segment"
                  className="select"
                  value={segmentType}
                  onChange={(e) => setSegmentType(e.target.value)}
                >
                  <option value="client">Client</option>
                  <option value="prospect">Prospect</option>
                  <option value="referral_source">Referral Source (COI)</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="contact-tags">Tags (comma-separated)</label>
              <input
                id="contact-tags"
                className="input"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Tax Planning, S-Corp, CAS"
              />
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="contact-cf-label">Custom Field Name</label>
                <input
                  id="contact-cf-label"
                  className="input"
                  value={customFieldLabel}
                  onChange={(e) => setCustomFieldLabel(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="contact-cf-val">Custom Field Value</label>
                <input
                  id="contact-cf-val"
                  className="input"
                  value={customFieldValue}
                  onChange={(e) => setCustomFieldValue(e.target.value)}
                  placeholder="S-Corp / Dec 31 FYE"
                />
              </div>
            </div>

            <label className="checkbox-row" style={{ marginTop: 4 }}>
              <input
                id="contact-anti-spam-attest"
                type="checkbox"
                checked={consentAttested}
                onChange={(e) => setConsentAttested(e.target.checked)}
              />
              <span>
                I attest this contact has a direct relationship or opt-in consent and is <strong>not</strong> from a purchased or harvested list.
              </span>
            </label>

            <button id="btn-save-contact" type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={15} />
              {saving ? 'Saving Contact...' : 'Add to Member Database'}
            </button>
          </form>
        </div>
      </div>

      {/* Embeddable Newsletter Sign-Up Form Studio */}
      <div className="paper paper-padded">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 18 }}>
          <div>
            <div className="eyebrow">Website · Email Signature · Social Media</div>
            <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
              Embeddable Newsletter Sign-Up Form Studio
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--ink-secondary)', maxWidth: 640 }}>
              Place this branded opt-in form on your firm website, partner email signatures, and LinkedIn profile. Every new subscriber automatically lands in your Member Database with timestamped consent.
            </p>
          </div>
          <button
            id="btn-open-live-signup-form"
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenSubscribeForm(firmSlug)}
          >
            <ExternalLink size={15} />
            Open Live Hosted Form
          </button>
        </div>

        <div className="grid-2">
          <div className="paper-subtle" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Code2 size={14} /> Website Iframe Embed
              </strong>
              <button
                id="btn-copy-iframe-embed"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => copySnippet(iframeSnippet, 'iframe')}
              >
                {copiedMode === 'iframe' ? <Check size={13} /> : <Copy size={13} />}
                {copiedMode === 'iframe' ? 'Copied' : 'Copy HTML'}
              </button>
            </div>
            <pre
              className="font-mono"
              style={{
                margin: 0,
                fontSize: 11.5,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                background: '#ffffff',
                padding: 12,
                borderRadius: 4,
                border: '1px solid var(--border-hairline)',
              }}
            >
              {iframeSnippet}
            </pre>
          </div>

          <div className="paper-subtle" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>Email Signature &amp; Social Bio Link</strong>
              <button
                id="btn-copy-signature-embed"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => copySnippet(signatureSnippet, 'sig')}
              >
                {copiedMode === 'sig' ? <Check size={13} /> : <Copy size={13} />}
                {copiedMode === 'sig' ? 'Copied' : 'Copy Snippet'}
              </button>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 8 }}>
              Direct URL: <code className="font-mono">{hostedSubscribeUrl}</code>
            </div>
            <pre
              className="font-mono"
              style={{
                margin: 0,
                fontSize: 11.5,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                background: '#ffffff',
                padding: 12,
                borderRadius: 4,
                border: '1px solid var(--border-hairline)',
              }}
            >
              {signatureSnippet}
            </pre>
          </div>
        </div>

        {/* Public Sign-Up Audit Trail */}
        <div style={{ marginTop: 20 }}>
          <h4 style={{ fontSize: 13.5, marginBottom: 10 }}>
            Verified Website &amp; Signature Sign-Up Audit Log ({firmSignups.length})
          </h4>
          {firmSignups.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
              No public form sign-ups recorded yet. Click <strong>Open Live Hosted Form</strong> above to test an instant live subscription into your workspace.
            </p>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subscriber</th>
                    <th>Company</th>
                    <th>Channel</th>
                    <th>Consent</th>
                    <th>Recorded At</th>
                  </tr>
                </thead>
                <tbody>
                  {firmSignups.slice(0, 10).map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.firstName || 'Subscriber'}</strong> · {s.email}
                      </td>
                      <td>{s.company || '—'}</td>
                      <td><span className="tag">{s.sourceChannel || 'Website'}</span></td>
                      <td><span className="tag tag-emerald">Opt-In Verified</span></td>
                      <td className="font-mono" style={{ fontSize: 12 }}>
                        {String(s.createdAt || '').slice(0, 16).replace('T', ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* CSV Import Modal */}
      {showCsvModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Import Contacts CSV">
          <div className="modal-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 className="font-serif" style={{ fontSize: 28 }}>Bulk CSV Contact Import</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCsvModal(false)}>
                Close
              </button>
            </div>
            <div className="banner banner-warning" style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={16} />
                <span>
                  Purchased, rented, or scraped lists are strictly prohibited under your Sales Order agreement.
                </span>
              </div>
            </div>
            {csvError ? (
              <div className="banner banner-error" style={{ marginBottom: 12 }}>{csvError}</div>
            ) : null}
            <form onSubmit={handleBulkImport} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field">
                <label htmlFor="csv-paste-area">
                  CSV Data (headers: email, firstName, lastName, company, segmentType, tags [pipe-separated], customFieldValue)
                </label>
                <textarea
                  id="csv-paste-area"
                  className="textarea font-mono"
                  style={{ minHeight: 160, fontSize: 12 }}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
              </div>
              <label className="checkbox-row">
                <input
                  id="csv-consent-checkbox"
                  type="checkbox"
                  checked={csvConsent}
                  onChange={(e) => setCsvConsent(e.target.checked)}
                />
                <span>
                  I confirm all contacts in this CSV are verified clients, active inquiries, or referral partners—zero purchased or harvested lists.
                </span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCsvModal(false)}>
                  Cancel
                </button>
                <button id="btn-submit-csv-import" type="submit" className="btn btn-primary" disabled={importing}>
                  {importing ? 'Importing...' : 'Verify & Import Contacts'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
