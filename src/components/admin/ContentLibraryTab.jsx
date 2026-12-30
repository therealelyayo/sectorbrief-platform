import React, { useMemo, useState } from 'react';
import { BookOpen, Copy, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.jsx';

export default function ContentLibraryTab({ firm, activeIndustry, seedArticles }) {
  const { customArticles, saveArticle, deleteArticle, showToast } = usePlatform();

  const [groupFilter, setGroupFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Editor modal (edit library article or author custom article/banner)
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => activeIndustry?.categories || [], [activeIndustry]);

  const filteredCategories = useMemo(() => {
    return categories.filter((cat) => {
      if (groupFilter !== 'ALL' && cat.group !== groupFilter) return false;
      if (searchTerm.trim()) {
        return cat.name.toLowerCase().includes(searchTerm.trim().toLowerCase());
      }
      return true;
    });
  }, [categories, groupFilter, searchTerm]);

  const mergedArticles = useMemo(() => {
    const firmCustom = customArticles
      .filter((a) => a.industryId === activeIndustry?.id)
      .map((a) => ({ ...a, isCustomSaved: true }));
    const baseSeed = seedArticles
      .filter((a) => a.industryId === activeIndustry?.id)
      .map((a) => ({ ...a, isCustomSaved: false }));
    return [...firmCustom, ...baseSeed];
  }, [customArticles, seedArticles, activeIndustry]);

  const visibleArticles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return mergedArticles.filter((a) => {
      if (groupFilter !== 'ALL' && a.articleType !== groupFilter && !a.isCustomSaved) return false;
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return `${a.title} ${a.subtitle || ''} ${a.category} ${a.summary || ''} ${a.body || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [mergedArticles, groupFilter, categoryFilter, searchTerm]);

  function openNewArticle(type = 'Custom') {
    setEditing({
      title: '',
      subtitle: '',
      category: categories[0]?.name || 'Firm Advisory',
      articleType: type,
      summary: '',
      body: '',
      linkUrl: firm?.websiteUrl || '',
      tagsText: `${activeIndustry?.shortName || 'Advisory'}, Firm Update`,
    });
  }

  function openEditFromSeed(article) {
    setEditing({
      title: article.title,
      subtitle: article.subtitle || '',
      category: article.category,
      articleType: article.articleType || 'General',
      summary: article.summary || '',
      body: article.body || '',
      linkUrl: article.linkUrl || firm?.websiteUrl || '',
      tagsText: (article.tags || []).join(', '),
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editing?.title?.trim() || !editing?.body?.trim()) return;
    setSaving(true);
    try {
      const tags = String(editing.tagsText || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const saved = await saveArticle({
        firmId: firm?.id || 'default-firm',
        industryId: activeIndustry?.id || 'accounting',
        title: editing.title,
        subtitle: editing.subtitle,
        category: editing.category,
        articleType: editing.articleType,
        summary: editing.summary || editing.body.slice(0, 220),
        body: editing.body,
        linkUrl: editing.linkUrl,
        tags,
      });
      if (saved) setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  function copyForWebsite(article) {
    const text = `${article.title}\n${article.subtitle ? `${article.subtitle}\n` : ''}\n${article.body}\n\n— Published by ${firm?.name || 'Your Advisory Firm'}`;
    navigator.clipboard?.writeText(text);
    showToast('Article copied — ready to paste onto your website, blog, or social media.');
  }

  const displayedCats = showAllCategories ? filteredCategories : filteredCategories.slice(0, 24);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Header & Controls */}
      <div className="paper paper-padded">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
          <div>
            <div className="eyebrow">
              {categories.length} Content Categories · Editable &amp; Reusable Across Web, Blog &amp; Social
            </div>
            <h2 className="font-serif" style={{ fontSize: 30, marginTop: 4 }}>
              {activeIndustry?.name} Content Library
            </h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              id="btn-new-custom-article"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openNewArticle('Custom')}
            >
              <Plus size={14} />
              Write Custom Article
            </button>
            <button
              id="btn-new-custom-banner"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => openNewArticle('Banner')}
            >
              <Plus size={14} />
              Create Website-Linked Banner
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 16 }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--ink-muted)' }} />
            <input
              id="input-search-library"
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Search categories, tax/advisory topics, or article copy..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {['ALL', 'General', 'Target', 'Trigger', 'OnTarget Template'].map((grp) => (
            <button
              key={grp}
              type="button"
              className={`edition-tab ${groupFilter === grp ? 'active' : ''}`}
              onClick={() => {
                setGroupFilter(grp);
                setCategoryFilter('ALL');
              }}
            >
              {grp === 'ALL' ? `All Groups (${categories.length})` : grp}
            </button>
          ))}
        </div>

        {/* Category Taxonomy Chips */}
        <div className="paper-subtle" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <strong style={{ fontSize: 12.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>
              {activeIndustry?.shortName} Category Taxonomy ({filteredCategories.length} matching)
            </strong>
            <div style={{ display: 'flex', gap: 8 }}>
              {categoryFilter !== 'ALL' ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCategoryFilter('ALL')}
                >
                  Clear Category Filter
                </button>
              ) : null}
              {filteredCategories.length > 24 ? (
                <button
                  id="btn-toggle-all-categories"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowAllCategories((v) => !v)}
                >
                  {showAllCategories ? 'Show Compact View' : `Expand All ${filteredCategories.length} Categories`}
                </button>
              ) : null}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {displayedCats.map((cat) => {
              const isSelected = categoryFilter === cat.name;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`tag ${isSelected ? 'tag-emerald' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setCategoryFilter(isSelected ? 'ALL' : cat.name)}
                >
                  <span>{cat.name}</span>
                  <span style={{ opacity: 0.65, fontSize: 10 }}>· {cat.group}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Articles Feed */}
      <div className="grid-2">
        {visibleArticles.map((art) => (
          <article key={art.id} className="paper paper-padded" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span className="tag tag-emerald">{art.category}</span>
                <span className="tag">{art.articleType}</span>
                {art.isCustomSaved ? <span className="tag tag-ochre">Customized / Firm Saved</span> : null}
              </div>
              {art.isCustomSaved ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => deleteArticle(art.id)}
                  title="Delete custom article"
                >
                  <Trash2 size={14} />
                </button>
              ) : null}
            </div>

            <h3 className="font-serif" style={{ fontSize: 25 }}>{art.title}</h3>
            {art.subtitle ? (
              <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink-secondary)' }}>{art.subtitle}</div>
            ) : null}

            <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
              {art.summary || String(art.body || '').slice(0, 260)}
            </p>

            <details style={{ fontSize: 13.5, color: 'var(--ink-primary)' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--brand-emerald)' }}>
                Read Full Article ({art.readMinutes || 3} min read)
              </summary>
              <div style={{ whiteSpace: 'pre-wrap', marginTop: 10, lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
                {art.body}
              </div>
            </details>

            <div
              style={{
                marginTop: 'auto',
                paddingTop: 12,
                borderTop: '1px solid var(--border-hairline)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openEditFromSeed(art)}
              >
                <Edit3 size={13} />
                Edit &amp; Personalize
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => copyForWebsite(art)}
              >
                <Copy size={13} />
                Copy for Website / Blog
              </button>
            </div>
          </article>
        ))}
      </div>

      {visibleArticles.length === 0 ? (
        <div className="paper paper-padded" style={{ textAlign: 'center', color: 'var(--ink-secondary)' }}>
          <BookOpen size={28} color="var(--ink-muted)" style={{ marginBottom: 8 }} />
          <div>No articles match your current filter. Clear filters or author a custom article for this category.</div>
        </div>
      ) : null}

      {/* Edit / Author Modal */}
      {editing ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit or create article">
          <div className="modal-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="font-serif" style={{ fontSize: 28 }}>
                {editing.articleType === 'Banner' ? 'Custom Promotional Banner' : 'Personalize / Author Article'}
              </h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
                Close
              </button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label htmlFor="art-edit-title">Headline *</label>
                <input
                  id="art-edit-title"
                  className="input"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="art-edit-sub">Subtitle</label>
                <input
                  id="art-edit-sub"
                  className="input"
                  value={editing.subtitle}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                />
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="art-edit-cat">Content Category</label>
                  <select
                    id="art-edit-cat"
                    className="select"
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    <option value="Firm News & Custom">Firm News &amp; Custom</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="art-edit-type">Content Type</label>
                  <select
                    id="art-edit-type"
                    className="select"
                    value={editing.articleType}
                    onChange={(e) => setEditing({ ...editing, articleType: e.target.value })}
                  >
                    <option value="General">General</option>
                    <option value="Target">Target</option>
                    <option value="Trigger">Trigger</option>
                    <option value="Custom">Custom Firm Article</option>
                    <option value="Banner">Promotional Banner</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="art-edit-link">Website Destination URL (optional)</label>
                <input
                  id="art-edit-link"
                  className="input"
                  value={editing.linkUrl}
                  onChange={(e) => setEditing({ ...editing, linkUrl: e.target.value })}
                  placeholder="https://yourfirm.com/services"
                />
              </div>
              <div className="field">
                <label htmlFor="art-edit-body">Full Article / Banner Copy *</label>
                <textarea
                  id="art-edit-body"
                  className="textarea"
                  style={{ minHeight: 200 }}
                  required
                  value={editing.body}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="art-edit-tags">Tags (comma-separated)</label>
                <input
                  id="art-edit-tags"
                  className="input"
                  value={editing.tagsText}
                  onChange={(e) => setEditing({ ...editing, tagsText: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button id="btn-save-custom-article" type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save to Firm Library'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
