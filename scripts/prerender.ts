import fs from 'fs';
import path from 'path';
import { injectSeoMetadata, getNoindexArticleRedirectPath } from '../src/seoHelper';
import { renderRouteMarkdown } from '../src/markdownRenderer';
import { COMPARE_SUBPAGES, LEGACY_COMPARE_SLUG_REDIRECTS } from '../src/data/compareGuides';

async function runPrerender() {
  const distDir = path.join(process.cwd(), 'dist');
  const templatePath = path.join(distDir, 'index.html');

  if (!fs.existsSync(templatePath)) {
    console.error('Error: dist/index.html not found! Run vite build before prerendering.');
    process.exit(1);
  }

  const template = fs.readFileSync(templatePath, 'utf-8');

  // Load articles
  const articlesPath = path.join(process.cwd(), 'data', 'blogArticles.json');
  let articles: any[] = [];
  if (fs.existsSync(articlesPath)) {
    try {
      articles = JSON.parse(fs.readFileSync(articlesPath, 'utf-8'));
    } catch (e) {
      console.error('Failed to parse blogArticles.json:', e);
    }
  }

  console.log(`[Prerender] Starting full pre-rendering (HTML + static Markdown .md) for ${articles.length} articles and all routes...`);

  const writeFileEnsureDir = (filePath: string, content: string) => {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, content, 'utf-8');
  };

  let count = 0;
  let mdCount = 0;
  const trailingSlashRedirects: string[] = [];

  const emitMarkdown = (routePath: string, outMdRelPath: string) => {
    const { markdown, status } = renderRouteMarkdown(routePath);
    if (status === 200) {
      writeFileEnsureDir(path.join(distDir, outMdRelPath), markdown);
      mdCount++;
    }
  };

  const emitStaticRoute = (routePath: string, htmlOutRel: string, mdOutRel: string) => {
    const { html } = injectSeoMetadata(template, routePath);
    writeFileEnsureDir(path.join(distDir, htmlOutRel), html);
    // Remove duplicate nested <route>/index.html if present from an earlier build so /route and /route/ don't both return 200
    const routeDir = path.join(distDir, routePath.replace(/^\//, ''));
    const nestedDirIndex = path.join(routeDir, 'index.html');
    if (fs.existsSync(nestedDirIndex)) {
      fs.rmSync(nestedDirIndex, { force: true });
      if (fs.existsSync(routeDir) && fs.readdirSync(routeDir).length === 0) {
        fs.rmdirSync(routeDir);
      }
    }
    emitMarkdown(routePath, mdOutRel);
    trailingSlashRedirects.push(`${routePath}/ ${routePath} 301`);
    count++;
  };

  // 1. Top page
  const home = injectSeoMetadata(template, '/');
  writeFileEnsureDir(path.join(distDir, 'index.html'), home.html);
  emitMarkdown('/', 'index.md');
  count++;

  // 2. Pre-render indexable blog articles; consolidate retired noindex articles into 301 redirects to canonical pillar pages
  const noindexRedirects: string[] = [];
  const htaccessNoindexRules: string[] = [];
  const noindexMapPath = path.join(process.cwd(), 'data', 'noindexRedirects.json');
  if (fs.existsSync(noindexMapPath)) {
    try {
      const noindexMap = JSON.parse(fs.readFileSync(noindexMapPath, 'utf-8')) as Record<string, string>;
      for (const [slug, dest] of Object.entries(noindexMap)) {
        noindexRedirects.push(`/blog/${slug} ${dest} 301`);
        noindexRedirects.push(`/blog/${slug}/ ${dest} 301`);
        htaccessNoindexRules.push(`  RewriteRule ^blog/${slug}/?$ ${dest} [R=301,L]`);
        const staleHtml = path.join(distDir, 'blog', `${slug}.html`);
        const staleMd = path.join(distDir, 'blog', `${slug}.md`);
        if (fs.existsSync(staleHtml)) fs.rmSync(staleHtml, { force: true });
        if (fs.existsSync(staleMd)) fs.rmSync(staleMd, { force: true });
      }
    } catch (e) {
      console.error('Failed to read noindexRedirects.json:', e);
    }
  }
  for (const article of articles) {
    if (!article.slug) continue;
    if (article.seoNoindex) {
      const dest = getNoindexArticleRedirectPath(article.category);
      noindexRedirects.push(`/blog/${article.slug} ${dest} 301`);
      noindexRedirects.push(`/blog/${article.slug}/ ${dest} 301`);
      htaccessNoindexRules.push(`  RewriteRule ^blog/${article.slug}/?$ ${dest} [R=301,L]`);
      const staleHtml = path.join(distDir, 'blog', `${article.slug}.html`);
      const staleMd = path.join(distDir, 'blog', `${article.slug}.md`);
      if (fs.existsSync(staleHtml)) fs.rmSync(staleHtml, { force: true });
      if (fs.existsSync(staleMd)) fs.rmSync(staleMd, { force: true });
      continue;
    }
    emitStaticRoute(`/blog/${article.slug}`, path.join('blog', `${article.slug}.html`), path.join('blog', `${article.slug}.md`));
  }

  // 3. Pre-render Blog Index
  emitStaticRoute('/blog', 'blog.html', 'blog.md');

  // 4. Pre-render About and Glossary
  emitStaticRoute('/about', 'about.html', 'about.md');
  emitStaticRoute('/glossary', 'glossary.html', 'glossary.md');

  // 5. Pre-render FAQ Index and all Category pages
  emitStaticRoute('/faq', 'faq.html', 'faq.md');

  const faqCategories = [
    'qualification', 'beginner', 'experienced', 'job',
    'salary', 'hours', 'interview', 'privacy',
    'environment', 'access', 'sidejob', 'support',
  ];
  for (const cat of faqCategories) {
    emitStaticRoute(`/faq/${cat}`, path.join('faq', `${cat}.html`), path.join('faq', `${cat}.md`));
  }

  const legacyFaqAliasRedirects: Record<string, string> = {
    dorm: '/faq/environment',
    leaving: '/faq/support',
    recruit: '/faq/interview',
    wwork: '/faq/sidejob',
  };
  for (const [alias, dest] of Object.entries(legacyFaqAliasRedirects)) {
    noindexRedirects.push(`/faq/${alias} ${dest} 301`);
    noindexRedirects.push(`/faq/${alias}/ ${dest} 301`);
    htaccessNoindexRules.push(`  RewriteRule ^faq/${alias}/?$ ${dest} [R=301,L]`);
    const staleHtml = path.join(distDir, 'faq', `${alias}.html`);
    const staleMd = path.join(distDir, 'faq', `${alias}.md`);
    if (fs.existsSync(staleHtml)) fs.rmSync(staleHtml, { force: true });
    if (fs.existsSync(staleMd)) fs.rmSync(staleMd, { force: true });
  }

  // 6. Pre-render Site Compare, Compare Main & all 27 Subpages
  emitStaticRoute('/site-compare', 'site-compare.html', 'site-compare.md');
  emitStaticRoute('/compare', 'compare.html', 'compare.md');

  const compareSlugs = COMPARE_SUBPAGES.map((item) => item.slug);
  for (const slug of compareSlugs) {
    emitStaticRoute(`/compare/${slug}`, path.join('compare', `${slug}.html`), path.join('compare', `${slug}.md`));
  }

  // 7. Pre-render Topic Clusters (11 routes including interview)
  const topics = [
    'job', 'salary', 'beginner', 'experienced',
    'requirements', 'flow', 'interview', 'workstyle',
    'shops', 'dekasegi', 'safety'
  ];
  for (const t of topics) {
    emitStaticRoute(`/${t}`, `${t}.html`, `${t}.md`);
  }

  // 8. Legacy URLs are handled via HTTP 301 in vercel.json, _redirects, .htaccess, and server.ts.
  // Do NOT emit static HTML files with noindex for redirected URLs, otherwise static hosts/CDNs
  // serve HTTP 200 + noindex instead of executing the 301 rule (causing GSC "noindex" exclusions).
  const legacyPathsToClean = [
    '/blog/tobitashinchi-dormitory-lifestyle-support',
    '/blog/tobitashinchi-tax-declaration-guide',
    '/blog/tobitashinchi-privacy-alibi-support',
    '/blog/tobitashinchi-physical-mental-care-guide',
    '/blog/tobitashinchi-fake-job-scout-warning',
    '/blog/tobitashinchi-daily-work-routine-guide',
    '/blog/tobitashinchi-id-requirements',
    '/blog/tobitashinchi-merits-and-demerits',
    '/blog/tobitashinchi-shift-workstyle-guide',
    '/blog/tobitashinchi-safety-rules-faq',
    '/blog/tobitashinchi-main-vs-seishun-street',
    '/blog/tobitashinchi-salary-system-breakdown',
    '/blog/tobitashinchi-recruiter-qa',
    '/blog/tobitashinchi-interview-records',
    '/comparison',
    '/target-categories',
    '/target-jobs',
    '/categories',
    '/company',
    '/dorm',
    ...Object.keys(LEGACY_COMPARE_SLUG_REDIRECTS).map((oldSlug) => `/compare/${oldSlug}`),
  ];
  for (const legacyPath of legacyPathsToClean) {
    const cleanFrom = legacyPath.replace(/^\//, '');
    const stubHtml = path.join(distDir, `${cleanFrom}.html`);
    const stubDir = path.join(distDir, cleanFrom);
    if (fs.existsSync(stubHtml)) fs.rmSync(stubHtml, { force: true });
    if (fs.existsSync(stubDir)) fs.rmSync(stubDir, { recursive: true, force: true });
  }

  // 9. Ensure _redirects (with explicit trailing-slash 301s before SPA fallback) and .htaccess in dist
  const rootRedirects = path.join(process.cwd(), '_redirects');
  if (fs.existsSync(rootRedirects)) {
    const rawRedirects = fs.readFileSync(rootRedirects, 'utf-8');
    const lines = rawRedirects.split('\n');
    const fallbackIdx = lines.findIndex((line) => line.trim().startsWith('/*'));
    if (fallbackIdx !== -1) {
      const merged = [
        ...lines.slice(0, fallbackIdx),
        '# Consolidate retired noindex articles to canonical pillar guides (301)',
        ...noindexRedirects,
        '# Canonicalize trailing slashes to non-trailing-slash URLs',
        ...trailingSlashRedirects,
        ...lines.slice(fallbackIdx),
      ].join('\n');
      fs.writeFileSync(path.join(distDir, '_redirects'), merged, 'utf-8');
    } else {
      fs.writeFileSync(path.join(distDir, '_redirects'), `${rawRedirects.trim()}\n${noindexRedirects.join('\n')}\n${trailingSlashRedirects.join('\n')}\n`, 'utf-8');
    }
  }
  const rootHtaccess = path.join(process.cwd(), '.htaccess');
  if (fs.existsSync(rootHtaccess)) {
    const rawHtaccess = fs.readFileSync(rootHtaccess, 'utf-8');
    if (htaccessNoindexRules.length > 0 && rawHtaccess.includes('RewriteRule ^index\\.html$ - [L]')) {
      const mergedHtaccess = rawHtaccess.replace(
        '  RewriteRule ^index\\.html$ - [L]',
        `  # Consolidate retired noindex articles to canonical pillar guides (301)\n${htaccessNoindexRules.join('\n')}\n\n  RewriteRule ^index\\.html$ - [L]`
      );
      fs.writeFileSync(path.join(distDir, '.htaccess'), mergedHtaccess, 'utf-8');
    } else {
      fs.copyFileSync(rootHtaccess, path.join(distDir, '.htaccess'));
    }
  }

  // 10. Ensure sitemap, robots, RSS feed, and llms files in dist
  for (const staticFile of ['sitemap.xml', 'robots.txt', 'feed.xml', 'llms.txt', 'llms-full.txt']) {
    const srcPath = path.join(process.cwd(), 'public', staticFile);
    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, path.join(distDir, staticFile));
    }
  }

  console.log(`[Prerender] Successfully generated pre-rendered static HTML (${count} paths) and Markdown (${mdCount} .md files)!`);
}

runPrerender().catch(err => {
  console.error('[Prerender] Error during prerendering:', err);
  process.exit(1);
});
