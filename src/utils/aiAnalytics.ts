/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const AI_REFERRER_SOURCES: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /(^|\.)chatgpt\.com$/i, name: 'ChatGPT' },
  { pattern: /(^|\.)chat\.openai\.com$/i, name: 'ChatGPT' },
  { pattern: /(^|\.)perplexity\.ai$/i, name: 'Perplexity' },
  { pattern: /(^|\.)claude\.ai$/i, name: 'Claude' },
  { pattern: /(^|\.)gemini\.google\.com$/i, name: 'Gemini' },
  { pattern: /(^|\.)bard\.google\.com$/i, name: 'Gemini' },
  { pattern: /(^|\.)copilot\.microsoft\.com$/i, name: 'Copilot' },
  { pattern: /(^|\.)you\.com$/i, name: 'You.com' },
  { pattern: /(^|\.)grok\.com$/i, name: 'Grok' },
  { pattern: /(^|\.)x\.ai$/i, name: 'Grok' },
  { pattern: /(^|\.)phind\.com$/i, name: 'Phind' },
  { pattern: /(^|\.)kagi\.com$/i, name: 'Kagi' },
];

const SESSION_KEY = 'tobita_ai_referral_v1';
let ga4Initialized = false;

export interface AiReferralAttribution {
  source: string;
  referrerHost: string;
  utmSource: string | null;
  landingPath: string;
  detectedAt: string;
}

export interface LineCtaClickPayload {
  ctaLocation: string;
  pagePath?: string;
  linkText?: string;
}

function getStoredAiAttribution(): AiReferralAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AiReferralAttribution;
  } catch {
    return null;
  }
}

/**
 * VITE_GA4_MEASUREMENT_ID が設定されている環境でのみ GA4 (gtag.js) を自動初期化する。
 * 未設定の場合は外部通信を行わず安全にスキップする。
 */
export function initGa4IfConfigured(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || ga4Initialized) return;
  try {
    const measurementId = (import.meta as any)?.env?.VITE_GA4_MEASUREMENT_ID as string | undefined;
    if (!measurementId || !/^G-[A-Z0-9]+$/i.test(measurementId.trim())) return;

    const cleanId = measurementId.trim();
    const w = window as any;
    w.dataLayer = w.dataLayer || [];
    if (typeof w.gtag !== 'function') {
      w.gtag = function gtag() {
        w.dataLayer.push(arguments);
      };
    }

    if (!document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${cleanId}"]`)) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanId)}`;
      document.head.appendChild(script);
    }

    w.gtag('js', new Date());
    w.gtag('config', cleanId, {
      send_page_view: false,
      anonymize_ip: true,
    });
    ga4Initialized = true;
  } catch {
    // Non-blocking analytics
  }
}

export function detectAiSearchReferral(): AiReferralAttribution | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  try {
    const searchParams = new URLSearchParams(window.location.search);
    const utmSource = searchParams.get('utm_source');
    const referrerStr = document.referrer || '';

    let referrerHost = '';
    if (referrerStr) {
      try {
        referrerHost = new URL(referrerStr).hostname;
      } catch {
        referrerHost = '';
      }
    }

    let matchedSource = '';

    if (referrerHost) {
      const hit = AI_REFERRER_SOURCES.find((item) => item.pattern.test(referrerHost));
      if (hit) matchedSource = hit.name;
    }

    if (!matchedSource && utmSource) {
      const normalizedUtm = utmSource.toLowerCase();
      const utmHit = AI_REFERRER_SOURCES.find(
        (item) => item.pattern.test(normalizedUtm) || normalizedUtm.includes(item.name.toLowerCase())
      );
      if (utmHit) matchedSource = utmHit.name;
    }

    if (!matchedSource) return null;

    return {
      source: matchedSource,
      referrerHost: referrerHost || utmSource || matchedSource,
      utmSource,
      landingPath: window.location.pathname,
      detectedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function trackAiSearchReferral(): void {
  if (typeof window === 'undefined') return;

  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) return;

    const attribution = detectAiSearchReferral();
    if (!attribution) return;

    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(attribution));

    const w = window as any;
    if (Array.isArray(w.dataLayer)) {
      w.dataLayer.push({
        event: 'ai_search_referral',
        ai_source: attribution.source,
        ai_referrer_host: attribution.referrerHost,
        ai_landing_path: attribution.landingPath,
      });
    }

    if (typeof w.gtag === 'function') {
      w.gtag('event', 'ai_search_referral', {
        event_category: 'AI Search',
        event_label: attribution.source,
        ai_source: attribution.source,
        landing_path: attribution.landingPath,
      });
    }
  } catch {
    // Non-blocking analytics
  }
}

export function trackAiSearchPageView(pagePath: string): void {
  if (typeof window === 'undefined') return;
  try {
    const w = window as any;
    const attribution = getStoredAiAttribution();

    if (typeof w.gtag === 'function') {
      w.gtag('event', 'page_view', {
        page_path: pagePath,
        page_title: typeof document !== 'undefined' ? document.title : '',
        ...(attribution ? { ai_source: attribution.source } : {}),
      });
    }

    if (attribution && Array.isArray(w.dataLayer)) {
      w.dataLayer.push({
        event: 'ai_search_pageview',
        ai_source: attribution.source,
        page_path: pagePath,
      });
    }
  } catch {
    // Non-blocking
  }
}

/**
 * LINE相談・応募CTAクリックを GA4 / dataLayer へ送信し、
 * どのページ・どの設置場所・AI検索流入から応募につながっているかを計測する
 */
export function trackLineCtaClick(payload: LineCtaClickPayload): void {
  if (typeof window === 'undefined') return;
  try {
    const pagePath = payload.pagePath || window.location.pathname || '/';
    const blogMatch = pagePath.match(/^\/blog\/([^/]+)/);
    const articleSlug = blogMatch ? blogMatch[1] : '';
    const pageType =
      pagePath === '/'
        ? 'home'
        : pagePath.startsWith('/blog/')
          ? 'blog_article'
          : pagePath === '/blog'
            ? 'blog_index'
            : pagePath.startsWith('/faq')
              ? 'faq'
              : pagePath.startsWith('/compare')
                ? 'compare'
                : 'guide_page';

    const attribution = getStoredAiAttribution();
    const eventParams = {
      cta_location: payload.ctaLocation || 'unknown',
      page_path: pagePath,
      page_type: pageType,
      article_slug: articleSlug || '(none)',
      link_text: (payload.linkText || '').slice(0, 60),
      ai_source: attribution?.source || 'direct_or_organic',
      has_reassurance_copy: true,
    };

    const w = window as any;
    if (Array.isArray(w.dataLayer)) {
      w.dataLayer.push({
        event: 'line_cta_click',
        ...eventParams,
      });
    }

    if (typeof w.gtag === 'function') {
      w.gtag('event', 'line_cta_click', {
        event_category: 'Conversion',
        event_label: `${eventParams.cta_location} | ${pagePath}`,
        ...eventParams,
      });
    }
  } catch {
    // Non-blocking analytics
  }
}

/**
 * 全ページの公式LINEリンク（lin.ee/phFZoea）クリックを自動捕捉する
 * グローバルリスナーを登録し、クリーンアップ関数を返す
 */
export function installGlobalLineClickTracking(): () => void {
  if (typeof document === 'undefined') return () => {};

  const handleDocumentClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href*="lin.ee/"]') as HTMLAnchorElement | null;
    if (!anchor) return;

    const explicitLocation = anchor.getAttribute('data-cta-location') || anchor.id;
    const parentSection = anchor.closest('section[id], header[id], footer[id], nav[id]') as HTMLElement | null;
    const ctaLocation = explicitLocation || (parentSection?.id ? `section_${parentSection.id}` : 'inline_line_link');

    trackLineCtaClick({
      ctaLocation,
      pagePath: window.location.pathname,
      linkText: (anchor.textContent || '').trim(),
    });
  };

  document.addEventListener('click', handleDocumentClick, { passive: true, capture: true });
  return () => {
    document.removeEventListener('click', handleDocumentClick, { capture: true });
  };
}
