// src/components/InstallAppButton.jsx
import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { SITE } from '../config/site';

// Install App button (footer chip + floating corner button).
// Priority: 1) Android APK download link from SITE.apkDownloadUrl
// (Google Drive), 2) native PWA install prompt, 3) manual instructions.
// It never dead-links: while the Drive link is still a placeholder the
// PWA prompt/instructions are used instead. Hidden when already running
// as an installed PWA or inside the V0RIX9 Android WebView app.
export default function InstallAppButton({
  variant = 'chip',
  currentPath = '/',
  hidden = false,
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('v0rix9-install-dismissed') === '1';
    } catch {
      return false;
    }
  });

  const isIos =
    typeof navigator !== 'undefined' &&
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !window.MSStream;
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true);
  const isInAppWebView =
    typeof navigator !== 'undefined' && /V0RIX9App\//.test(navigator.userAgent);

  const apkUrl = String(SITE.apkDownloadUrl || '').trim();
  const hasApkUrl = /^https:\/\//i.test(apkUrl) && !/PASTE_|PLACEHOLDER/i.test(apkUrl);

  useEffect(() => {
    if (isStandalone || isInAppWebView) {
      setInstalled(true);
      return undefined;
    }
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowHelp(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [isStandalone, isInAppWebView]);

  if (hidden || installed || isStandalone || isInAppWebView) return null;
  if (currentPath.startsWith('/control-panel')) return null;
  if (variant === 'floating' && dismissed) return null;
  if (variant === 'chip' && !hasApkUrl && !deferredPrompt && !isIos) return null;

  async function handleInstall() {
    if (hasApkUrl) {
      window.open(apkUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') setInstalled(true);
      } catch {
        // user dismissed the native prompt
      }
      setDeferredPrompt(null);
      return;
    }
    setShowHelp((v) => !v);
  }

  function dismiss(e) {
    e.stopPropagation();
    setDismissed(true);
    try {
      sessionStorage.setItem('v0rix9-install-dismissed', '1');
    } catch {
      // ignore
    }
  }

  const help = showHelp && (
    <span className="v9-install-help" role="note">
      {isIos ? (
        <>
          <Share size={13} /> Safari me Share dabao, phir{' '}
          <strong>Add to Home Screen</strong> chuno — V0RIX9 app ki tarah install ho jayega.
        </>
      ) : (
        <>
          Browser menu (⋮) kholo aur <strong>Install app</strong> ya{' '}
          <strong>Add to Home screen</strong> chuno — V0RIX9 app ki tarah install ho jayega.
        </>
      )}
      <button type="button" aria-label="Close install help" onClick={() => setShowHelp(false)}>
        <X size={13} />
      </button>
    </span>
  );

  if (variant === 'floating') {
    const isProduct = currentPath.startsWith('/product/');
    return (
      <span className={`v9-install-float-wrap ${isProduct ? 'is-product' : ''}`}>
        {help}
        <button
          type="button"
          className="v9-install-float"
          onClick={handleInstall}
          aria-label="Install V0RIX9 app"
        >
          <Smartphone size={17} />
          <span>Install App</span>
        </button>
        <button
          type="button"
          className="v9-install-float-close"
          onClick={dismiss}
          aria-label="Hide install button"
        >
          <X size={12} />
        </button>
      </span>
    );
  }

  return (
    <span className="v9-install-wrap">
      <button type="button" className="social-chip v9-install-btn" onClick={handleInstall}>
        <Download size={14} /> Install App
      </button>
      {help}
    </span>
  );
}
