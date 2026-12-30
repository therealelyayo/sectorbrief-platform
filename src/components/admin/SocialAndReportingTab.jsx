import React, { useMemo, useState } from 'react';
import { BarChart3, CalendarClock, MousePointerClick, Share2 } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.jsx';

const PLATFORM_LABELS = {
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  x: 'X (Twitter)',
};

export default function SocialAndReportingTab({ firm, availableArticles }) {
  const {
    user,
    socialPosts,
    newsletters,
    campaigns,
    saveSocialPost,
    recordSocialClick,
  } = usePlatform();

  const [selectedArticleId, setSelectedArticleId] = useState(availableArticles[0]?.id || '');
  const [platform, setPlatform] = useState('linkedin');
  const [caption, setCaption] = useState(
    availableArticles[0]?.socialCaptions?.linkedin || availableArticles[0]?.summary || ''
  );
  const [linkUrl, setLinkUrl] = useState(
    `${firm?.websiteUrl || 'https://yourfirm.example.com'}/insights/${availableArticles[0]?.id || 'briefing'}`
  );
  const [scheduledFor, setScheduledFor] = useState('2027-01-15T10:00');
  const [saving, setSaving] = useState(false);

  function handleSelectArticle(articleId, nextPlatform = platform) {
    setSelectedArticleId(articleId);
    const art = availableArticles.find((a) => a.id === articleId);
    if (art) {
      setCaption(art.socialCaptions?.[nextPlatform] || art.summary || art.title);
      setLinkUrl(`${firm?.websiteUrl || 'https://yourfirm.example.com'}/insights/${art.id}`);
    }
  }

  function handlePlatformChange(nextPlatform) {
    setPlatform(nextPlatform);
    const art = availableArticles.find((a) => a.id === selectedArticleId);
    if (art?.socialCaptions?.[nextPlatform]) {
      setCaption(art.socialCaptions[nextPlatform]);
    }
  }

  async function handleSchedulePost(e) {
    e.preventDefault();
    const art = availableArticles.find((a) => a.id === selectedArticleId);
    setSaving(true);
    try {
      await saveSocialPost({
        firmId: firm?.id || 'default-firm',
        articleId: art?.id || selectedArticleId,
        articleTitle: art?.title || 'Client Advisory Article',
        platform,
        caption,
        linkUrl,
        scheduledFor,
        status: 'scheduled',
        clicks: 0,
        impressions: 0,
      });
    } finally {
      setSaving(false);
    }
  }

  // Per-Article, Per-Platform Engagement Matrix
  const engagementByArticle = useMemo(() => {
    const map = new Map();
    socialPosts.forEach((p) => {
      const key = p.articleTitle || p.articleId || 'Untitled';
      if (!map.has(key)) {
        map.set(key, {
          title: key,
          linkedin: 0,
          facebook: 0,
          x: 0,
          totalClicks: 0,
          impressions: 0,
        });
      }
      const row = map.get(key);
      const clicks = Number(p.clicks) || 0;
      const impressions = Number(p.impressions) || 0;
      if (p.platform === 'linkedin') row.linkedin += clicks;
      if (p.platform === 'facebook') row.facebook += clicks;
      if (p.platform === 'x') row.x += clicks;
      row.totalClicks += clicks;
      row.impressions += impressions;
    });
    return Array.from(map.values()).sort((a, b) => b.totalClicks - a.totalClicks);
  }, [socialPosts]);

  const maxClicks = Math.max(1, ...engagementByArticle.map((r) => r.totalClicks));
  const totalSocialClicks = socialPosts.reduce((sum, p) => sum + (Number(p.clicks) || 0), 0);
  const totalSocialImpressions = socialPosts.reduce((sum, p) => sum + (Number(p.impressions) || 0), 0);

  const sentNewsletters = newsletters.filter((n) => n.status === 'sent');
  const avgOpenRate =
    sentNewsletters.length > 0
      ? (sentNewsletters.reduce((s, n) => s + (Number(n.openRate) || 0), 0) / sentNewsletters.length).toFixed(1)
      : '48.2';
  const totalOnTargetClicks = campaigns.reduce((s, c) => s + (Number(c.clicks) || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Online Reporting KPI Strip */}
      <div className="kpi-strip">
        <div className="kpi-cell">
          <div className="kpi-label">Avg Newsletter Open Rate</div>
          <div className="kpi-value">{avgOpenRate}%</div>
          <div className="kpi-note">{sentNewsletters.length} delivered editions tracked</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Social Article Clicks</div>
          <div className="kpi-value">{totalSocialClicks}</div>
          <div className="kpi-note">Across LinkedIn, Facebook &amp; X</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Social Impressions</div>
          <div className="kpi-value">{totalSocialImpressions.toLocaleString()}</div>
          <div className="kpi-note">
            CTR: {totalSocialImpressions ? ((totalSocialClicks / totalSocialImpressions) * 100).toFixed(1) : '0.0'}%
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">OnTarget Campaign Clicks</div>
          <div className="kpi-value">{totalOnTargetClicks}</div>
          <div className="kpi-note">{campaigns.length} segmented broadcasts</div>
        </div>
      </div>

      <div className="split-aside">
        {/* Engagement Report: Clicks Per Article, Per Platform */}
        <div className="paper paper-padded">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <div className="eyebrow">Online Reporting</div>
              <h2 className="font-serif" style={{ fontSize: 28, marginTop: 4 }}>
                Social Engagement Report — By Article &amp; Platform
              </h2>
            </div>
            <BarChart3 size={20} color="var(--brand-emerald)" />
          </div>

          {engagementByArticle.length === 0 ? (
            <div className="paper-subtle" style={{ padding: 24, color: 'var(--ink-secondary)' }}>
              {user
                ? 'Schedule and publish articles on the right to see per-article click breakdown across LinkedIn, Facebook, and X.'
                : 'Sign in with Google or schedule a post on the right to start recording live per-article social click analytics.'}
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>LinkedIn</th>
                    <th>Facebook</th>
                    <th>X</th>
                    <th>Total Clicks</th>
                    <th style={{ width: 130 }}>Share of Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {engagementByArticle.map((row) => (
                    <tr key={row.title}>
                      <td style={{ fontWeight: 600 }}>{row.title}</td>
                      <td className="font-mono">{row.linkedin}</td>
                      <td className="font-mono">{row.facebook}</td>
                      <td className="font-mono">{row.x}</td>
                      <td className="font-mono" style={{ fontWeight: 700, color: 'var(--brand-emerald)' }}>
                        {row.totalClicks}
                      </td>
                      <td>
                        <div className="bar-track" style={{ marginTop: 6 }}>
                          <div className="bar-fill" style={{ width: `${Math.round((row.totalClicks / maxClicks) * 100)}%` }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Scheduled & Published Social Posts Queue */}
          <div className="divider" />
          <h3 className="font-serif" style={{ fontSize: 22, marginBottom: 12 }}>
            Scheduled &amp; Published Social Queue ({socialPosts.length})
          </h3>
          {socialPosts.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-muted)' }}>No social posts scheduled yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {socialPosts.map((post) => (
                <div
                  key={post.id}
                  className="paper-subtle"
                  style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <span className="tag tag-emerald">{PLATFORM_LABELS[post.platform] || post.platform}</span>
                      <span className="tag">{post.status}</span>
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{post.scheduledFor}</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{post.articleTitle}</div>
                    <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--ink-secondary)' }}>{post.caption}</p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="font-mono" style={{ fontSize: 13, fontWeight: 700 }}>
                      {post.clicks || 0} clicks
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginBottom: 6 }}>
                      {post.impressions || 0} views
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => recordSocialClick(post.id, post.clicks, post.impressions)}
                    >
                      <MousePointerClick size={13} />
                      Log Click
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Schedule Social Share Form */}
        <div className="paper paper-padded">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Share2 size={17} color="var(--brand-emerald)" />
            <h3 className="font-serif" style={{ fontSize: 24 }}>Schedule Article Share</h3>
          </div>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--ink-muted)' }}>
            Repurpose any newsletter or library article across social channels with automatic engagement tracking.
          </p>

          <form onSubmit={handleSchedulePost} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label htmlFor="social-article-select">Select Article</label>
              <select
                id="social-article-select"
                className="select"
                value={selectedArticleId}
                onChange={(e) => handleSelectArticle(e.target.value)}
              >
                {availableArticles.map((art) => (
                  <option key={art.id} value={art.id}>
                    [{art.category}] {art.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="social-platform-select">Platform</label>
              <select
                id="social-platform-select"
                className="select"
                value={platform}
                onChange={(e) => handlePlatformChange(e.target.value)}
              >
                <option value="linkedin">LinkedIn</option>
                <option value="facebook">Facebook</option>
                <option value="x">X (Twitter)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="social-caption">Post Copy</label>
              <textarea
                id="social-caption"
                className="textarea"
                required
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="social-link">Destination Firm Article URL</label>
              <input
                id="social-link"
                className="input"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="social-schedule-dt">Publish Date &amp; Time</label>
              <input
                id="social-schedule-dt"
                type="datetime-local"
                className="input"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
              />
            </div>

            <button id="btn-schedule-social-post" type="submit" className="btn btn-primary" disabled={saving}>
              <CalendarClock size={15} />
              {saving ? 'Scheduling...' : `Schedule to ${PLATFORM_LABELS[platform]}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
