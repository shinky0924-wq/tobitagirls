/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const fs = require('fs');
const path = require('path');

const HOST = 'tobitashinchi-recruit.com';
const DOMAIN = `https://${HOST}`;
const STABLE_UPDATED_LASTMOD = '2026-12-02';
const DEFAULT_STATIC_LASTMOD = '2026-12-02';

function formatLastMod(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return DEFAULT_STATIC_LASTMOD;
  const normalized = dateStr.replace(/\./g, '-').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return normalized;
  }
  return DEFAULT_STATIC_LASTMOD;
}

// Load blog articles
const articlesPath = path.join(__dirname, '..', 'data', 'blogArticles.json');
let articles = [];
if (fs.existsSync(articlesPath)) {
  try {
    articles = JSON.parse(fs.readFileSync(articlesPath, 'utf-8'));
  } catch (e) {
    console.error('Failed to parse blogArticles.json:', e);
  }
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const staticRoutes = [
  { path: '', priority: '1.0', freq: 'daily', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/home_hero_ryotei_1795337037663.jpg', title: '飛田新地求人・バイト【料亭直営・売上50%即日日払い】｜飛田ガールズ公式' },
  { path: '/about', priority: '0.8', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '飛田ガールズとは？複数料亭直営の公式求人窓口・運営者情報【紹介料0円】' },
  { path: '/glossary', priority: '0.85', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '飛田新地 用語集・用語辞典' },
  { path: '/site-compare', priority: '0.9', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '飛田新地のおすすめ求人・他業種比較｜料亭直営とスカウト・口コミの違い｜飛田ガールズ' },
  { path: '/compare', priority: '0.9', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '飛田新地求人の働き方・条件別ガイド｜未経験・30代・週1・短期比較｜飛田ガールズ' },
  { path: '/compare/beginner', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_beginner_support_1788153037569.jpg', title: '【未経験向け】飛田新地での働き方' },
  { path: '/compare/experienced', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_experienced_cast_1792411797671.jpg', title: '【経験者・移籍向け】飛田新地での働き方' },
  { path: '/compare/20s', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_experienced_cast_1792411797671.jpg', title: '【20代女性向け】飛田新地の働き方' },
  { path: '/compare/30s', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_job_guide_tea_1788153000519.jpg', title: '【30代女性向け】飛田新地の働き方' },
  { path: '/compare/40s', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_job_guide_tea_1788153000519.jpg', title: '【40代女性向け】飛田新地の働き方' },
  { path: '/compare/high-income', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_salary_calculator_1788153012478.jpg', title: '飛田新地で高収入・年収目安はいくら？売上50%即日日払い・控除0円｜飛田ガールズ' },
  { path: '/compare/one-day-week', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_shift_schedule_1788153063163.jpg', title: '【週1日〜勤務】飛田新地の自由シフト' },
  { path: '/compare/short-term', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_trial_interview_1788153091611.jpg', title: '飛田新地の短期・出稼ぎ求人｜個室寮・交通費相談・即日現金日払い｜飛田ガールズ' },
  { path: '/compare/student', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_wwork_privacy_1788153051081.jpg', title: '【学生向け（20歳以上）】飛田新地のバイト事情' },
  { path: '/compare/office-worker', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_wwork_privacy_1788153051081.jpg', title: '【会社員・OLのWワーク】飛田新地の副業対策' },
  { path: '/compare/housewife', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_wwork_privacy_1788153051081.jpg', title: '【主婦向け】飛田新地の昼間シフト' },
  { path: '/faq', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '飛田新地のよくある質問｜全142問' },
  { path: '/faq/qualification', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '応募条件・年齢・資格に関するFAQ' },
  { path: '/faq/beginner', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '未経験・初心者向けFAQ' },
  { path: '/faq/experienced', priority: '0.75', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '経験者・移籍・他業種比較FAQ' },
  { path: '/faq/job', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '仕事内容・接客に関するFAQ' },
  { path: '/faq/salary', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '飛田新地の給料・日払いに関するFAQ' },
  { path: '/faq/hours', priority: '0.75', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '出勤・シフト・営業時間に関するFAQ' },
  { path: '/faq/interview', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '面接・体験入店・応募方法に関するFAQ' },
  { path: '/faq/privacy', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '身バレ対策・プライバシー・税金に関するFAQ' },
  { path: '/faq/environment', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '店舗環境・設備・寮・人間関係に関するFAQ' },
  { path: '/faq/access', priority: '0.75', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: 'アクセス・場所・送迎・交通費に関するFAQ' },
  { path: '/faq/sidejob', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '副業・Wワーク・掛け持ちに関するFAQ' },
  { path: '/faq/support', priority: '0.75', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/col_beginner_guide_art_1787803245812.jpg', title: '不安・トラブル・退店・相談に関するFAQ' },
  { path: '/blog', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/blog_hero_editorial_guide_1795658839229.jpg', title: '飛田新地の働き方・給料・体験談コラム一覧（全282記事）｜飛田ガールズ' },
  { path: '/job', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_job_guide_tea_1788153000519.jpg', title: '飛田新地の仕事内容と1日の流れ｜何する？15分接客・未経験バイト解説｜飛田ガールズ' },
  { path: '/salary', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_salary_calculator_1788153012478.jpg', title: '飛田新地の給料・手取り計算｜15分5,000円〜売上50%即日日払い｜飛田ガールズ' },
  { path: '/beginner', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_beginner_support_1788153037569.jpg', title: '未経験スタート完全マニュアル' },
  { path: '/experienced', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/experienced_hero_woman_1794551773329.jpg', title: '飛田新地への移籍・経験者向け案内' },
  { path: '/requirements', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_interview_flow_1788153075249.jpg', title: '飛田新地の募集要項と応募条件' },
  { path: '/flow', priority: '0.85', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/tobita_trial_interview_1788153091611.jpg', title: '面接・体験入店の流れ' },
  { path: '/workstyle', priority: '0.85', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/workstyle_hero_morning_1794549297942.jpg', title: '飛田新地の働き方・シフト｜朝10時〜昼・週1日・短時間の自由出勤｜飛田ガールズ' },
  { path: '/shops', priority: '0.85', freq: 'weekly', lastmod: DEFAULT_STATIC_LASTMOD, img: '/images/shops_hero_street_1794559557935.jpg', title: '飛田新地のお店選びガイド｜通りの特徴・見分け方｜飛田ガールズ' },
  { path: '/dekasegi', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_luxury_room_1788153103866.jpg', title: '飛田新地の個室寮完備・地方出稼ぎサポート' },
  { path: '/safety', priority: '0.85', freq: 'weekly', lastmod: STABLE_UPDATED_LASTMOD, img: '/images/tobita_wwork_privacy_1788153051081.jpg', title: '飛田新地の治安・安全対策と身バレ防止｜顔出しなし・住民税対策｜飛田ガールズ' },
];

let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
`;

// Add static routes with image extensions
for (const r of staticRoutes) {
  const locUrl = r.path === '' ? `${DOMAIN}/` : `${DOMAIN}${r.path}`;
  xml += `  <url>
    <loc>${locUrl}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.freq}</changefreq>
    <priority>${r.priority}</priority>
    <image:image>
      <image:loc>${DOMAIN}${r.img}</image:loc>
      <image:title>${escapeXml(r.title)}</image:title>
    </image:image>
  </url>
`;
}

// Add all indexable blog articles with accurate publishedAt/updatedAt lastmod (exclude seoNoindex thin/off-topic articles)
const indexableArticles = articles.filter((a) => a && a.slug && !a.seoNoindex);
for (const a of indexableArticles) {
  const imgUrl = a.eyeCatch && a.eyeCatch.startsWith('http') 
    ? a.eyeCatch 
    : `${DOMAIN}${a.eyeCatch || '/images/col_beginner_guide_art_1787803245812.jpg'}`;
  const articleLastMod = formatLastMod(a.updatedAt || a.publishedAt);

  xml += `  <url>
    <loc>${DOMAIN}/blog/${a.slug}</loc>
    <lastmod>${articleLastMod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
    <image:image>
      <image:loc>${imgUrl}</image:loc>
      <image:title>${escapeXml(a.title)}</image:title>
    </image:image>
  </url>
`;
}

xml += `</urlset>\n`;

const sitemapPath = path.join(__dirname, '..', 'public', 'sitemap.xml');
fs.writeFileSync(sitemapPath, xml, 'utf-8');
console.log(`[Image Sitemap] Successfully generated ${sitemapPath} with ${staticRoutes.length + indexableArticles.length} URLs including image tags (excluded ${articles.length - indexableArticles.length} noindex articles)!`);
