/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Header from './components/Header';
import Hero from './components/Hero';
import YearEndCampaignSection from './components/YearEndCampaignSection';
import AboutSection from './components/AboutSection';
import Reasons from './components/Reasons';
import JobFlowSection from './components/JobFlowSection';
import SalarySystemSection from './components/SalarySystemSection';
import BenefitsSection from './components/BenefitsSection';
import WorkstyleGuideSection from './components/WorkstyleGuideSection';
import EnvironmentGallerySection from './components/EnvironmentGallerySection';
import Testimonials from './components/Testimonials';
import SupportSection from './components/SupportSection';
import Flow from './components/Flow';
import RequirementsSection from './components/RequirementsSection';
import HomeFaqSection from './components/HomeFaqSection';
import LineCtaSection from './components/LineCtaSection';
import RecruitGuideSection from './components/RecruitGuideSection';
import Footer from './components/Footer';
import MobileStickyCta from './components/MobileStickyCta';
import {
  LazyAboutPage,
  LazyAdminPanel,
  LazyBlogSection,
  LazyComparisonPage,
  LazyFAQPage,
  LazyGlossaryPage,
  LazySiteComparisonPage,
  LazyTopicClusterPage,
} from './routeLoaders';
import { SITE_COMPARE_SEO } from './compareData';
import type { BlogArticle } from './blogData';
import { TOPIC_ROUTE_PATHS } from './featuredArticles';
import { getStoredSiteContent, normalizeSiteContent, SiteContent } from './siteContent';
import { captureInitialHomeJsonLd, restoreHomeJsonLd } from './utils/jsonLd';
import {
  initGa4IfConfigured,
  installGlobalLineClickTracking,
  trackAiSearchReferral,
  trackAiSearchPageView,
} from './utils/aiAnalytics';

if (typeof window !== 'undefined') {
  captureInitialHomeJsonLd();
}

const PageRouteFallback = (
  <div className="min-h-[70vh] bg-[#fffafb]" aria-hidden="true" />
);

export default function App() {
  const [path, setPath] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname + window.location.hash;
    }
    return '/';
  });

  useEffect(() => {
    initGa4IfConfigured();
    trackAiSearchReferral();
    const uninstallLineTracking = installGlobalLineClickTracking();
    const handlePopState = () => {
      setPath(window.location.pathname + window.location.hash);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      uninstallLineTracking();
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const [pendingScrollTarget, setPendingScrollTarget] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      return window.location.hash.substring(1) || null;
    }
    return null;
  });

  const activeScrollCleanupRef = useRef<(() => void) | null>(null);

  const scrollToElementById = (sectionId: string, behavior: ScrollBehavior = 'smooth') => {
    const cleanId = sectionId.startsWith('#') ? sectionId.substring(1) : sectionId;
    const target = document.getElementById(cleanId);
    if (!target) return false;

    if (activeScrollCleanupRef.current) {
      activeScrollCleanupRef.current();
      activeScrollCleanupRef.current = null;
    }

    const getHeaderOffset = () => {
      const headerEl = document.getElementById('app-header');
      return (headerEl ? Math.ceil(headerEl.getBoundingClientRect().height) : 68) + 12;
    };

    const computeTop = () => {
      const el = document.getElementById(cleanId);
      if (!el) return null;
      return Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - getHeaderOffset()));
    };

    const initialTop = computeTop();
    if (initialTop === null) return false;

    window.scrollTo({
      top: initialTop,
      behavior,
    });

    // Re-check once after layout/lazy-images settle unless user scrolls or clicks another link
    let cancelled = false;
    let timerId = 0;
    const cleanup = () => {
      cancelled = true;
      window.clearTimeout(timerId);
      window.removeEventListener('wheel', cleanup);
      window.removeEventListener('touchstart', cleanup);
      window.removeEventListener('keydown', cleanup);
      if (activeScrollCleanupRef.current === cleanup) {
        activeScrollCleanupRef.current = null;
      }
    };
    activeScrollCleanupRef.current = cleanup;
    window.addEventListener('wheel', cleanup, { passive: true, once: true });
    window.addEventListener('touchstart', cleanup, { passive: true, once: true });
    window.addEventListener('keydown', cleanup, { passive: true, once: true });

    timerId = window.setTimeout(() => {
      const wasCancelled = cancelled;
      cleanup();
      if (wasCancelled) return;
      const settledTop = computeTop();
      if (settledTop !== null && Math.abs(settledTop - window.scrollY) > 24) {
        window.scrollTo({ top: settledTop, behavior: 'smooth' });
      }
    }, 520);

    return true;
  };

  const navigate = (newPath: string, skipScrollTop = false) => {
    if (activeScrollCleanupRef.current) {
      activeScrollCleanupRef.current();
      activeScrollCleanupRef.current = null;
    }
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', newPath);
      setPath(newPath);
      if (newPath.includes('#')) {
        const hash = newPath.split('#')[1];
        setPendingScrollTarget(hash);
      } else if (!skipScrollTop) {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
    }
  };

  let currentTab: 'recruit' | 'blog' | 'admin' | 'about' | 'compare' | 'site-compare' | 'faq' | 'cluster' | 'glossary' = 'recruit';
  let clusterTopic = 'job';
  let selectedSlug: string | null = null;
  let selectedCategorySlug: string | null = null;
  let selectedFaqCategory: string | null = null;

  const rawPath = path.split('#')[0].split('?')[0];
  const cleanPath = (rawPath.length > 1 && rawPath.endsWith('/')) ? rawPath.slice(0, -1) : rawPath;

  const clusterPathMap: Record<string, string> = {
    '/job': 'job',
    '/salary': 'salary',
    '/beginner': 'beginner',
    '/experienced': 'experienced',
    '/requirements': 'requirements',
    '/benefits': 'salary',
    '/treatment': 'salary',
    '/flow': 'flow',
    '/interview': 'flow',
    '/workstyle': 'workstyle',
    '/shops': 'shops',
    '/dekasegi': 'dorm',
    '/dorm': 'dorm',
    '/safety': 'safety',
  };

  if (cleanPath in clusterPathMap) {
    currentTab = 'cluster';
    clusterTopic = clusterPathMap[cleanPath];
  } else if (cleanPath.startsWith('/cluster/')) {
    currentTab = 'cluster';
    const sub = cleanPath.replace('/cluster/', '');
    clusterTopic = clusterPathMap[`/${sub}`] || sub || 'job';
  } else if (cleanPath === '/admin') {
    currentTab = 'admin';
  } else if (cleanPath === '/glossary' || cleanPath === '/terms') {
    currentTab = 'glossary';
  } else if (cleanPath === '/about' || cleanPath === '/company') {
    currentTab = 'about';
  } else if (cleanPath === '/site-compare' || cleanPath === '/site-comparison') {
    currentTab = 'site-compare';
  } else if (
    cleanPath === '/compare' || 
    cleanPath === '/comparison' || 
    cleanPath.startsWith('/compare/') ||
    cleanPath.startsWith('/categories/') ||
    cleanPath.startsWith('/target-categories/') ||
    cleanPath.startsWith('/target-jobs/') ||
    cleanPath === '/target-jobs' ||
    cleanPath === '/target-categories' ||
    cleanPath === '/categories'
  ) {
    currentTab = 'compare';
    const match = cleanPath.match(/^\/(?:compare|categories|target-categories|target-jobs)\/([^/]+)/);
    if (match) {
      selectedCategorySlug = match[1];
    }
  } else if (cleanPath === '/faq' || cleanPath.startsWith('/faq/')) {
    currentTab = 'faq';
    const match = cleanPath.match(/^\/faq\/([^/?]+)/);
    if (match) {
      selectedFaqCategory = match[1];
    }
  } else if (cleanPath.startsWith('/blog')) {
    currentTab = 'blog';
    const match = cleanPath.match(/^\/blog\/([^/]+)/);
    if (match) {
      selectedSlug = match[1];
    }
  }

  // Parse query params for category selection in compare and faq
  try {
    const queryIdx = path.indexOf('?');
    const searchStr = queryIdx !== -1 ? path.substring(queryIdx) : (typeof window !== 'undefined' ? window.location.search : '');
    if (searchStr) {
      const sp = new URLSearchParams(searchStr);
      const cat = sp.get('category');
      if (cat) {
        if (currentTab === 'faq') {
          selectedFaqCategory = cat;
        } else {
          selectedCategorySlug = cat;
        }
      }
    }
  } catch {}

  const setCurrentTab = (tab: 'recruit' | 'blog' | 'admin' | 'about' | 'compare' | 'site-compare' | 'faq' | 'cluster' | 'glossary') => {
    if (tab === 'recruit') {
      navigate('/');
    } else if (tab === 'site-compare') {
      navigate('/site-compare');
    } else if (tab === 'compare') {
      navigate('/compare');
    } else if (tab === 'faq') {
      navigate('/faq');
    } else if (tab === 'blog') {
      navigate('/blog');
    } else if (tab === 'about') {
      navigate('/about');
    } else if (tab === 'glossary') {
      navigate('/glossary');
    } else if (tab === 'admin') {
      navigate('/admin');
    }
  };

  // Soft 404 Resolution: Redirect legacy/deprecated slugs to their correct current equivalents
  useEffect(() => {
    const slugRedirectMap: Record<string, string> = {
      'tobitashinchi-dormitory-lifestyle-support': '/blog/tobitashinchi-housing-support',
      'tobitashinchi-tax-declaration-guide': '/blog/tobitashinchi-tax-guide',
      'tobitashinchi-privacy-alibi-support': '/blog/tobitashinchi-identity-alibi-safety-measures',
      'tobitashinchi-physical-mental-care-guide': '/blog/tobitashinchi-stamina-mental-care-100k',
      'tobitashinchi-fake-job-scout-warning': '/blog/tobitashinchi-scout-fraud-avoidance-safe-recruitment',
      'tobitashinchi-daily-work-routine-guide': '/blog/tobitashinchi-daily-schedule-work-flow-detail',
      'tobitashinchi-id-requirements': '/blog/tobitashinchi-resident-record-requirement-checklist',
      'tobitashinchi-merits-and-demerits': '/blog/tobitashinchi-merit-demerit-honest',
      'tobitashinchi-shift-workstyle-guide': '/blog/flexible-shift-work-style-guide',
      'tobitashinchi-safety-rules-faq': '/blog/tobita-safe-recruitment',
      'tobitashinchi-main-vs-seishun-street': '/blog/tobita-street-compare',
      'tobitashinchi-salary-system-breakdown': '/blog/tobitashinchi-official-salary-formula-breakdown',
      'tobitashinchi-recruiter-qa': '/blog/recruiter-direct-interview',
      'tobitashinchi-interview-records': '/blog/cast-direct-interview',
    };
    if (selectedSlug && slugRedirectMap[selectedSlug]) {
      navigate(slugRedirectMap[selectedSlug], true);
    }
    if (cleanPath === '/dorm') {
      navigate('/dekasegi', true);
    }
  }, [selectedSlug, cleanPath]);

  // Remove SSR shell critical CSS only after React has mounted and replaced [data-ssr-content]
  useEffect(() => {
    document.getElementById('ssr-shell-styles')?.remove();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    trackAiSearchPageView(cleanPath || '/');

    let pageTitle = '飛田新地求人・バイト｜飛田ガールズ【公式・料亭直営の女性採用窓口】';
    let pageDesc = '大阪・飛田新地（メイン通り・青春通り・裏通り）の料亭直営公式求人・アルバイト窓口「飛田ガールズ」。15分5,000円〜・売上50%バック即日全額現金日払い、週1日・短時間・昼シフトの自由出勤、未経験歓迎、Web顔出しなしの身バレ対策を分かりやすくご案内。満20歳以上・LINE無料相談受付中。';
    let ogTitleText: string | null = '飛田新地求人・バイト｜飛田ガールズ公式採用サイト【料亭直営】';
    let ogDescText: string | null = '大阪・飛田新地（メイン通り・青春通り・裏通り）の料亭直営公式求人・アルバイト窓口「飛田ガールズ」。15分5,000円〜・売上50%バック即日全額日払い・週1日自由シフト・未経験歓迎・Web顔出しなしのサポート体制をご案内しています。';
    let canonicalUrl = 'https://tobitashinchi-recruit.com/';
    const defaultOgImg = 'https://tobitashinchi-recruit.com/images/home_hero_ryotei_1795337037663.jpg';

    if (currentTab === 'cluster') {
      canonicalUrl = `https://tobitashinchi-recruit.com${TOPIC_ROUTE_PATHS[clusterTopic] || `/${clusterTopic}`}`;
      let canonicalLink = document.querySelector('link[rel="canonical"]');
      if (canonicalLink) {
        canonicalLink.setAttribute('href', canonicalUrl);
      }
      import('./topicClusterData').then(({ TOPIC_CLUSTERS }) => {
        const topic = TOPIC_CLUSTERS[clusterTopic];
        if (topic) {
          const topicImgUrl = topic.heroImage
            ? `https://tobitashinchi-recruit.com${topic.heroImage.startsWith('/') ? '' : '/'}${topic.heroImage}`
            : defaultOgImg;
          document.title = topic.seoTitle;
          const md = document.querySelector('meta[name="description"]');
          if (md) md.setAttribute('content', topic.metaDescription);
          const ou = document.querySelector('meta[property="og:url"]');
          if (ou) ou.setAttribute('content', canonicalUrl);
          const ot = document.querySelector('meta[property="og:title"]');
          if (ot) ot.setAttribute('content', topic.seoTitle);
          const od = document.querySelector('meta[property="og:description"]');
          if (od) od.setAttribute('content', topic.metaDescription);
          const oi = document.querySelector('meta[property="og:image"]');
          if (oi) oi.setAttribute('content', topicImgUrl);
          const ois = document.querySelector('meta[property="og:image:secure_url"]');
          if (ois) ois.setAttribute('content', topicImgUrl);
          const tt = document.querySelector('meta[name="twitter:title"]');
          if (tt) tt.setAttribute('content', topic.seoTitle);
          const td = document.querySelector('meta[name="twitter:description"]');
          if (td) td.setAttribute('content', topic.metaDescription);
          const ti = document.querySelector('meta[name="twitter:image"]');
          if (ti) ti.setAttribute('content', topicImgUrl);
        }
      }).catch(() => {});
    } else if (currentTab === 'site-compare') {
      pageTitle = SITE_COMPARE_SEO.title;
      pageDesc = SITE_COMPARE_SEO.description;
      canonicalUrl = SITE_COMPARE_SEO.canonicalUrl;
    } else if (currentTab === 'compare') {
      canonicalUrl = selectedCategorySlug
        ? `https://tobitashinchi-recruit.com/compare/${selectedCategorySlug}`
        : 'https://tobitashinchi-recruit.com/compare';
    } else if (currentTab === 'glossary') {
      pageTitle = '飛田新地 用語集・用語辞典｜上がり框・仲居・通り別解説｜飛田ガールズ';
      pageDesc = '飛田新地求人の専門用語辞典。上がり框、仲居さん、清拭（シャワーなしルール）、メイン通り・青春通り・裏通りの違い、給料計算（50%バック）など、働く前に知っておきたい用語を料亭直営スタッフが分かりやすく解説。';
      canonicalUrl = 'https://tobitashinchi-recruit.com/glossary';
    } else if (currentTab === 'about') {
      pageTitle = '飛田ガールズとは？複数料亭直営の公式求人窓口・運営者情報【紹介料0円】';
      pageDesc = '飛田ガールズは大阪・飛田新地（メイン・青春・裏通り）で複数の料亭を運営するグループの直接採用窓口です。紹介業者・スカウトではなく紹介料0円。グループ名・個別店舗名を非公開にする理由や女性スタッフのサポート体制・編集方針をご案内します。';
      canonicalUrl = 'https://tobitashinchi-recruit.com/about';
    } else if (currentTab === 'blog') {
      if (!selectedSlug) {
        pageTitle = '飛田新地の働き方・給料・体験談コラム一覧（全282記事）｜飛田ガールズ';
        pageDesc = '飛田新地で働く前に知りたい仕事内容・1日の流れ、給料・売上50%バック計算、メイン・青春・裏通りの違い、未経験・30代・40代の体験談、身バレ対策や面接準備まで、複数料亭直営スタッフ監修の解説コラム全282記事を一覧で読めます。';
        canonicalUrl = 'https://tobitashinchi-recruit.com/blog';
      }
    } else if (currentTab === 'faq') {
      pageTitle = '飛田新地のよくある質問｜仕事・給料・応募条件Q&A｜飛田ガールズ';
      pageDesc = '飛田新地で働く前に知っておきたい仕事内容・給料・応募条件・身バレ対策などの疑問をQ&A形式で分かりやすくまとめました。未経験・経験者どちらも確認できます。';
      canonicalUrl = selectedFaqCategory ? `https://tobitashinchi-recruit.com/faq/${selectedFaqCategory}` : 'https://tobitashinchi-recruit.com/faq';
    } else if (currentTab === 'recruit') {
      pageTitle = '飛田新地求人・バイト【料亭直営・売上50%即日日払い】｜飛田ガールズ公式';
      pageDesc = '大阪・飛田新地（メイン・青春・裏通り）の複数料亭直営グループ公式求人窓口「飛田ガールズ」。紹介料0円・未経験歓迎・売上50%バック（15分5,000円〜）即日全額現金日払い、雑費天引きなし・Web顔出しなし。満20歳以上・LINE無料相談受付中。';
      ogTitleText = '飛田新地求人・バイト【料亭直営・売上50%即日日払い】｜飛田ガールズ公式';
      ogDescText = '大阪・飛田新地（メイン・青春・裏通り）の複数料亭直営グループ公式求人窓口「飛田ガールズ」。紹介料0円・未経験歓迎・売上50%バック（15分5,000円〜）即日全額現金日払い、雑費天引きなし・Web顔出しなしをご案内しています。';
      canonicalUrl = 'https://tobitashinchi-recruit.com/';
    } else if (currentTab === 'admin') {
      pageTitle = '管理パネル｜飛田ガールズ';
    }

    // Only update if not handled by dedicated page components (BlogSection detail / ComparisonPage / Cluster)
    if ((currentTab !== 'blog' || !selectedSlug) && currentTab !== 'compare' && currentTab !== 'cluster') {
      document.title = pageTitle;

      const metaRobots = document.querySelector('meta[name="robots"]');
      if (metaRobots) {
        metaRobots.setAttribute('content', 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1');
      }

      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', pageDesc);

      let canonicalLink = document.querySelector('link[rel="canonical"]');
      if (canonicalLink) {
        canonicalLink.setAttribute('href', canonicalUrl);
      } else {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        canonicalLink.setAttribute('href', canonicalUrl);
        document.head.appendChild(canonicalLink);
      }

      const finalOgTitle = ogTitleText || pageTitle;
      const finalOgDesc = ogDescText || pageDesc;

      const ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', finalOgTitle);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', finalOgDesc);
      const ogImage = document.querySelector('meta[property="og:image"]');
      if (ogImage) ogImage.setAttribute('content', defaultOgImg);
      const ogImageSec = document.querySelector('meta[property="og:image:secure_url"]');
      if (ogImageSec) ogImageSec.setAttribute('content', defaultOgImg);
      const ogType = document.querySelector('meta[property="og:type"]');
      if (ogType) ogType.setAttribute('content', 'website');

      const twCard = document.querySelector('meta[name="twitter:card"]');
      if (twCard) twCard.setAttribute('content', 'summary_large_image');
      const twTitle = document.querySelector('meta[name="twitter:title"]');
      if (twTitle) twTitle.setAttribute('content', finalOgTitle);
      const twDesc = document.querySelector('meta[name="twitter:description"]');
      if (twDesc) twDesc.setAttribute('content', finalOgDesc);
      const twImg = document.querySelector('meta[name="twitter:image"]');
      if (twImg) twImg.setAttribute('content', defaultOgImg);

      if (currentTab === 'recruit') {
        restoreHomeJsonLd();
      }
    }
  }, [currentTab, selectedSlug, clusterTopic, selectedCategorySlug, selectedFaqCategory]);

  const handleScrollToSection = (sectionId: string) => {
    const cleanId = sectionId.startsWith('#') ? sectionId.substring(1) : sectionId;
    if (cleanId === 'top') {
      if (currentTab !== 'recruit') {
        navigate('/');
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (cleanId === 'compare') {
      navigate('/compare');
      return;
    }
    if (currentTab !== 'recruit') {
      setPendingScrollTarget(cleanId);
      navigate('/', true); // Navigate to home without overriding scroll
    } else {
      scrollToElementById(cleanId);
    }
  };

  // Perform pending scroll whenever target updates across route transitions and lazy mounts
  useEffect(() => {
    if (!pendingScrollTarget) return;
    const targetId = pendingScrollTarget;
    let attempts = 0;
    const maxAttempts = 50; // Up to 2.5s to account for AnimatePresence exit + React.lazy mount
    const interval = window.setInterval(() => {
      attempts++;
      // When navigating back to home sections, wait until the home hero (#top) is mounted
      if (currentTab === 'recruit' && !document.getElementById('top')) {
        if (attempts >= maxAttempts) {
          window.clearInterval(interval);
          setPendingScrollTarget(null);
        }
        return;
      }
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        window.clearInterval(interval);
        requestAnimationFrame(() => {
          scrollToElementById(targetId, 'smooth');
        });
        setPendingScrollTarget(null);
      } else if (attempts >= maxAttempts) {
        window.clearInterval(interval);
        setPendingScrollTarget(null);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [currentTab, clusterTopic, pendingScrollTarget]);

  const [blogArticles, setBlogArticles] = useState<BlogArticle[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContent>(getStoredSiteContent());
  const [isAdminMode, setIsAdminMode] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('creator') === 'tobita' || params.get('admin') === 'true') {
        localStorage.setItem('show_admin_portal', 'true');
        setIsAdminMode(true);
      } else if (localStorage.getItem('show_admin_portal') === 'true') {
        setIsAdminMode(true);
      }
    } catch (e) {
      console.warn('localStorage or window.location not accessible', e);
    }
  }, []);

  const fetchArticles = async () => {
    const blogMod = await import('./blogData');
    // Immediately hydrate from bundled/stored articles so Googlebot and users never wait on Firestore network I/O
    const localArticles = blogMod.getStoredArticles();
    if (localArticles.length > 0) {
      setBlogArticles(localArticles);
    }

    try {
      const fbMod = await import('./firebase');
      const firestoreData = await fbMod.getBlogArticlesFromFirestore();
      if (firestoreData && firestoreData.length > 0) {
        const { merged } = blogMod.mergeWithDefaultArticles(firestoreData);
        setBlogArticles(merged);
        return;
      }

      const res = await fetch('/api/cms/articles');
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        const { merged } = blogMod.mergeWithDefaultArticles(data);
        setBlogArticles(merged);
      }
    } catch (e) {
      if (localArticles.length === 0) {
        setBlogArticles(blogMod.getStoredArticles());
      }
    }
  };

  const fetchSiteContent = async () => {
    try {
      const fbMod = await import('./firebase');
      const firestoreData = await fbMod.getSiteContentFromFirestore();
      if (firestoreData) {
        const { content } = normalizeSiteContent(firestoreData);
        setSiteContent(content);
        return;
      }

      const res = await fetch('/api/cms/site');
      if (res.ok) {
        const data = await res.json();
        const { content } = normalizeSiteContent(data);
        setSiteContent(content);
      } else {
        setSiteContent(getStoredSiteContent());
      }
    } catch (e) {
      setSiteContent(getStoredSiteContent());
    }
  };

  useEffect(() => {
    if ((currentTab === 'blog' || currentTab === 'admin') && blogArticles.length === 0) {
      fetchArticles();
    }
  }, [currentTab]);

  useEffect(() => {
    fetchSiteContent();
  }, []);

  const handleRefreshBlog = () => {
    fetchArticles();
  };

  const handleRefreshSiteContent = () => {
    fetchSiteContent();
  };

  const handleScrollToForm = () => {
    handleScrollToSection('consultation');
  };

  const handleInjectedScroll = (_message?: string) => {
    handleScrollToSection('consultation');
  };

  const handleScrollToSimulator = () => {
    navigate('/salary#simulator');
  };

  return (
    <div className="min-h-screen bg-surface selection:bg-rose-100 selection:text-secondary flex flex-col font-sans antialiased text-[#1b1c1c]">
      {/* Navigation */}
      <Header 
        currentTab={currentTab}
        onChangeTab={setCurrentTab}
        onCtaclick={handleScrollToForm} 
        onScrollToSection={handleScrollToSection}
        onNavigateTopic={(tid) => {
          navigate(TOPIC_ROUTE_PATHS[tid] || `/${tid}`);
          window.scrollTo(0, 0);
        }}
        isAdminMode={isAdminMode}
      />

      {/* Main Layout Area */}
      <main className="flex-grow pt-16 overflow-x-clip pb-20 md:pb-0">
        <AnimatePresence mode="wait" initial={false}>
          {currentTab === 'recruit' ? (
            /* ==========================================
               RECRUITING LANDING PAGE (TAB)
               ========================================== */
            <motion.div
              key="recruit-page"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {/* 01. ファーストビュー */}
              <Hero
                content={siteContent.hero}
                onCtaclick={handleScrollToForm}
                onScrollToSalaryOrJob={() => handleScrollToSection('job')}
                onBlogClick={() => {
                  setCurrentTab('blog');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onArticleClick={(slug) => {
                  navigate(`/blog/${slug}`);
                }}
              />

              {/* 年末年始限定 入店祝い金10万円キャンペーン */}
              <YearEndCampaignSection />

              {/* 02. 女性に向けた3つのお約束 */}
              <AboutSection
                onNavigateAbout={() => {
                  navigate('/about');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 03. 飛田ガールズが選ばれる6つの理由 */}
              <Reasons
                content={siteContent.reasons}
                onNavigateTopic={(topicId) => {
                  navigate(TOPIC_ROUTE_PATHS[topicId] || `/${topicId}`);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 04. 仕事内容・1日の流れ */}
              <JobFlowSection
                onNavigateJob={() => {
                  navigate('/job');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 05. 給与・報酬システム */}
              <SalarySystemSection
                onNavigateSalary={() => {
                  navigate('/salary#simulator');
                }}
              />

              {/* 06. 待遇・福利厚生 */}
              <BenefitsSection />

              {/* 07. タイプ別・働き方ガイド */}
              <WorkstyleGuideSection
                onNavigateTopic={(topicId) => {
                  navigate(TOPIC_ROUTE_PATHS[topicId] || `/${topicId}`);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigatePath={(targetPath) => {
                  navigate(targetPath);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 08. 店舗・設備・施設紹介 */}
              <EnvironmentGallerySection
                onNavigatePath={(targetPath) => {
                  navigate(targetPath);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 09. 実際に働く女性の声・体験談 */}
              <Testimonials
                onNavigateFaq={() => {
                  navigate('/faq');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 10. 女性へのサポート体制 */}
              <SupportSection />

              {/* 11. 応募から体験入店・勤務開始まで */}
              <Flow content={siteContent.flow} />

              {/* 12. 募集要項（アクセス統合） */}
              <RequirementsSection
                onNavigatePath={(targetPath) => {
                  navigate(targetPath);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 13. よくある質問 */}
              <HomeFaqSection
                onNavigateFaq={() => {
                  navigate('/faq');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />

              {/* 14. 最後のLINE相談案内 */}
              <LineCtaSection content={siteContent.consultation} />

              {/* 15. 飛田新地求人｜テーマ別の詳細ガイド */}
              <RecruitGuideSection
                onNavigateTopic={(topicId) => {
                  navigate(TOPIC_ROUTE_PATHS[topicId] || `/${topicId}`);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigatePath={(targetPath) => {
                  navigate(targetPath);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </motion.div>
          ) : currentTab === 'blog' ? (
            /* ==========================================
               INTEGRATED JOB BLOG & COLUMNS (TAB)
               ========================================== */
            <motion.div
              key="blog-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={PageRouteFallback}>
                <LazyBlogSection 
                  articles={blogArticles}
                  selectedSlug={selectedSlug}
                  initialCategory={selectedCategorySlug}
                  onSelectSlug={(slug) => {
                    if (slug) {
                      navigate(`/blog/${slug}`);
                    } else {
                      navigate('/blog');
                    }
                  }}
                  onCtaclick={handleScrollToForm} 
                  onInjectedScroll={handleInjectedScroll}
                  onSimulatorClick={handleScrollToSimulator}
                  onNavigateAbout={() => setCurrentTab('about')}
                  onNavigateHome={() => setCurrentTab('recruit')}
                  onNavigatePath={(targetPath) => {
                    navigate(targetPath);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </Suspense>
            </motion.div>
          ) : currentTab === 'compare' ? (
            /* ==========================================
               SITE COMPARISON & TARGET-SPECIFIC JOBS (TAB)
               ========================================== */
            <motion.div
              key="compare-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={PageRouteFallback}>
                <LazyComparisonPage
                  onNavigateHome={() => setCurrentTab('recruit')}
                  onNavigateBlog={() => setCurrentTab('blog')}
                  onNavigateSiteCompare={() => setCurrentTab('site-compare')}
                  onNavigatePath={(targetPath) => navigate(targetPath)}
                  onCtaclick={handleScrollToForm}
                  onInjectedScroll={handleInjectedScroll}
                  initialCategorySlug={selectedCategorySlug}
                  onSelectCategorySlug={(slug) => {
                    if (slug && slug !== 'all') {
                      navigate(`/compare/${slug}`);
                    } else {
                      navigate('/compare');
                    }
                  }}
                />
              </Suspense>
            </motion.div>
          ) : currentTab === 'site-compare' ? (
            /* ==========================================
               SITE & INDUSTRY COMPARISON PAGE (DEDICATED)
               ========================================== */
            <motion.div
              key="site-compare-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={PageRouteFallback}>
                <LazySiteComparisonPage
                  onNavigateHome={() => setCurrentTab('recruit')}
                  onNavigateCompare={() => setCurrentTab('compare')}
                  onNavigatePath={(path) => navigate(path)}
                  onCtaclick={handleScrollToForm}
                />
              </Suspense>
            </motion.div>
          ) : currentTab === 'glossary' ? (
            /* ==========================================
               GLOSSARY / DICTIONARY PAGE (INDEPENDENT)
               ========================================== */
            <motion.div
              key="glossary-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={PageRouteFallback}>
                <LazyGlossaryPage
                  onNavigateHome={() => setCurrentTab('recruit')}
                  onCtaclick={handleScrollToForm}
                />
              </Suspense>
            </motion.div>
          ) : currentTab === 'about' ? (
            /* ==========================================
               ABOUT & OPERATION CREDIBILITY (TAB)
               ========================================== */
            <motion.div
              key="about-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={PageRouteFallback}>
                <LazyAboutPage
                  onNavigateHome={() => setCurrentTab('recruit')}
                  onNavigateBlog={() => setCurrentTab('blog')}
                  onCtaclick={handleScrollToForm}
                />
              </Suspense>
            </motion.div>
          ) : currentTab === 'faq' ? (
            /* ==========================================
               DEDICATED FAQ PAGE (12 CATEGORIES, 119 QUESTIONS)
               ========================================== */
            <motion.div
              key="faq-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={PageRouteFallback}>
                <LazyFAQPage
                  initialCategory={selectedFaqCategory}
                  onNavigateHome={() => {
                    navigate('/');
                  }}
                  onNavigatePath={(targetPath) => {
                    navigate(targetPath);
                  }}
                  onCtaclick={handleScrollToForm}
                />
              </Suspense>
            </motion.div>
          ) : currentTab === 'cluster' ? (
            /* ==========================================
               TOPIC CLUSTER DEDICATED SPOKE PAGE (SEO & LLMO)
               ========================================== */
            <motion.div
              key={`cluster-${clusterTopic}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={PageRouteFallback}>
                <LazyTopicClusterPage
                  topicId={clusterTopic}
                  onNavigateHome={() => {
                    navigate('/');
                  }}
                  onNavigateTopic={(tid) => {
                    navigate(TOPIC_ROUTE_PATHS[tid] || `/${tid}`);
                  }}
                  onNavigateBlog={(slug) => {
                    if (slug) {
                      navigate(`/blog/${slug}`);
                    } else {
                      navigate('/blog');
                    }
                  }}
                  onNavigateFaq={() => {
                    navigate('/faq');
                  }}
                  onCtaclick={handleScrollToForm}
                  onInjectedScroll={handleInjectedScroll}
                />
              </Suspense>
            </motion.div>
          ) : (
            /* ==========================================
               CMS ADMIN PANEL (TAB)
               ========================================== */
            <motion.div
              key="admin-page"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <Suspense fallback={
                <div className="min-h-[60vh] flex flex-col items-center justify-center text-on-surface-variant gap-3">
                  <div className="w-8 h-8 border-3 border-secondary/30 border-t-secondary rounded-full animate-spin" />
                  <p className="text-sm font-sans">管理パネルを読み込み中...</p>
                </div>
              }>
                <LazyAdminPanel 
                  onClose={() => setCurrentTab('blog')}
                  onRefreshBlog={handleRefreshBlog}
                  onRefreshSite={handleRefreshSiteContent}
                />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer component */}
      <Footer 
        currentTab={currentTab}
        onChangeTab={(tab) => setCurrentTab(tab)}
        onNavigateCompare={(slug) => {
          if (slug && slug !== 'all') {
            navigate(`/compare/${slug}`);
          } else {
            navigate('/compare');
          }
        }}
        onNavigateTopic={(tid) => {
          navigate(TOPIC_ROUTE_PATHS[tid] || `/${tid}`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onScrollToSection={handleScrollToSection}
        onOpenAdmin={() => { setCurrentTab('admin'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} 
        isAdminMode={isAdminMode}
      />

      {/* Mobile Sticky Floating CTA Bar (Thumb-zone optimization for smartphone users) */}
      {currentTab !== 'admin' && (
        <MobileStickyCta 
          onScrollToForm={handleScrollToForm} 
          isSalaryPage={currentTab === 'cluster' && clusterTopic === 'salary'}
          isBeginnerPage={currentTab === 'cluster' && clusterTopic === 'beginner'}
          isExperiencedPage={currentTab === 'cluster' && clusterTopic === 'experienced'}
          isWorkstylePage={currentTab === 'cluster' && clusterTopic === 'workstyle'}
          isShopsPage={currentTab === 'cluster' && clusterTopic === 'shops'}
        />
      )}

    </div>
  );
}
