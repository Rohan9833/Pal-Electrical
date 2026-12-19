import React, { useState, useEffect } from 'react';

// ---- Auto-translate (Google Translate widget, minimally styled) ----
let translateLoaded = false;
function loadGoogleTranslate() {
  if (translateLoaded || document.getElementById('google-translate-script')) return;
  translateLoaded = true;
  window.googleTranslateElementInit = () => {
    try {
      new window.google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'en,hi,mr', autoDisplay: false }, 'google_translate_element');
    } catch { /* widget optional */ }
  };
  const s = document.createElement('script');
  s.id = 'google-translate-script';
  s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  document.body.appendChild(s);
}
export function setLanguage(lang) {
  localStorage.setItem('pal-lang', lang);
  localStorage.setItem('pal-lang-selected', '1');
  const value = lang === 'en' ? '/en/en' : `/en/${lang}`;
  document.cookie = `googtrans=${value}; path=/`;
  document.cookie = `googtrans=${value}; path=/; domain=${window.location.hostname}`;
  window.location.reload();
}

export function LanguageLine() {
  const [visible, setVisible] = useState(() => !localStorage.getItem('pal-lang-selected'));
  useEffect(() => {
    loadGoogleTranslate();
    const show = () => setVisible(true);
    window.addEventListener('pal-show-language', show);
    return () => window.removeEventListener('pal-show-language', show);
  }, []);
  if (!visible) return <div id="google_translate_element" className="gt-hidden" aria-hidden="true" />;
  return (
    <div className="language-line notranslate" translate="no">
      <div id="google_translate_element" className="gt-hidden" aria-hidden="true" />
      <span>Language:</span>
      <button onClick={() => setLanguage('en')}>English</button>
      <button onClick={() => setLanguage('hi')}>हिन्दी</button>
      <button onClick={() => setLanguage('mr')}>मराठी</button>
      <button className="lang-close" aria-label="Close language selector" onClick={() => { localStorage.setItem('pal-lang-selected', '1'); setVisible(false); }}>×</button>
    </div>
  );
}
