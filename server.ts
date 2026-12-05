import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import zlib from 'zlib';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { injectSeoMetadata } from './src/seoHelper';
import { renderRouteMarkdown } from './src/markdownRenderer';

let aiClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const ARTICLES_FILE = path.join(DATA_DIR, 'blogArticles.json');
const SITE_CONTENT_FILE = path.join(DATA_DIR, 'siteContent.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function isAiBotOrMarkdownRequest(req: express.Request): boolean {
  // 1. Explicit query parameter ?format=md, ?format=markdown, ?md=1
  const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : '';
  if (format === 'md' || format === 'markdown' || req.query.md === '1') {
    return true;
  }

  // 2. HTTP Accept header specifying markdown
  const acceptHeader = (req.headers.accept || '').toLowerCase();
  if (acceptHeader.includes('text/markdown') || acceptHeader.includes('text/x-markdown')) {
    return true;
  }

  // 3. User-Agent detection for AI search crawlers and LLM retrieval bots
  const userAgent = (req.headers['user-agent'] || '').toLowerCase();
  const aiBotSignatures = [
    'gptbot',
    'oai-searchbot',
    'chatgpt-user',
    'perplexitybot',
    'perplexity-user',
    'claudebot',
    'claude-user',
    'claude-searchbot',
    'claude-web',
    'anthropic-ai',
    'google-extended',
    'applebot-extended',
    'duckassistbot',
    'amazonbot',
    'mistralai-user',
    'youbot',
    'ccbot',
    'diffbot',
    'bytespider',
    'cohere-ai',
    'meta-externalagent',
    'grokbot',
    'xai-grok',
    'deepseekbot',
    'ai2bot'
  ];

  if (aiBotSignatures.some((bot) => userAgent.includes(bot))) {
    return true;
  }

  return false;
}

async function startServer() {
  const app = express();
  const portArgIdx = process.argv.indexOf('--port');
  const cliPort = portArgIdx !== -1 && process.argv[portArgIdx + 1] ? parseInt(process.argv[portArgIdx + 1], 10) : NaN;
  const PORT = !Number.isNaN(cliPort) ? cliPort : (process.env.PORT ? parseInt(process.env.PORT, 10) : 3000);

  app.use(express.json({ limit: '50mb' }));

  // Built-in HTTP Brotli / Gzip response compression (zero extra dependencies)
  const COMPRESSIBLE_MIME_RE = /^(text\/(?!event-stream)|application\/(javascript|json|xml|rss\+xml|xhtml\+xml))/i;
  const STATIC_IMAGE_PATH_RE = /\.(webp|jpe?g|png|gif|svg|ico|avif|woff2?)$/i;
  app.use((req, res, next) => {
    if (
      req.method === 'HEAD' ||
      req.path.startsWith('/@') ||
      req.path.startsWith('/node_modules/') ||
      req.path.startsWith('/images/') ||
      req.path.startsWith('/assets/images/') ||
      req.path.startsWith('/src/assets/images/') ||
      STATIC_IMAGE_PATH_RE.test(req.path) ||
      req.path === '/__vite_ping'
    ) {
      return next();
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const encoding: 'br' | 'gzip' | null = /\bbr\b/i.test(acceptEncoding)
      ? 'br'
      : /\bgzip\b/i.test(acceptEncoding)
      ? 'gzip'
      : null;

    if (!encoding) {
      return next();
    }

    const origWriteHead = res.writeHead.bind(res);
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    let mode: 'pending' | 'compress' | 'passthrough' = 'pending';
    const chunks: Buffer[] = [];

    const decideMode = () => {
      if (mode !== 'pending') return mode;
      const contentType = String(res.getHeader('Content-Type') || '');
      const alreadyEncoded = Boolean(res.getHeader('Content-Encoding'));
      const statusCode = res.statusCode;
      if (
        alreadyEncoded ||
        statusCode < 200 ||
        statusCode === 204 ||
        statusCode === 304 ||
        !COMPRESSIBLE_MIME_RE.test(contentType)
      ) {
        mode = 'passthrough';
      } else {
        mode = 'compress';
        // Remove Content-Length while buffering so Node does not assert mismatch
        res.removeHeader('Content-Length');
      }
      return mode;
    };

    (res as any).writeHead = (statusCode: number, statusMessageOrHeaders?: any, maybeHeaders?: any) => {
      res.statusCode = statusCode;
      const hdrs = typeof statusMessageOrHeaders === 'object' ? statusMessageOrHeaders : maybeHeaders;
      if (hdrs && typeof hdrs === 'object') {
        for (const [k, v] of Object.entries(hdrs)) {
          if (v !== undefined) res.setHeader(k, v as any);
        }
      }
      if (decideMode() === 'passthrough') {
        return origWriteHead(statusCode, statusMessageOrHeaders, maybeHeaders);
      }
      return res;
    };

    (res as any).write = (chunk: any, enc?: any, cb?: any) => {
      if (decideMode() === 'passthrough') {
        return origWrite(chunk, enc, cb);
      }
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof enc === 'string' ? (enc as BufferEncoding) : 'utf-8'));
      }
      if (typeof enc === 'function') enc();
      else if (typeof cb === 'function') cb();
      return true;
    };

    (res as any).end = (chunk?: any, enc?: any, cb?: any) => {
      const callback = typeof chunk === 'function' ? chunk : typeof enc === 'function' ? enc : cb;
      if (decideMode() === 'passthrough') {
        return origEnd(chunk, enc, cb);
      }
      if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof enc === 'string' ? (enc as BufferEncoding) : 'utf-8'));
      }
      const rawBuffer = Buffer.concat(chunks);

      // Preserve existing Vary header and append Accept-Encoding
      const existingVary = String(res.getHeader('Vary') || '');
      if (!/\baccept-encoding\b/i.test(existingVary)) {
        res.setHeader('Vary', existingVary ? `${existingVary}, Accept-Encoding` : 'Accept-Encoding');
      }

      const flushResponse = (payload: Buffer) => {
        res.writeHead = origWriteHead;
        res.write = origWrite;
        res.end = origEnd;
        return origEnd(payload, callback);
      };

      if (rawBuffer.length < 1024) {
        res.setHeader('Content-Length', String(rawBuffer.length));
        return flushResponse(rawBuffer);
      }

      const finishCompressed = (err: Error | null, compressed: Buffer) => {
        if (err || !compressed || compressed.length >= rawBuffer.length) {
          res.setHeader('Content-Length', String(rawBuffer.length));
          return flushResponse(rawBuffer);
        }
        const etag = res.getHeader('ETag');
        if (typeof etag === 'string' && !etag.startsWith('W/')) {
          res.setHeader('ETag', `W/${etag}`);
        }
        res.setHeader('Content-Encoding', encoding);
        res.setHeader('Content-Length', String(compressed.length));
        return flushResponse(compressed);
      };

      if (encoding === 'br') {
        zlib.brotliCompress(
          rawBuffer,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
          finishCompressed
        );
      } else {
        zlib.gzip(rawBuffer, { level: 6 }, finishCompressed);
      }
      return res;
    };

    next();
  });

  // 301 Permanent Redirects for legacy/changed URLs (Soft 404 Resolution) & Query sanitization
  app.use((req, res, next) => {
    // 1. Sanitize malformed/empty query parameters like ?q={search_term_string} or empty ?q=
    if (req.query) {
      const qVal = typeof req.query.q === 'string' ? req.query.q : '';
      const hasPlaceholder = Object.keys(req.query).some(k => k.includes('search_term_string')) || qVal.includes('search_term_string');
      if (hasPlaceholder || (req.query.q !== undefined && qVal.trim() === '')) {
        const cleanUrl = req.path;
        return res.redirect(301, cleanUrl);
      }
    }

    // 2. Soft 404 / Noindex URL Redirect Map (HTTP 301 Permanent Redirect)
    const LEGACY_URL_REDIRECTS: Record<string, string> = {
      '/blog/tobitashinchi-dormitory-lifestyle-support': '/blog/tobitashinchi-housing-support',
      '/blog/tobitashinchi-tax-declaration-guide': '/blog/tobitashinchi-tax-guide',
      '/blog/tobitashinchi-privacy-alibi-support': '/blog/tobitashinchi-identity-alibi-safety-measures',
      '/blog/tobitashinchi-physical-mental-care-guide': '/blog/tobitashinchi-stamina-mental-care-100k',
      '/blog/tobitashinchi-fake-job-scout-warning': '/blog/tobitashinchi-scout-fraud-avoidance-safe-recruitment',
      '/blog/tobitashinchi-daily-work-routine-guide': '/blog/tobitashinchi-daily-schedule-work-flow-detail',
      '/blog/tobitashinchi-id-requirements': '/blog/tobitashinchi-resident-record-requirement-checklist',
      '/blog/tobitashinchi-merits-and-demerits': '/blog/tobitashinchi-merit-demerit-honest',
      '/blog/tobitashinchi-shift-workstyle-guide': '/blog/flexible-shift-work-style-guide',
      '/blog/tobitashinchi-safety-rules-faq': '/blog/tobita-safe-recruitment',
      '/blog/tobitashinchi-main-vs-seishun-street': '/blog/tobita-street-compare',
      '/blog/tobitashinchi-salary-system-breakdown': '/blog/tobitashinchi-official-salary-formula-breakdown',
      '/comparison': '/compare',
      '/target-categories': '/compare',
      '/target-jobs': '/compare',
      '/categories': '/compare',
      '/company': '/about',
      '/dorm': '/dekasegi',
      '/compare/inexperienced': '/compare/beginner',
      '/compare/weekly-1': '/compare/one-day-week',
      '/compare/dormitory': '/compare/short-term',
      '/compare/double-work': '/compare/office-worker',
      '/compare/age-20s': '/compare/20s',
      '/compare/age-30s': '/compare/30s',
      '/compare/age-40s': '/compare/40s',
    };

    const isMdReq = /\.md$/i.test(req.path);
    const cleanReqPath = req.path.replace(/\/+$/, '').replace(/\.(html|md)$/i, '') || '/';
    const targetRedirect = LEGACY_URL_REDIRECTS[cleanReqPath] || LEGACY_URL_REDIRECTS[req.path];
    if (targetRedirect) {
      return res.redirect(301, isMdReq ? `${targetRedirect}.md` : targetRedirect);
    }

    // 3. Canonicalize trailing slashes on non-root page routes (avoid duplicate /job and /job/)
    if (req.path.length > 1 && req.path.endsWith('/') && !req.path.startsWith('/api')) {
      const qsIndex = req.originalUrl.indexOf('?');
      const qs = qsIndex !== -1 ? req.originalUrl.slice(qsIndex) : '';
      return res.redirect(301, `${req.path.replace(/\/+$/, '')}${qs}`);
    }

    next();
  });

  // Dedicated sitemap.xml route with proper headers (prevents GSC sitemap indexing errors)
  app.get('/sitemap.xml', (_req, res) => {
    const sitemapPath = path.join(process.cwd(), 'public', 'sitemap.xml');
    if (fs.existsSync(sitemapPath)) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('X-Robots-Tag', 'noindex, follow');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(sitemapPath);
    }
    return res.status(404).send('Sitemap not found');
  });

  // Dedicated RSS feed route (/feed.xml and /rss.xml) with dynamic fallback if static file isn't built yet
  app.get(['/feed.xml', '/rss.xml'], (_req, res) => {
    const feedPath = path.join(process.cwd(), 'public', 'feed.xml');
    if (fs.existsSync(feedPath)) {
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(feedPath);
    }
    try {
      let articles: any[] = [];
      if (fs.existsSync(ARTICLES_FILE)) {
        articles = JSON.parse(fs.readFileSync(ARTICLES_FILE, 'utf-8'));
      }
      const esc = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
      const sorted = [...articles].filter((a) => a.slug && a.title && !a.seoNoindex).slice(0, 50);
      const itemsXml = sorted.map((a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>https://tobitashinchi-recruit.com/blog/${esc(a.slug)}</link>
      <guid isPermaLink="true">https://tobitashinchi-recruit.com/blog/${esc(a.slug)}</guid>
      <description>${esc(a.summary || a.title)}</description>
    </item>`).join('\n');
      const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>飛田新地求人｜飛田ガールズ【公式・料亭直営】</title>
    <link>https://tobitashinchi-recruit.com/</link>
    <atom:link href="https://tobitashinchi-recruit.com/feed.xml" rel="self" type="application/rss+xml" />
    <description>飛田新地で働くか迷っている女性へ。飛田ガールズは料亭直営の求人案内サイトです。仕事内容や接客方法、給料・全額日払いの仕組み、応募条件、身バレ対策まで詳しく解説。</description>
    <language>ja</language>
${itemsXml}
  </channel>
</rss>\n`;
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.send(rssXml);
    } catch (_err) {
      return res.status(404).send('Feed not found');
    }
  });

  // Markdown Auto-Delivery (Direct .md URLs & Content Negotiation for AI Bots / ?format=md / Accept: text/markdown)
  app.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/sitemap.xml' || req.path === '/robots.txt' || req.path === '/feed.xml' || req.path === '/rss.xml') {
      return next();
    }
    // Skip static non-markdown assets
    if (/\.(png|jpe?g|gif|webp|svg|css|js|map|ico|woff2?|xml|txt|json)$/i.test(req.path)) {
      return next();
    }

    const isDirectMdRequest = /\.md$/i.test(req.path);
    if (isDirectMdRequest || isAiBotOrMarkdownRequest(req)) {
      let targetRoutePath = req.path;
      if (isDirectMdRequest) {
        targetRoutePath = req.path.replace(/\.md$/i, '');
        if (targetRoutePath === '/index' || targetRoutePath === '') {
          targetRoutePath = '/';
        }
      }
      const { markdown, status } = renderRouteMarkdown(targetRoutePath);
      const canonicalRoute = targetRoutePath === '/' ? '/' : targetRoutePath.replace(/\/$/, '');
      res.status(status);
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Vary', 'Accept, User-Agent');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Link', `<https://tobitashinchi-recruit.com${canonicalRoute}>; rel="canonical"`);
      res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
      return res.send(markdown);
    }

    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Resilient image serving: /images/*, /assets/images/*, /src/assets/images/* -> public/images (single source of truth)
  app.get(['/images/:filename', '/assets/images/:filename', '/src/assets/images/:filename'], (req, res, next) => {
    const safeName = path.basename(req.params.filename || '');
    if (!safeName) return next();
    const candidates = [
      path.join(process.cwd(), 'public', 'images', safeName),
      path.join(process.cwd(), 'src', 'assets', 'images', safeName),
      path.join(process.cwd(), 'public', 'assets', 'images', safeName),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=86400');
        return res.sendFile(filePath);
      }
    }
    return next();
  });

  // CMS Login
  app.post('/api/cms/login', (req, res) => {
    const { username, password } = req.body || {};
    const validPasswords = ['admin', 'tobita', 'tobita2026'];
    if (process.env.ADMIN_PASSWORD) {
      validPasswords.push(process.env.ADMIN_PASSWORD);
    }

    const isUserOk = username === 'admin' || !username;
    const isPassOk = validPasswords.includes(password);

    if (isUserOk && isPassOk) {
      return res.json({ success: true, message: 'Authenticated' });
    }
    return res.status(401).json({ success: false, error: 'IDまたはパスワードが正しくありません。' });
  });

  // GET Articles
  app.get('/api/cms/articles', (_req, res) => {
    try {
      if (fs.existsSync(ARTICLES_FILE)) {
        const data = fs.readFileSync(ARTICLES_FILE, 'utf-8');
        return res.json(JSON.parse(data));
      }
      return res.json([]);
    } catch (e: any) {
      console.error('Error reading articles:', e);
      return res.status(500).json({ error: 'Failed to read articles from disk' });
    }
  });

  // Admin Auth Middleware for Write Operations
  const requireAdminAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization || '';
    const adminKey = req.headers['x-admin-key'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const validPass = process.env.ADMIN_PASS || 'tobita2026';
    if (token === validPass || adminKey === validPass) {
      return next();
    }
    return res.status(403).json({ error: '他からの書き換えは禁止されています（管理者権限が必要です）' });
  };

  // POST Articles (Protected)
  app.post('/api/cms/articles', requireAdminAuth, (req, res) => {
    try {
      const articles = req.body;
      if (!Array.isArray(articles)) {
        return res.status(400).json({ error: 'Articles must be an array' });
      }
      fs.writeFileSync(ARTICLES_FILE, JSON.stringify(articles, null, 2), 'utf-8');
      return res.json({ success: true, count: articles.length });
    } catch (e: any) {
      console.error('Error saving articles:', e);
      return res.status(500).json({ error: 'Failed to save articles to disk' });
    }
  });

  // GET Site Content
  app.get('/api/cms/site', (_req, res) => {
    try {
      if (fs.existsSync(SITE_CONTENT_FILE)) {
        const data = fs.readFileSync(SITE_CONTENT_FILE, 'utf-8');
        return res.json(JSON.parse(data));
      }
      return res.json({});
    } catch (e: any) {
      console.error('Error reading site content:', e);
      return res.status(500).json({ error: 'Failed to read site content' });
    }
  });

  // POST Site Content (Protected)
  app.post('/api/cms/site', requireAdminAuth, (req, res) => {
    try {
      const siteContent = req.body;
      fs.writeFileSync(SITE_CONTENT_FILE, JSON.stringify(siteContent, null, 2), 'utf-8');
      return res.json({ success: true });
    } catch (e: any) {
      console.error('Error saving site content:', e);
      return res.status(500).json({ error: 'Failed to save site content' });
    }
  });

  // POST Generate Articles via Gemini
  app.post('/api/cms/generate-articles', async (req, res) => {
    try {
      const { model = 'gemini', count = 1, category = 'beginner', customTopic } = req.body || {};
      
      let ai;
      try {
        ai = getGenAI();
      } catch (err: any) {
        return res.status(400).json({
          success: false,
          error: 'GEMINI_API_KEY がサーバーに設定されていません。管理画面から直接APIキーを入力するか、環境変数を設定してください。'
        });
      }

      const categoryLabels: Record<string, string> = {
        job: '仕事内容',
        salary: '給料・待遇',
        beginner: '未経験者向け',
        experienced: '経験者向け',
        interview: '面接・お仕事の流れ',
        workstyle: '働き方・ライフスタイル',
        shops: 'お店選び',
        dorm: '寮・出稼ぎ',
        safety: '安心・身バレ対策',
        beauty: '美容・体調管理',
        faq: 'よくある質問'
      };

      const selectedCategoryLabel = categoryLabels[category] || 'お役立ちガイド';
      const prompt = `あなたは飛田新地の老舗料亭で長年働く信頼できる女性サポートスタッフ「さくら」です。
これから飛田新地で働きたいと考えている未経験・不安を抱える女性に向けて、安心感と説得力のある解説コラム記事を ${count} 件作成してください。

【対象カテゴリ】: ${selectedCategoryLabel} (${category})
${customTopic ? `【指定テーマ】: ${customTopic}` : ''}

必ず以下のJSON配列形式（\`\`\`json ... \`\`\` 等のマーカーは含めず、純粋な有効なJSONのみ）で返してください:
[
  {
    "id": "gen_${Date.now()}_1",
    "title": "記事タイトル（32文字前後・SEO最適化）",
    "slug": "英語-ハイフン区切りの一意のスラッグ",
    "category": "${category}",
    "categoryLabel": "${selectedCategoryLabel}",
    "publishedAt": "${new Date().toISOString().split('T')[0]}",
    "readTime": "4分",
    "summary": "100文字程度の要約",
    "eyeCatch": "🌸",
    "author": {
      "name": "さくら",
      "role": "女性サポートスタッフ（歴8年）",
      "avatar": "👩‍💼"
    },
    "tags": ["タグ1", "タグ2", "タグ3"],
    "content": [
      { "type": "p", "text": "導入段落..." },
      { "type": "h2", "text": "見出し2" },
      { "type": "p", "text": "解説本文..." },
      { "type": "list", "items": ["項目1", "項目2", "項目3"] },
      { "type": "cta" },
      { "type": "h2", "text": "まとめ" },
      { "type": "p", "text": "まとめのメッセージ..." }
    ]
  }
]`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        }
      });

      const responseText = response.text || '[]';
      let articles = [];
      try {
        articles = JSON.parse(responseText.trim());
      } catch (parseErr) {
        // Strip markdown code blocks if any
        const cleaned = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        articles = JSON.parse(cleaned);
      }

      if (!Array.isArray(articles)) {
        articles = [articles];
      }

      return res.json({
        success: true,
        count: articles.length,
        articles
      });

    } catch (e: any) {
      console.error('Error generating articles:', e);
      return res.status(500).json({
        success: false,
        error: e.message || 'コラム生成中にエラーが発生しました。'
      });
    }
  });

  const setMarkdownAlternateHeader = (res: express.Response, reqPath: string, status: number) => {
    if (status === 200) {
      const cleanReqPath = reqPath.split('?')[0].replace(/\/$/, '') || '/';
      const mdPath = cleanReqPath === '/' ? '/index.md' : `${cleanReqPath}.md`;
      res.setHeader('Link', `<https://tobitashinchi-recruit.com${mdPath}>; rel="alternate"; type="text/markdown"`);
      res.setHeader('Vary', 'Accept, User-Agent');
    }
  };

  const httpServer = http.createServer(app);
  let viteServer: ViteDevServer | null = null;

  // Vite middleware & dynamic SSR SEO HTML serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'custom',
    });
    viteServer = vite;
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      // Do not handle /api routes here
      if (url.startsWith('/api')) {
        return next();
      }
      try {
        const indexPath = path.join(process.cwd(), 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        const { html, status, redirectTo } = injectSeoMetadata(template, url);
        if (status === 301 && redirectTo) {
          return res.redirect(301, redirectTo);
        }
        if (status === 404) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        } else {
          setMarkdownAlternateHeader(res, req.path, status);
        }
        res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.includes('/assets/') && /\.(js|css|mjs)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(webp|png|jpe?g|gif|svg|ico|woff2?|avif)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=86400');
          } else if (/\.(xml|txt|md|json)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
          } else if (/\.html$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      try {
        const cleanPath = req.path.replace(/\/$/, '') || '/';
        const indexPath = path.join(distPath, 'index.html');
        const nestedIndex = path.join(distPath, cleanPath, 'index.html');
        const directHtml = path.join(distPath, `${cleanPath}.html`);

        if (cleanPath === '/' && fs.existsSync(indexPath)) {
          setMarkdownAlternateHeader(res, '/', 200);
          res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
          return res.status(200).sendFile(indexPath);
        }
        if (cleanPath !== '/' && fs.existsSync(nestedIndex)) {
          setMarkdownAlternateHeader(res, cleanPath, 200);
          res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
          return res.status(200).sendFile(nestedIndex);
        }
        if (cleanPath !== '/' && fs.existsSync(directHtml)) {
          setMarkdownAlternateHeader(res, cleanPath, 200);
          res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
          return res.status(200).sendFile(directHtml);
        }

        if (!fs.existsSync(indexPath)) {
          return res.status(404).send('Not Found');
        }
        const template = fs.readFileSync(indexPath, 'utf-8');
        const { html, status, redirectTo } = injectSeoMetadata(template, req.originalUrl);
        if (status === 301 && redirectTo) {
          return res.redirect(301, redirectTo);
        }
        if (status === 404) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        } else {
          setMarkdownAlternateHeader(res, req.path, status);
          res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
        }
        res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
      } catch (e) {
        console.error('Error serving index.html:', e);
        res.status(500).send('Internal Server Error');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      if (viteServer) {
        viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

export { injectSeoMetadata };

startServer().catch((err) => {
  console.error('Fatal error starting server:', err);
  process.exit(1);
});
