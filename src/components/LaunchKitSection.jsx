import React, { useState } from 'react';
import { Check, Copy, Download, FileText } from 'lucide-react';
import { LAUNCH_KIT_ASSETS } from '../data/launchKitAssets.js';
import { usePlatform } from '../context/PlatformContext.jsx';

export default function LaunchKitSection() {
  const { showToast } = usePlatform();
  const [selectedId, setSelectedId] = useState(LAUNCH_KIT_ASSETS[0]?.id || '');
  const [copiedId, setCopiedId] = useState('');

  const activeAsset =
    LAUNCH_KIT_ASSETS.find((a) => a.id === selectedId) || LAUNCH_KIT_ASSETS[0];

  function handleCopy(asset) {
    navigator.clipboard?.writeText(asset.content);
    setCopiedId(asset.id);
    showToast(`Copied "${asset.title}" to clipboard.`);
    window.setTimeout(() => setCopiedId(''), 2000);
  }

  function handleDownload(asset) {
    const blob = new Blob([asset.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = asset.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${asset.filename}.`);
  }

  return (
    <section className="paper paper-padded" style={{ marginTop: 28 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 14,
          marginBottom: 18,
        }}
      >
        <div>
          <div className="eyebrow">Ready-to-Deploy Go-To-Market &amp; Outbound Assets</div>
          <h2 className="font-serif" style={{ fontSize: 32, marginTop: 4 }}>
            Complete Business Launch Kit ({LAUNCH_KIT_ASSETS.length} Playbooks)
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--ink-secondary)', maxWidth: 680 }}>
            Preview, copy, or download the complete executive business plan, CPA &amp; multi-industry cold email/LinkedIn outbound sequences, printable executive proposal, Concierge operations SOP, and production integration guide.
          </p>
        </div>
        {activeAsset ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              id="btn-copy-launch-asset"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleCopy(activeAsset)}
            >
              {copiedId === activeAsset.id ? <Check size={14} /> : <Copy size={14} />}
              {copiedId === activeAsset.id ? 'Copied' : 'Copy Markdown'}
            </button>
            <button
              id="btn-download-launch-asset"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleDownload(activeAsset)}
            >
              <Download size={14} />
              Download {activeAsset.filename}
            </button>
          </div>
        ) : null}
      </div>

      {/* Playbook Selector Tabs */}
      <div className="edition-tabs" style={{ marginBottom: 18 }}>
        {LAUNCH_KIT_ASSETS.map((asset, idx) => {
          const active = asset.id === activeAsset?.id;
          return (
            <button
              key={asset.id}
              id={`launch-kit-tab-${asset.id}`}
              type="button"
              className={`edition-tab ${active ? 'active' : ''}`}
              onClick={() => setSelectedId(asset.id)}
            >
              <FileText size={13} />
              <span>
                0{idx + 1}. {asset.category}
              </span>
            </button>
          );
        })}
      </div>

      {activeAsset ? (
        <div className="paper-subtle" style={{ padding: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <div>
              <h3 className="font-serif" style={{ fontSize: 26 }}>{activeAsset.title}</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                {activeAsset.summary}
              </p>
            </div>
            <span className="tag tag-emerald" style={{ alignSelf: 'flex-start' }}>
              {activeAsset.readTime} · {activeAsset.filename}
            </span>
          </div>
          <pre
            className="font-mono"
            style={{
              margin: 0,
              maxHeight: 460,
              overflowY: 'auto',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontSize: 12.5,
              lineHeight: 1.65,
              padding: 18,
              background: '#ffffff',
              borderRadius: 6,
              border: '1px solid var(--border-hairline)',
              color: 'var(--ink-primary)',
            }}
          >
            {activeAsset.content}
          </pre>
        </div>
      ) : null}
    </section>
  );
}
