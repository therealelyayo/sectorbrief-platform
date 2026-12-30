import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.jsx';

export default function AuthBanner() {
  const { authError, setAuthError, needsBrowserSignIn, standaloneSignInUrl } = usePlatform();

  if (!authError && !needsBrowserSignIn) return null;

  return (
    <div className="container" style={{ marginTop: 14 }}>
      <div className="banner banner-warning" role="alert">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <span>{authError || 'Sign in with Google in a standalone browser window to save changes.'}</span>
          {needsBrowserSignIn ? (
            <a
              id="link-open-browser-signin"
              href={standaloneSignInUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-sm"
            >
              <ExternalLink size={13} />
              Open in Browser to Sign In
            </a>
          ) : null}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          aria-label="Dismiss notice"
          onClick={() => setAuthError(null)}
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
