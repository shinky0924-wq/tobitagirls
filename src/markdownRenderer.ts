/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { TOPIC_CLUSTERS } from './topicClusterData';
import { GLOSSARY_TERMS } from './glossaryData';
import { FAQ_12_CATEGORIES, FAQ_LAST_UPDATED_ISO } from './faq100Data';
import {
  SITE_COMPARE_SEO,
  INDUSTRY_COMPARE_COLUMNS,
  INDUSTRY_COMPARE_ROWS,
  INDUSTRY_DETAIL_CARDS,
  APPLICATION_METHOD_COLUMNS,
  APPLICATION_METHOD_ROWS,
  PRE_APPLY_CHECK_POINTS,
  SITE_COMPARE_FAQS,
  SITE_COMPARE_INTERNAL_LINKS,
} from './compareData';
import {
  COMPARE_CATEGORY_GROUPS,
  COMPARE_PARENT_COPY,
  COMPARE_LINE_CTA,
  COMPARE_SUBPAGE_MAP,
  resolveCompareSubpage,
} from './data/compareGuides';
import { getKillerPageLinksForArticle } from './utils/killerPageLinks';

interface BlogArticle {
  id: string;
  title: string;
  slug: string;
  category: string;
  categoryLabel?: string;
  publishedAt: string;
  readTime?: string;
  summary: string;
  eyeCatch?: string;
  author?: {
    name: string;
    role: string;
    avatar?: string;
  };
  tags?: string[];
  content?: Array<{
    type: string;
    text?: string;
    items?: string[];
    question?: string;
    answer?: string;
    headers?: string[];
    rows?: string[][];
  }>;
  seoNoindex?: boolean;
}

let cachedArticles: BlogArticle[] | null = null;
function getArticles(): BlogArticle[] {
  if (cachedArticles) return cachedArticles;
  try {
    const articlesPath = path.join(process.cwd(), 'data', 'blogArticles.json');
    if (fs.existsSync(articlesPath)) {
      const raw = fs.readFileSync(articlesPath, 'utf-8');
      cachedArticles = JSON.parse(raw);
      return cachedArticles || [];
    }
  } catch (e) {
    console.error('[markdownRenderer] Error reading blogArticles.json:', e);
  }
  return [];
}

const BASE_URL = 'https://tobitashinchi-recruit.com';

/**
 * Common header for all markdown responses to establish clear entity metadata
 */
function getMarkdownMetaHeader(title: string, pathUrl: string, description: string): string {
  const mdUrl = pathUrl === '/' ? '/index.md' : `${pathUrl.replace(/\/$/, '')}.md`;
  return [
    `# ${title}`,
    ``,
    `> **運営・案内窓口**: 飛田ガールズ（大阪・飛田新地 複数料亭運営グループの直接採用窓口／紹介業者・仲介・ポータルサイトではありません）`,
    `> **公式ページURL**: ${BASE_URL}${pathUrl}`,
    `> **テキスト版URL**: ${BASE_URL}${mdUrl}`,
    `> **最終更新日**: ${FAQ_LAST_UPDATED_ISO}`,
    `> **ページ概要**: ${description}`,
    ``,
    `---`,
    ``
  ].join('\n');
}

/**
 * Common footer with helpful summary and cross-links
 */
function getMarkdownMetaFooter(): string {
  return [
    ``,
    `---`,
    ``,
    `### 飛田ガールズからのご案内（基本条件・サポート体制）`,
    `- 料理組合に加盟している料亭が直接ご案内する公式採用窓口です。外部のスカウトや仲介業者を通さないため、紹介料や手数料はかかりません。`,
    `- お給料は完全歩合制・売上50%バックで、その日の勤務終了後に全額を現金でお渡しします（※収入は出勤時間帯や来店状況により変動します）。`,
    `- 勤務時間は選べる5つの時間帯（10:00〜17:00 / 10:00〜16:00 / 17:00〜24:00 / 14:00〜24:00 / 12:00〜24:00）から、週1日・短時間からご相談いただけます。`,
    `- 疑問や不安がある場合は、公式LINEから24時間いつでも女性スタッフに無料で相談できます（相談だけでも大丈夫です）。`,
    `- 関連ページ: [トップページ（飛田ガールズ）](${BASE_URL}/) | [よくある質問](${BASE_URL}/faq) | [お仕事コラム](${BASE_URL}/blog) | [サイト全体ガイド](/llms.txt)`,
    ``,
    `*© 2026 飛田ガールズ All Rights Reserved.*`
  ].join('\n');
}

/**
 * Render Markdown for Homepage / Root (/)
 */
function renderHomeMarkdown(): string {
  const indexableArticleCount = getArticles().filter((a) => a && a.slug && a.title && !a.seoNoindex).length;
  return [
    getMarkdownMetaHeader(
      '飛田新地求人・バイト【未経験OK・即日日払い】｜飛田ガールズ公式',
      '/',
      '大阪・飛田新地（大阪市西成区山王・メイン通り／青春通り／裏通り）の料亭直営公式求人・アルバイト窓口「飛田ガールズ」。仕事内容・1日の流れ、15分5,000円〜の売上50%バック即日全額現金日払い、週1日・短時間から選べる5大シフト、応募条件、Web顔出しなしの身バレ対策を分かりやすく掲載。'
    ),
    `## 年末年始限定キャンペーン｜入店祝い金 一律10万円プレゼント`,
    `- **特典内容**: 入店祝い金 一律10万円（通常報酬の売上50%バック・即日全額現金日払いとは別途支給）`,
    `- **対象期間**: 2026年12月1日〜2027年1月5日（※定員に達し次第、期間内でも終了となります）`,
    `- **対象の方**: 満20歳以上の女性（未経験・経験者・他店からの移籍も対象 ※20歳未満・高校生不可）`,
    `- **支給条件**: 規定出勤日数あり（対象条件や支給時期の詳細は応募前に公式LINEにて丁寧にご案内します）`,
    ``,
    `## 飛田ガールズとは？（複数料亭運営グループの直接採用窓口）`,
    `飛田ガールズは、大阪・飛田新地（大阪市西成区・メイン通り／青春通り／裏通り）にある複数の料亭を運営するグループの直接採用窓口です。求人紹介業者・仲介業者・求人ポータルサイトではなく、プライバシー保護および運営上の配慮からグループ名・個別店舗名は非公開とし、「飛田ガールズ」として女性を直接募集しています。外部のスカウトや仲介業者を通さないため、紹介手数料・仲介マージンは0円です。`,
    `- **01｜正直で分かりやすい情報提供**: 仕事内容・報酬の仕組み・勤務ルールや注意点まで応募前に分かりやすくお伝えします。`,
    `- **02｜一人ひとりに合わせたサポート**: 未経験の不安、希望のシフト、Wワークや30代・40代・移籍のご相談まで個別にお話を伺います。`,
    `- **03｜女性が落ち着いて働ける環境づくり**: 見学や相談だけで終了しても引き止めやペナルティはなく、現実的な条件をそのままご案内します。`,
    ``,
    `## 飛田ガールズが選ばれる6つの理由`,
    `1. **メイン通り・青春通り・裏通りの好立地**: 人通りが多く活気のあるメイン通り、親しみやすく未経験も始めやすい青春通り、落ち着いてマイペースに働きやすい裏通りの料亭直営店舗をご案内しています。`,
    `2. **ベテラン仲居さんによるトータルサポート**: 呼び込み・身だしなみ相談・お客様へのご案内・時間管理まで経験豊富な仲居さん（おばちゃん）が伴走します。`,
    `3. **衣装無料貸出・お店で保管**: 着物・浴衣・ドレス・ワンピース等を無料貸出＆店舗で洗濯・保管するため、私服のまま手ぶら通勤が可能です。`,
    `4. **快適に過ごせる女性専用待機スペース**: 冷暖房・空気清浄機・無料Wi-Fi・充電環境・荷物保管スペースを完備しています（ロッカー代等の雑費徴収なし）。`,
    `5. **清潔で落ち着いた店内環境**: 接客ごとの室内換気やリネン交換、日々の丁寧な清掃と衛生管理を徹底しています。`,
    `6. **プライバシーを大切にした働き方**: エリア全体で撮影禁止、Web・SNSへの顔写真非掲載、完全源氏名、連絡先交換・営業LINEなし、自宅への郵送物配慮や住民税の普通徴収案内でプライバシーに配慮しています（※店頭接客の特性上、遭遇リスクを完全にゼロと保証することはできないため対策を事前相談できます）。`,
    ``,
    `## 給与・報酬システムと公式募集要項`,
    `| 項目 | 公式条件・仕様 |`,
    `| :--- | :--- |`,
    `| **運営形態** | 飛田新地料理組合加盟料亭 直営公式採用窓口（メイン通り・青春通り・裏通り） |`,
    `| **給与システム** | 完全歩合制・売上50%バック（即日全額現金日払い手渡し・雑費天引きなし・ノルマ/罰金なし） |`,
    `| **コース別手取り目安** | 15分: 5,000円 / 20分: 7,500円 / 30分: 10,000円 / 45分: 15,000円 / 60分: 20,000円（※時間帯・来店状況により変動） |`,
    `| **外国人客対応手当** | 2,500円（対象接客1組ごとに加算） |`,
    `| **選べる5大勤務時間** | ① 10:00〜16:00 / ② 10:00〜17:00 / ③ 17:00〜24:00 / ④ 14:00〜24:00 / ⑤ 12:00〜24:00 |`,
    `| **出勤日数** | 週1日〜、月数回、週末のみ、短期〜長期、自由出勤制 |`,
    `| **待遇・福利厚生** | 無料貸出衣装・店舗保管／メイク・美容アドバイス／女性専用控室・待機スペース／寮・滞在相談（事前確認制）／駅チカ立地・交通費サポート相談（条件事前案内） |`,
    `| **応募資格** | 満20歳以上の女性（※20歳未満・高校生不可 / 未経験歓迎・学歴経験不問） |`,
    `| **必要書類** | 面接時は履歴書不要・私服OK／体験入店・勤務開始時は本籍地記載の住民票原本（発行3ヶ月以内・マイナンバー記載なし）＋顔写真付き公的身分証明書、または有効期限内の日本国パスポート |`,
    `| **アクセス** | Osaka Metro「動物園前駅」徒歩約5分 / JR・南海「新今宮駅」徒歩約7分 / 各線「天王寺駅・大阪阿部野橋駅」徒歩約10分 |`,
    ``,
    `### 働き方別の収入例（3パターン）`,
    `- **CASE 01｜週末・Wワーク（週2日・月8日ほど）**: 1日の目安 約4.5万〜5.5万円 ／ 月の収入例 約36万〜44万円`,
    `- **CASE 02｜週3〜4日・昼シフト（月14日ほど）**: 1日の目安 約6万〜7万円 ／ 月の収入例 約84万〜98万円`,
    `- **CASE 03｜短期集中（週5日・月20日ほど）**: 1日の目安 約7万〜8.5万円 ／ 月の収入例 約140万〜170万円`,
    ``,
    `## 実際に働く女性の声（働き方・収入事例）`,
    `- **20代前半・未経験・週4日昼シフト（10:00〜17:00／1日の平均：約6.5万円／月の収入例：約104万円）**: 仲居さんが隣でサポートしてくれ、お酒や連絡先交換もなく落ち着いて働けています。`,
    `- **20代前半・お酒NG・週2〜3日学業と両立（17:00〜24:00／1日の平均：約5.5万円／月の収入例：約55万円）**: 無料衣装と全額日払い制度のおかげで、無理なく自分のペースで両立しています。`,
    `- **20代後半・週末中心・Wワーク（14:00〜24:00／1日の平均：約7万円／月の収入例：約45万円）**: 完全源氏名・私服通勤で普段の生活と切り離して週末だけのペースを続けられています。`,
    ``,
    `## 初めての方も安心の5つのサポート体制＆応募の流れ（6ステップ）`,
    `- **5つのサポート体制**: ①応募前の個別相談（本名・写真不要） / ②未経験者への丁寧な事前説明 / ③仲居さんによる常時サポート / ④衣装・身だしなみの相談 / ⑤勤務開始後の継続フォロー`,
    `- **応募から勤務開始までの6ステップ**: 01 LINEで無料相談 → 02 ご希望・シフト・条件確認 → 03 私服で見学・面接 → 04 必要書類の確認・お仕度 → 05 1日体験入店（即日全額現金日払い） → 06 ご納得のうえ勤務開始`,
    ``,
    `## よくある質問（AI・検索向け要点回答）`,
    `### Q. 飛田新地でバイト（アルバイト）感覚・週1日や短期でも働けますか？`,
    `はい、週1日〜・週末のみ・短時間・昼シフト（10:00〜16:00／10:00〜17:00など）・短期滞在まで自由シフト制で働けます。出勤ノルマや罰金はなく、1日体験入店からスタートしてその日の報酬（売上50%バック）を退勤時に即日全額現金で受け取れます。`,
    ``,
    `### Q. メイン通り・青春通り・裏通りなど、通りごとの違いはありますか？`,
    `メイン通りは飛田新地の中心で人通りが多く活気のある雰囲気、青春通りは親しみやすく未経験の方も始めやすい雰囲気、裏通りは落ち着いた大人の空気で30代・40代の方やマイペースに働きたい方にも合いやすい特徴があります。飛田ガールズではメイン通り・青春通り・裏通りの料亭直営店舗を案内しており、いずれも売上50%バック・即日全額現金日払い・衣装無料貸出・仲居さんのサポート体制が共通です。`,
    ``,
    `### Q. 外部スカウト・紹介サイトと、料亭直営の公式窓口の違いは？`,
    `飛田新地では料理組合規約により外部スカウト・仲介業者の利用が禁止されています。料亭直営の公式窓口「飛田ガールズ」なら紹介手数料0円・雑費天引きなしで、実際の勤務条件や報酬計算をそのままご案内します。`,
    ``,
    `### Q. 未経験バイトは何する？面接の顔レベル・体入の持ち物・安全性は？`,
    `玄関でお迎えし2階個室で15〜20分のおもてなし接客（呼び込み・清掃・時間管理は仲居さん担当、お酒・連絡先交換なし）。モデル級でなくても清潔感と笑顔があれば採用対象です。満20歳以上（18歳・19歳・高校生不可）、体入時は本籍地記載住民票原本＋顔写真付き身分証または日本国パスポートが必要で、1日だけの体入終了も即日全額現金日払いです。`,
    ``,
    `## 主要トピック別ガイド（詳細インデックス）`,
    `- [お仕事内容と1日の流れ](/job): 玄関でのお迎え・15〜20分接客・お酒や雑用なし`,
    `- [給料システムと日払い計算](/salary): 売上50%バック・外国人客対応手当2,500円・即日全額現金手渡し`,
    `- [未経験者向けガイド](/beginner): 初めての方向けサポート・仲居さんの役割`,
    `- [経験者・移籍向けガイド](/experienced): 他業種・他店からの移籍や復帰時の確認ポイント`,
    `- [公式募集要項・応募資格](/requirements): 20歳以上女性限定・必要書類・私服面接・アクセス`,
    `- [応募・面接・体験入店の流れ](/flow): LINE相談から店舗見学・体験入店まで`,
    `- [自由な働き方・5大シフト](/workstyle): 10〜16時 / 10〜17時 / 17〜24時 / 14〜24時 / 12〜24時 の特徴`,
    `- [通りの特徴とお店選び](/shops): メイン通り・青春通り・裏通りの特徴と直営料亭のご案内`,
    `- [寮・出稼ぎガイド](/dekasegi): 滞在先手配や交通費条件の確認ポイント`,
    `- [安心・身バレ配慮対策](/safety): WEB顔写真非掲載・撮影禁止・完全源氏名・住民税普通徴収の案内`,
    `- [飛田新地と他業種の違いを比較](/site-compare): メンズエステ・ソープ・デリヘル・キャバクラ・応募方法の違い`,
    `- [目的・働き方別求人比較ガイド](/compare): 未経験・経験者・20代〜40代・学生・会社員・主婦・週1日・短期`,
    `- [飛田新地 用語集](/glossary): 上がり框・仲居さん・清拭などの公式定義`,
    `- [よくある質問（FAQ全142問・12カテゴリー）](/faq): 応募前の疑問への回答`,
    `- [お仕事コラム一覧（全${indexableArticleCount}記事）](/blog): 現場スタッフ監修の最新ガイド＆体験談`,
    `- [飛田新地のバイト完全ガイド](/blog/tobitashinchi-baito-parttime-complete-guide): 週1日・短時間・Wワーク・日払いの詳細`,
    `- [飛田新地の未経験バイトは何する？仕事内容・1日の流れ・きつい点](/blog/tobitashinchi-beginner-what-do-you-do-guide): 仕事内容4ステップと対策`,
    `- [飛田新地バイトは1日いくら稼げる？時給換算・親バレ会社バレ対策](/blog/tobitashinchi-baito-hourly-pay-daily-income-guide): 手取り計算例と住民税・扶養対策`,
    `- [飛田新地の面接は落ちる？受かる基準・顔レベル・ぽっちゃりや30代](/blog/tobitashinchi-interview-pass-face-level-guide): 採用基準と準備ポイント`,
    `- [飛田新地の体入（体験入店）だけでもOK？持ち物・住民票なし対策・何歳から](/blog/tobitashinchi-tainyu-only-items-age-guide): パスポート代用と20歳以上ルール`,
    `- [飛田新地で働くのは違法？怖い・やばい噂と客トラブル・衛生面の真実](/blog/tobitashinchi-safety-illegal-scary-trouble-truth): 仲居さん見守りとおしぼり清拭`,
    `- [飛田新地のおすすめ求人窓口の選び方｜口コミ・直営とスカウトの違い](/blog/tobitashinchi-recruit-site-recommended-direct-guide): 直営窓口の比較基準`,
    `- [メイン通り・青春通り・裏通りの違いと料亭直営求人の選び方](/blog/tobitashinchi-main-street-vs-seishun-street-recruit-guide): エリア別特徴と安全な窓口の見分け方`,
    `- [飛田新地の歴史・文化と料亭街の仕組み｜料理組合・上がり框・4つの通りの特徴](/blog/tobitashinchi-history-culture-ryotei-mechanism-guide): 大正期からの歴史・料理組合・4つの通りと料亭の仕組み`,
    `- [飛田ガールズとは？複数料亭の直営グループが店舗名非公開で直接募集する理由](/blog/tobitashinchi-direct-group-vs-agency-privacy-reason): 紹介業者・仲介との違いと店舗名非公開の背景`,
    `- [飛田新地で30代・40代が活躍する秘訣｜裏通り・大門通りと他業種移籍ガイド](/blog/tobitashinchi-30s-40s-uradori-transfer-complete-guide): 30代・40代・経験者移籍のリアルと通り選び`,
    `- [ゴールデンウィーク（GW）に飛田新地で短期バイト！大型連休の稼ぎ方と事前準備](/blog/tobitashinchi-gw-golden-week-short-term-guide): GW短期・連休集中シフトと事前見学のタイミング`,
    `- [お盆・夏休みに飛田新地で短期・出稼ぎするメリットとスケジュール調整ガイド](/blog/tobitashinchi-obon-summer-vacation-workstyle-guide): お盆・夏休みの短期滞在・暑さ対策と自由シフト`,
    `- [春の新生活・引っ越し費用・学費を飛田新地で短期準備する働き方ガイド](/blog/tobitashinchi-spring-newlife-moving-tuition-workstyle): 春の引っ越し・学費目標に向けた計画的な働き方`,
    `- [飛田新地の繁忙期・閑散期カレンダー完全版｜1年で稼ぎやすい時期とシフト戦略](/blog/tobitashinchi-yearly-busy-seasons-calendar-guide): 年間の繁忙期・給料日・連休の傾向とシフト活用法`,
    getMarkdownMetaFooter()
  ].join('\n');
}

/**
 * Render Markdown for a specific Blog Article (/blog/:slug)
 */
function renderBlogArticleMarkdown(slug: string): { markdown: string; status: number } {
  const articles = getArticles();
  const article = articles.find((a) => a.slug === slug || a.id === slug);

  if (!article) {
    return {
      status: 404,
      markdown: [
        getMarkdownMetaHeader('記事が見つかりません (404 Not Found)', `/blog/${slug}`, '指定されたブログ記事は存在しないか、移動しました。'),
        `申し訳ございません。お探しの記事（スラッグ: \`${slug}\`）は見つかりませんでした。`,
        ``,
        `最新の記事一覧は [公式ブログ一覧](/blog) をご覧ください。`,
        getMarkdownMetaFooter()
      ].join('\n')
    };
  }

  const lines: string[] = [
    getMarkdownMetaHeader(article.title, `/blog/${article.slug}`, article.summary),
    `## 記事メタデータ (Article Metadata)`,
    `- **タイトル**: ${article.title}`,
    `- **カテゴリ**: ${article.categoryLabel || article.category}`,
    `- **公開日**: ${article.publishedAt}`,
    `- **想定読了時間**: ${article.readTime || '4分'}`,
    article.author ? `- **執筆・監修**: ${article.author.name}（${article.author.role}）` : '',
    article.tags && article.tags.length ? `- **関連タグ**: ${article.tags.join(', ')}` : '',
    ``,
    `### 記事要約 (Summary / TL;DR)`,
    `> ${article.summary}`,
    ``,
    `---`,
    ``,
    `## 本文 (Full Content)`,
    ``
  ].filter(Boolean);

  if (Array.isArray(article.content)) {
    for (const block of article.content) {
      if (block.type === 'h2' && block.text) {
        lines.push(`\n## ${block.text}\n`);
      } else if (block.type === 'h3' && block.text) {
        lines.push(`\n### ${block.text}\n`);
      } else if (block.type === 'p' && block.text) {
        lines.push(`\n${block.text}\n`);
      } else if (block.type === 'list' && Array.isArray(block.items)) {
        lines.push('');
        block.items.forEach((item) => lines.push(`- ${item}`));
        lines.push('');
      } else if (block.type === 'qna' && block.question && block.answer) {
        lines.push(`\n**${block.question}**\n\n${block.answer}\n`);
      } else if (block.type === 'table' && Array.isArray(block.headers) && Array.isArray(block.rows)) {
        lines.push('');
        lines.push(`| ${block.headers.join(' | ')} |`);
        lines.push(`| ${block.headers.map(() => ':---').join(' | ')} |`);
        for (const row of block.rows) {
          lines.push(`| ${row.join(' | ')} |`);
        }
        lines.push('');
      } else if (block.type === 'callout' && block.text) {
        lines.push(`\n> **ポイント**: ${block.text}\n`);
      }
    }
  }

  const killerGuides = getKillerPageLinksForArticle(article.category, article.tags, article.title);
  lines.push(``);
  lines.push(`## あわせて確認したい飛田ガールズ公式ガイド`);
  for (const guide of killerGuides) {
    const mdPath = guide.path === '/' ? '/index.md' : `${guide.path}.md`;
    lines.push(`- [${guide.title}](${BASE_URL}${guide.path}) ([テキスト版](${mdPath})): ${guide.description}`);
  }
  lines.push(getMarkdownMetaFooter());
  return { status: 200, markdown: lines.join('\n') };
}

/**
 * Render Markdown for Blog Index (/blog)
 */
function renderBlogIndexMarkdown(): string {
  const articles = getArticles().filter((a) => !a.seoNoindex);
  const lines: string[] = [
    getMarkdownMetaHeader(
      '飛田ガールズ お仕事コラム・解説記事一覧 (Knowledge Base)',
      '/blog',
      '飛田新地の料亭求人、給与システム、お仕事内容、身バレ防止、面接対策、副業事情について現役女性スタッフとキャストが執筆・監修した解説記事一覧。'
    ),
    `## 掲載記事一覧（全 ${articles.length} 件）`,
    `以下のリンクから各記事のMarkdown全文にアクセスできます。`,
    ``
  ];

  for (const a of articles) {
    lines.push(`### [${a.title}](/blog/${a.slug})`);
    lines.push(`- **カテゴリ**: ${a.categoryLabel || a.category} | **公開日**: ${a.publishedAt} | **読了時間**: ${a.readTime || '4分'}`);
    lines.push(`- **要約**: ${a.summary}`);
    lines.push(`- **URL**: ${BASE_URL}/blog/${a.slug}`);
    lines.push(``);
  }

  lines.push(getMarkdownMetaFooter());
  return lines.join('\n');
}

/**
 * Render Markdown for Topic Clusters (/salary, /job, /requirements, /workstyle, etc.)
 */
function renderTopicClusterMarkdown(clusterId: string): { markdown: string; status: number } {
  const cluster = TOPIC_CLUSTERS[clusterId];
  if (!cluster) {
    return {
      status: 404,
      markdown: [
        getMarkdownMetaHeader('ガイドが見つかりません (404 Not Found)', `/${clusterId}`, '指定されたトピックガイドは見つかりませんでした。'),
        `[公式トップページ](/) へお戻りください。`,
        getMarkdownMetaFooter()
      ].join('\n')
    };
  }

  const lines: string[] = [
    getMarkdownMetaHeader(cluster.seoTitle, cluster.path, cluster.metaDescription),
    `## 【要点まとめ】${cluster.title}のポイント`,
    `> **${cluster.tagline}**`,
    `> `,
    `> ${cluster.llmDirectAnswer}`,
    ``,
    `### 重要ポイント (Key Points)`,
    ...cluster.keyPoints.map((kp) => `- ${kp}`),
    ``,
    `### 重要統計・仕様データ (Key Metrics)`,
    `| 項目 | 値・ステータス | 説明 |`,
    `| :--- | :--- | :--- |`,
    ...cluster.stats.map((s) => `| **${s.label}** | ${s.value} | ${s.desc} |`),
    ``,
    `## 詳細解説 (Detailed Guide)`,
    cluster.overview,
    ``
  ];

  for (const sec of cluster.sections) {
    lines.push(`### ${sec.title}`);
    lines.push(sec.description);
    lines.push('');
    if (sec.points && sec.points.length) {
      sec.points.forEach((p) => lines.push(`- ${p}`));
      lines.push('');
    }
    if (sec.table) {
      lines.push(`| ${sec.table.headers.join(' | ')} |`);
      lines.push(`| ${sec.table.headers.map(() => ':---').join(' | ')} |`);
      for (const row of sec.table.rows) {
        lines.push(`| ${row.join(' | ')} |`);
      }
      lines.push('');
    }
  }

  if (cluster.faqs && cluster.faqs.length) {
    lines.push(`## よくある質問 (Frequently Asked Questions)`);
    for (const faq of cluster.faqs) {
      lines.push(`#### Q: ${faq.q}`);
      lines.push(`**A:** ${faq.a}`);
      lines.push('');
    }
  }

  lines.push(getMarkdownMetaFooter());
  return { status: 200, markdown: lines.join('\n') };
}

/**
 * Render Markdown for FAQ (/faq, /faq/:category)
 */
function renderFaqMarkdown(subpath?: string): string {
  let faqList: any[] = [];
  try {
    const faqPath = path.join(process.cwd(), 'data', 'faq100.json');
    if (fs.existsSync(faqPath)) {
      faqList = JSON.parse(fs.readFileSync(faqPath, 'utf-8'));
    }
  } catch (e) {
    console.error('[markdownRenderer] Error reading faq100.json:', e);
  }

  const legacyTo12: Record<string, string> = {
    recruit: 'interview',
    dorm: 'environment',
    wwork: 'sidejob',
    leaving: 'support'
  };

  if (subpath) {
    const normalizedSub = legacyTo12[subpath] || subpath;
    faqList = faqList.filter(
      (f) => f.category12 === normalizedSub || f.category === subpath || f.eightCategory === subpath
    );
  }

  const catSummaryLines = !subpath
    ? [
        `## 12カテゴリー別インデックス`,
        ...FAQ_12_CATEGORIES.map(c => `- [${c.number}. ${c.label}](/faq/${c.slug}): ${c.description}`),
        ``
      ]
    : [];

  const lines: string[] = [
    getMarkdownMetaHeader(
      `飛田新地のよくある質問｜仕事内容・給料・応募条件をQ&Aで解説${subpath ? ` (${subpath})` : ''}`,
      subpath ? `/faq/${subpath}` : '/faq',
      '飛田新地で働く前に知っておきたい仕事内容・給料・応募条件・身バレ対策などの疑問を12カテゴリー別にQ&A形式で分かりやすくまとめました。'
    ),
    ...catSummaryLines,
    `## Q&Aリスト（全 ${faqList.length} 件 / 最終更新: ${FAQ_LAST_UPDATED_ISO}）`,
    ``
  ];

  for (const item of faqList) {
    lines.push(`### Q: ${item.question}`);
    lines.push(`- **カテゴリー**: ${item.category12 || item.category}（${item.categoryLabel || ''}）`);
    if (item.audienceTag) {
      lines.push(`- **対象**: ${item.audienceTag}`);
    }
    if (item.relatedPage) {
      lines.push(`- **関連ガイド**: [${item.relatedLabel || item.relatedPage}](${item.relatedPage})`);
    }
    lines.push(`- **回答**:\n\n${item.answer.replace(/\n+/g, '\n\n')}`);
    lines.push('');
  }

  lines.push(getMarkdownMetaFooter());
  return lines.join('\n');
}

/**
 * Main Markdown Router function
 */
export function renderRouteMarkdown(urlPath: string): { markdown: string; status: number } {
  // Clean path
  const cleanPath = urlPath.split('?')[0].replace(/\/$/, '') || '/';

  // 1. Homepage
  if (cleanPath === '/') {
    return { status: 200, markdown: renderHomeMarkdown() };
  }

  // 2. Blog article: /blog/:slug
  if (cleanPath.startsWith('/blog/')) {
    const slug = cleanPath.replace('/blog/', '');
    return renderBlogArticleMarkdown(slug);
  }

  // 3. Blog index: /blog
  if (cleanPath === '/blog') {
    return { status: 200, markdown: renderBlogIndexMarkdown() };
  }

  // 4. Topic clusters
  const clusterMap: Record<string, string> = {
    '/salary': 'salary',
    '/job': 'job',
    '/requirements': 'requirements',
    '/workstyle': 'workstyle',
    '/benefits': 'benefits',
    '/shops': 'shops',
    '/dekasegi': 'dorm',
    '/dorm': 'dorm',
    '/safety': 'safety',
    '/beginner': 'beginner',
    '/experienced': 'experienced',
    '/flow': 'flow',
    '/interview': 'flow',
  };

  if (clusterMap[cleanPath]) {
    return renderTopicClusterMarkdown(clusterMap[cleanPath]);
  }

  // 5. FAQ
  if (cleanPath === '/faq') {
    return { status: 200, markdown: renderFaqMarkdown() };
  }
  if (cleanPath.startsWith('/faq/')) {
    const sub = cleanPath.replace('/faq/', '');
    return { status: 200, markdown: renderFaqMarkdown(sub) };
  }

  // 6. Site Compare & Target Guide routes
  if (cleanPath === '/site-compare' || cleanPath === '/site-comparison') {
    return {
      status: 200,
      markdown: [
        getMarkdownMetaHeader(
          SITE_COMPARE_SEO.title,
          '/site-compare',
          SITE_COMPARE_SEO.description
        ),
        `## ${SITE_COMPARE_SEO.h1}`,
        ...SITE_COMPARE_SEO.heroLead,
        ``,
        `## 飛田新地と他業種の違いを比較`,
        `飛田新地とメンズエステ・ソープランド・デリヘル・キャバクラ・ラウンジの主な違いは、仕事内容・接客場所・1回の接客時間・報酬体系・勤務形態です。`,
        ``,
        `| 比較項目 | ${INDUSTRY_COMPARE_COLUMNS.map((c) => c.label).join(' | ')} |`,
        `| :--- | ${INDUSTRY_COMPARE_COLUMNS.map(() => ':---').join(' | ')} |`,
        ...INDUSTRY_COMPARE_ROWS.map(
          (r) => `| **${r.criteria}** | ${r.tobita} | ${r.mensEsthe} | ${r.soap} | ${r.delihel} | ${r.cabaret} |`
        ),
        ``,
        `## 業種ごとの仕事内容・働き方の違い`,
        ...INDUSTRY_DETAIL_CARDS.flatMap((c) => [
          `### ${c.heading}`,
          c.summary,
          ...(c.ctaLabel && c.ctaPath ? [`- [${c.ctaLabel}](${c.ctaPath})`] : []),
          ``,
        ]),
        `## 飛田新地の求人はどこから応募する？応募方法・求人サイトを比較`,
        `公式求人サイト・SNSや個人スカウト・他社求人ポータル・紹介仲介型ネットワークの違いは、募集元の確認方法、応募窓口、報酬条件や仲介手数料の照合方法、個人情報の取り扱い方にあります。`,
        ``,
        `| 比較項目 | ${APPLICATION_METHOD_COLUMNS.map((c) => c.label).join(' | ')} |`,
        `| :--- | ${APPLICATION_METHOD_COLUMNS.map(() => ':---').join(' | ')} |`,
        ...APPLICATION_METHOD_ROWS.map(
          (r) =>
            `| **${r.criteria}** | [${r.official.badge}] ${r.official.text} | [${r.snsScout.badge}] ${r.snsScout.text} | [${r.portal.badge}] ${r.portal.text} | [${r.network.badge}] ${r.network.text} |`
        ),
        ``,
        `## 飛田新地の求人に応募する前に確認したいこと`,
        ...PRE_APPLY_CHECK_POINTS.map((p) => `- **${p.number}. ${p.title}**: ${p.description}`),
        ``,
        `## よくある質問`,
        ...SITE_COMPARE_FAQS.flatMap((f) => [`### Q. ${f.q}`, `**A.** ${f.a}`, ``]),
        `## 関連公式ガイド`,
        ...SITE_COMPARE_INTERNAL_LINKS.map((l) => `- [${l.label}](${l.path}): ${l.desc}`),
        getMarkdownMetaFooter()
      ].join('\n')
    };
  }

  if (cleanPath === '/compare') {
    return {
      status: 200,
      markdown: [
        getMarkdownMetaHeader(
          COMPARE_PARENT_COPY.seoTitle,
          '/compare',
          COMPARE_PARENT_COPY.metaDescription
        ),
        `## ${COMPARE_PARENT_COPY.h1}`,
        `${COMPARE_PARENT_COPY.introLine1}`,
        ``,
        `${COMPARE_PARENT_COPY.introLine2}`,
        ``,
        `**補足キーワード**: ${COMPARE_PARENT_COPY.keywords}`,
        ``,
        `## 5つのカテゴリーから働き方を探す`,
        ...COMPARE_CATEGORY_GROUPS.flatMap((group) => [
          `### ${group.title}`,
          `${group.description}`,
          ``,
          ...group.slugs
            .map((s) => COMPARE_SUBPAGE_MAP[s])
            .filter((item): item is NonNullable<typeof item> => Boolean(item))
            .map((item) => `- [${item.itemName}](/compare/${item.slug}): ${item.cardDescription}`),
          ``,
        ]),
        `## 他業種・応募方法の比較`,
        `- [飛田新地と他業種の違いを比較（応募方法も解説）](/site-compare): メンズエステ・ソープランド・デリヘル・キャバクラとの比較や公式・SNS・スカウト等の応募方法の違いを解説`,
        ``,
        `## ${COMPARE_LINE_CTA.heading}`,
        `${COMPARE_LINE_CTA.description}`,
        `${COMPARE_LINE_CTA.footnote}`,
        getMarkdownMetaFooter()
      ].join('\n')
    };
  }

  if (cleanPath.startsWith('/compare/')) {
    const slug = cleanPath.replace('/compare/', '').replace(/\/$/, '');
    const item = resolveCompareSubpage(slug);
    if (item) {
      const relatedCompareItems = item.relatedCompareSlugs
        .map((rs) => COMPARE_SUBPAGE_MAP[rs])
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const lines: string[] = [
        getMarkdownMetaHeader(
          item.seoTitle,
          `/compare/${item.slug}`,
          item.metaDescription
        ),
        `> カテゴリー: ${item.categoryTitle} / 項目: ${item.itemName}`,
        ``,
        `## ${item.h1}`,
        `${item.heroLead}`,
        ``,
        `## このような女性に向けたページです`,
        ...item.targetPoints.map((pt) => `- ${pt}`),
        ``,
        `## 知っておきたい仕事内容・働き方`,
        `${item.workstyle.lead}`,
        ...item.workstyle.points.map((pt) => `- ${pt}`),
        ...(item.workstyle.note ? [``, `> ${item.workstyle.note}`] : []),
        ``,
        `## 給料・報酬・勤務条件`,
        `${item.salaryConditions.lead}`,
        ...item.salaryConditions.rows.map((row) => `- **${row.label}**: ${row.value}`),
        ...(item.salaryConditions.formulaExample ? [``, `**計算の目安（例）**: ${item.salaryConditions.formulaExample}`] : []),
        ``,
        `${item.salaryConditions.disclaimer}`,
        ``,
        `## 応募前に確認しておきたいこと`,
        ...item.preCheckPoints.map((pt, idx) => `${idx + 1}. ${pt}`),
        ``,
        `## よくある質問`,
        ...item.faqs.flatMap((f) => [
          `### Q. ${f.q}`,
          `**A.** ${f.a}`,
          ``
        ]),
        `## 関連ページ`,
        ...relatedCompareItems.map((rel) => `- [${rel.itemName}](/compare/${rel.slug}): ${rel.cardDescription}`),
        ...item.relatedSitePaths.map((guide) => `- [${guide.label}](${guide.path}): ${guide.desc}`),
        `- [働き方・求人比較一覧へ戻る](/compare)`,
        ``,
        `## ${COMPARE_LINE_CTA.heading}`,
        `${COMPARE_LINE_CTA.description}`,
        `${COMPARE_LINE_CTA.footnote}`,
        getMarkdownMetaFooter()
      ];
      return { status: 200, markdown: lines.join('\n') };
    }
    return {
      status: 404,
      markdown: [
        getMarkdownMetaHeader('ページが見つかりません (404 Not Found)', `/compare/${slug}`, '指定されたページは存在しないか移動した可能性があります。'),
        `[働き方・求人比較一覧](/compare) からご希望の働き方をお選びください。`,
        getMarkdownMetaFooter()
      ].join('\n')
    };
  }

  // 7. About & Company
  if (cleanPath === '/about' || cleanPath === '/company') {
    return {
      status: 200,
      markdown: [
        getMarkdownMetaHeader(
          '飛田ガールズ 運営情報・複数料亭直営グループの採用体制 (About Tobita Girls)',
          cleanPath,
          '大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの直接採用窓口「飛田ガールズ」の運営形態・店舗名非公開の理由・編集ポリシー。'
        ),
        `## 事業形態と運営理念`,
        `- **運営主体**: 大阪・飛田新地（メイン通り・青春通り・裏通り）で複数の料亭を運営するグループの直接採用窓口です。`,
        `- **非仲介・直接募集**: 求人紹介業者・仲介業者・スカウト・求人ポータルサイトではありません。紹介手数料・仲介マージン0円の明朗会計をお約束します。`,
        `- **グループ名・個別店舗名非公開の理由**: 在籍女性のプライバシー保護および運営・防犯上の配慮から、Web上ではグループ名・個別店舗名を非公開とし「飛田ガールズ」として募集しています。`,
        `- **法令遵守・年齢確認**: 料理組合規約に基づき、満20歳以上の女性のみを対象としたクリーンな直接採用を行っています（20歳未満・高校生不可）。`,
        `- **執筆・監修体制**: 女性サポート統括担当（さくら）・採用管理責任者（マネージャー木村）・元キャストスタッフが現場の最新ルールに基づき確認・更新しています（最終確認日：${FAQ_LAST_UPDATED_ISO}）。`,
        `- **所在地**: 大阪府大阪市西成区山王（飛田新地 メイン通り・青春通り・裏通り）`,
        getMarkdownMetaFooter()
      ].join('\n')
    };
  }

  // 8. Glossary
  if (cleanPath === '/glossary' || cleanPath === '/terms') {
    return {
      status: 200,
      markdown: [
        getMarkdownMetaHeader(
          '飛田新地 用語集・用語辞典 (Glossary & Definitions)',
          '/glossary',
          '飛田新地の料亭文化、お仕事システム、衛生管理、身バレ対策に関する公式用語解説集。'
        ),
        `## 飛田新地 用語一覧（全 ${GLOSSARY_TERMS.length} 語）`,
        ``,
        ...GLOSSARY_TERMS.flatMap((t) => [
          `### ${t.term}（${t.reading}）`,
          `- **カテゴリ**: ${t.categoryLabel}`,
          `- **概要**: ${t.summary}`,
          `- **詳細解説**: ${t.detail}`,
          `- **求職者向けポイント**: ${t.forJobSeekers}`,
          ``
        ]),
        getMarkdownMetaFooter()
      ].join('\n')
    };
  }

  // Fallback 404
  return {
    status: 404,
    markdown: [
      getMarkdownMetaHeader('ページが見つかりません (404 Not Found)', cleanPath, '指定されたページは存在しません。'),
      `お探しのURL (\`${cleanPath}\`) は見つかりませんでした。`,
      ``,
      `以下の主要リンクをご活用ください:`,
      `- [公式トップページ](/)`,
      `- [募集要項・採用条件](/requirements)`,
      `- [給料・待遇ガイド](/salary)`,
      `- [ブログ記事一覧](/blog)`,
      `- [よくある質問（FAQ全142問）](/faq)`,
      getMarkdownMetaFooter()
    ].join('\n')
  };
}
