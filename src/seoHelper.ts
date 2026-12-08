import fs from 'fs';
import path from 'path';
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
import { TOPIC_CLUSTERS } from './topicClusterData';
import { FAQ_100_LIST, FAQ_12_CATEGORIES, FAQ_LAST_UPDATED, FAQ_LAST_UPDATED_ISO, resolveFaq12Category } from './faq100Data';
import { GLOSSARY_TERMS } from './glossaryData';
import {
  COMPARE_CATEGORY_GROUPS,
  COMPARE_PARENT_COPY,
  COMPARE_LINE_CTA,
  COMPARE_SUBPAGES,
  COMPARE_SUBPAGE_MAP,
  LEGACY_COMPARE_SLUG_REDIRECTS,
} from './data/compareGuides';
import {
  OFFICIAL_DOMAIN,
  OFFICIAL_LINE_URL,
  OFFICIAL_SAME_AS_URLS,
  CANONICAL_AUTHORS,
  resolveAuthorPersonNode,
  buildGlossaryMentions,
  buildArticleCitations,
  calculateArticleWordCount,
} from './utils/knowledgeGraph';
import { getKillerPageLinksForArticle } from './utils/killerPageLinks';

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function resolveFullImageUrl(eyeCatch?: string): string {
  if (!eyeCatch) {
    return 'https://tobitashinchi-recruit.com/images/col_beginner_guide_art_1787803245812.jpg';
  }
  const clean = eyeCatch.trim();
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  const filename = clean.split('/').pop()?.split('?')[0];
  if (filename) {
    return `https://tobitashinchi-recruit.com/images/${filename}`;
  }
  return 'https://tobitashinchi-recruit.com/images/col_beginner_guide_art_1787803245812.jpg';
}

const imageDimCache = new Map<string, { width: number; height: number; mimeType: string }>();
let cachedBlogArticles: { mtimeMs: number; list: any[]; bySlug: Map<string, any> } | null = null;

function getCachedBlogArticles(): { list: any[]; bySlug: Map<string, any> } {
  try {
    const articlesFile = path.join(process.cwd(), 'data', 'blogArticles.json');
    if (!fs.existsSync(articlesFile)) {
      return { list: [], bySlug: new Map() };
    }
    const stat = fs.statSync(articlesFile);
    if (cachedBlogArticles && cachedBlogArticles.mtimeMs === stat.mtimeMs) {
      return cachedBlogArticles;
    }
    const parsed = JSON.parse(fs.readFileSync(articlesFile, 'utf-8'));
    const list = Array.isArray(parsed) ? parsed : [];
    const bySlug = new Map<string, any>();
    for (const a of list) {
      if (a && a.slug) bySlug.set(a.slug, a);
    }
    cachedBlogArticles = { mtimeMs: stat.mtimeMs, list, bySlug };
    return cachedBlogArticles;
  } catch {
    return { list: [], bySlug: new Map() };
  }
}

let cachedNoindexRedirects: { mtimeMs: number; map: Record<string, string> } | null = null;

function getCachedNoindexRedirects(): Record<string, string> {
  try {
    const file = path.join(process.cwd(), 'data', 'noindexRedirects.json');
    if (!fs.existsSync(file)) return {};
    const stat = fs.statSync(file);
    if (cachedNoindexRedirects && cachedNoindexRedirects.mtimeMs === stat.mtimeMs) {
      return cachedNoindexRedirects.map;
    }
    const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
    const map = parsed && typeof parsed === 'object' ? parsed : {};
    cachedNoindexRedirects = { mtimeMs: stat.mtimeMs, map };
    return map;
  } catch {
    return {};
  }
}

function getJpegOrImageDimensions(imgUrl: string): { width: number; height: number; mimeType: string } {
  const cached = imageDimCache.get(imgUrl);
  if (cached) return cached;
  let result = { width: 1376, height: 768, mimeType: 'image/jpeg' };
  try {
    const filename = imgUrl.split('/').pop()?.split('?')[0];
    if (filename) {
      const localPath = path.join(process.cwd(), 'public', 'images', filename);
      if (fs.existsSync(localPath)) {
        const buf = fs.readFileSync(localPath);
        if (filename.toLowerCase().endsWith('.png') && buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
          result = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), mimeType: 'image/png' };
        } else if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
          // Scan JPEG SOF0/SOF2 markers for width/height
          let offset = 2;
          while (offset + 9 < buf.length) {
            if (buf[offset] !== 0xff) { offset++; continue; }
            const marker = buf[offset + 1];
            if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
              const height = buf.readUInt16BE(offset + 5);
              const width = buf.readUInt16BE(offset + 7);
              if (width > 0 && height > 0) {
                result = { width, height, mimeType: 'image/jpeg' };
                break;
              }
            }
            if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
              offset += 2;
            } else {
              const segLen = buf.readUInt16BE(offset + 2);
              if (segLen < 2) break;
              offset += 2 + segLen;
            }
          }
        }
      }
    }
  } catch {
    // fallback above
  }
  imageDimCache.set(imgUrl, result);
  return result;
}

const DEFAULT_TITLE = '飛田新地求人・バイト【料亭直営・売上50%即日日払い】｜飛田ガールズ公式';
const DEFAULT_DESC = '大阪・飛田新地（メイン・青春・裏通り）の複数料亭直営グループ公式求人窓口「飛田ガールズ」。紹介料0円・未経験歓迎・売上50%バック（15分5,000円〜）即日全額現金日払い、雑費天引きなし・Web顔出しなし。満20歳以上・LINE無料相談受付中。';
const DEFAULT_OG_TITLE = '飛田新地求人・バイト【料亭直営・売上50%即日日払い】｜飛田ガールズ公式';
const DEFAULT_OG_DESC = '大阪・飛田新地（メイン・青春・裏通り）の複数料亭直営グループ公式求人窓口「飛田ガールズ」。紹介料0円・未経験歓迎・売上50%バック（15分5,000円〜）即日全額現金日払い、雑費天引きなし・Web顔出しなしをご案内しています。';
const DEFAULT_IMAGE = 'https://tobitashinchi-recruit.com/images/home_hero_ryotei_1795337037663.jpg';

function buildJobPostingNode(idSuffix = '#jobposting') {
  return {
    '@type': 'JobPosting',
    '@id': `${OFFICIAL_DOMAIN}/${idSuffix.replace(/^\/+/, '')}`,
    'title': '飛田新地 料亭直営スタッフ（アルバイト・未経験歓迎・即日全額日払い・自由シフト）',
    'description': '大阪・飛田新地（メイン通り・青春通り・裏通り）の料理組合加盟・料亭直営による女性向け公式求人・アルバイト募集。玄関（上がり框）でのお迎えと2階個室で15〜20分のおもてなし接客。呼び込み・清掃・時間管理は仲居さんが担当し、お酒の飲酒・連絡先交換・営業ノルマ・雑費天引きは一切ありません。報酬は売上50%バック（15分5,000円〜60分20,000円）を退勤時に即日全額現金日払い。10:00〜24:00の間で週1日・短時間・昼シフト・短期出稼ぎも相談可能。Web顔写真掲載なしの身バレ対策完備。応募資格：満20歳以上の女性（20歳未満・高校生不可）。',
    'identifier': {
      '@type': 'PropertyValue',
      'name': '飛田ガールズ公式',
      'value': 'tobitagirls-direct-recruit-2026'
    },
    'datePosted': FAQ_LAST_UPDATED_ISO,
    'validThrough': '2027-06-30T23:59:59+09:00',
    'employmentType': ['PART_TIME', 'TEMPORARY', 'OTHER'],
    'directApply': true,
    'hiringOrganization': {
      '@id': `${OFFICIAL_DOMAIN}/#organization`
    },
    'jobLocation': {
      '@type': 'Place',
      'address': {
        '@type': 'PostalAddress',
        'streetAddress': '山王3丁目',
        'addressLocality': '大阪市西成区',
        'addressRegion': '大阪府',
        'postalCode': '557-0001',
        'addressCountry': 'JP'
      }
    },
    'baseSalary': {
      '@type': 'MonetaryAmount',
      'currency': 'JPY',
      'value': {
        '@type': 'QuantitativeValue',
        'minValue': 5000,
        'maxValue': 20000,
        'unitText': 'HOUR'
      }
    }
  };
}

function buildHomeNoscript(): string {
  return `
    <header class="ssr-topbar">
      <div class="ssr-topbar-inner">
        <a href="/" class="ssr-brand">
          <img src="/favicon.png" alt="飛田ガールズ アイコン" class="ssr-logo-img" width="36" height="36" />
          <span class="ssr-brand-text">
            <strong>飛田ガールズ</strong>
            <small>飛田新地求人</small>
          </span>
        </a>
        <nav class="ssr-topnav" aria-label="主要メニュー">
          <a href="/">トップ</a>
          <a href="/#about">当店について</a>
          <a href="/#reasons">選ばれる理由</a>
          <a href="/#job">仕事内容</a>
          <a href="/#salary">お給料</a>
          <a href="/#benefits">待遇</a>
          <a href="/#workstyle">働き方</a>
          <a href="/#environment">働く環境</a>
          <a href="/#voice">女性の声</a>
          <a href="/#flow">応募の流れ</a>
          <a href="/#requirements">募集要項</a>
          <a href="/#faq-preview">よくある質問</a>
          <a href="/#recruit-guide">総合ガイド</a>
          <a href="https://lin.ee/phFZoea" target="_blank" rel="noopener noreferrer" class="ssr-nav-cta">LINEで相談</a>
        </nav>
      </div>
    </header>

    <section class="ssr-hero">
      <div class="ssr-hero-inner">
        <div class="ssr-hero-copy">
          <p class="ssr-hero-kicker">24時間受付中 ・ 店舗直営公式求人</p>
          <h1 id="hero-title" class="ssr-hero-h1">飛田新地求人なら 飛田ガールズ♡</h1>
          <p class="ssr-hero-sub">飛田ガールズ｜料亭直営の公式求人窓口</p>
          <div id="hero-description" class="ssr-hero-desc">
            <p>初めてでも安心できるよう、お仕事の内容やお給料の仕組み、働き方まで事前にわかりやすくご案内しています。</p>
            <p>料亭直営の公式求人窓口だからこそ、無理な勧誘やあいまいな説明はありません。</p>
            <p>「まずは話だけ聞いてみたい」「お店の雰囲気を見てみたい」という方も、気軽にLINEからご相談ください。</p>
          </div>
          <div class="ssr-hero-actions">
            <a href="https://lin.ee/phFZoea" target="_blank" rel="noopener noreferrer" class="ssr-btn-line">LINEで今すぐ応募・相談する</a>
            <a href="/#job" class="ssr-btn-sub">仕事内容・給料を見る</a>
          </div>
          <p class="ssr-hero-note">報酬システム：売上50%バック ／ お支払い：即日全額現金日払い ／ 勤務時間：10:00〜24:00 ／ 週1日から相談可能 ／ 満20歳以上 ／ 未経験者歓迎</p>
        </div>

        <div class="ssr-hero-visual">
          <div class="ssr-hero-card">
            <img src="/images/home_hero_ryotei_1795337037663.jpg" alt="上品で清潔感のある和風料亭イメージ（飛田ガールズ公式求人窓口）" class="ssr-hero-img" width="1376" height="768" />
          </div>
        </div>
      </div>
    </section>

    <main class="ssr-below-fold">
      <article>
        <section id="campaign">
          <h2>年末年始限定キャンペーン｜入店祝い金 一律10万円プレゼント</h2>
          <p>対象期間：2026年12月1日〜2027年1月5日まで（定員に達し次第終了）。通常の報酬（売上50%バック・即日全額現金日払い）とは別に、一律10万円の入店祝い金をご用意しています。満20歳以上の女性（未経験・経験者・移籍歓迎）が対象です。規定出勤日数あり（条件や支給タイミングの詳細は応募前にLINEにて丁寧にご案内します）。</p>
        </section>

        <section id="about">
          <h2>飛田ガールズとは？｜あなたらしく働ける場所を、一緒に見つけませんか。</h2>
          <p>飛田ガールズは、大阪・飛田新地（大阪市西成区・メイン通り／青春通り／裏通り）にある複数の料亭を運営するグループの直接採用窓口です。求人紹介業者・仲介業者・求人ポータルサイトではありません。プライバシー保護と運営配慮のためグループ名・個別店舗名は非公開とし、「飛田ガールズ」として女性一人ひとりの希望や状況に合わせて直接ご案内します。</p>
          <h3>飛田ガールズが大切にしている3つのこと</h3>
          <ul>
            <li>01｜正直で分かりやすい情報提供</li>
            <li>02｜一人ひとりに合わせたサポート</li>
            <li>03｜女性が落ち着いて働ける環境づくり</li>
          </ul>
          <p><a href="/about">運営者情報・複数料亭直営グループの体制を見る</a></p>
        </section>

        <section id="reasons">
          <h2>飛田ガールズが選ばれる6つの理由</h2>
          <p>立地の良さから、毎日の身だしなみや接客のサポートまで。飛田新地（大阪市西成区・約160店舗の料亭街）で働きたい女性が気持ちよく働ける環境づくりを大切にしています。</p>
          <ul>
            <li>01. メイン通り・青春通り・裏通りの好立地（人通りが多く活気のあるメイン通り・親しみやすく未経験も始めやすい青春通り・落ち着いて働きやすい裏通りの料亭直営）</li>
            <li>02. ベテラン仲居さんによるトータルサポート（呼び込み・身だしなみ相談・ご案内・時間管理）</li>
            <li>03. 衣装無料貸出・お店で保管（着物・ドレス・ワンピース無料、私服通勤可）</li>
            <li>04. 快適に過ごせる女性専用待機スペース（冷暖房・空気清浄機・無料Wi-Fi・充電・荷物保管）</li>
            <li>05. 清潔で落ち着いた店内環境（接客後の換気・リネン交換・衛生管理）</li>
            <li>06. プライバシーを大切にした働き方（完全源氏名・Web顔写真掲載なし・連絡先交換や営業LINEなし）</li>
          </ul>
        </section>

        <section id="job">
          <h2>仕事内容・1日の流れ</h2>
          <p>出勤からお仕度（無料貸出衣装）・玄関（上がり框）でのお迎え・2階個室でのおもてなし接客・退勤時の即日現金受け取りまでの流れをご案内します。お酒の飲酒やお客様との連絡先交換はありません。<a href="/job">仕事内容の詳細を見る</a></p>
        </section>

        <section id="salary">
          <h2>給与・報酬システム</h2>
          <p>完全歩合制（売上50％バック・即日全額現金日払い）。ロッカー代や更衣室代などの雑費天引きはありません（※収入は出勤時間帯や来店状況等により変動します）。<a href="/salary#simulator">給料システム・計算シミュレーターを見る</a></p>
          <table border="1">
            <thead>
              <tr>
                <th>コース時間</th>
                <th>女性手取り目安（雑費天引き0円）</th>
              </tr>
            </thead>
            <tbody>
              <tr><th>15分コース</th><td>5,000円</td></tr>
              <tr><th>20分コース</th><td>7,500円</td></tr>
              <tr><th>30分コース</th><td>10,000円</td></tr>
              <tr><th>45分コース</th><td>15,000円</td></tr>
              <tr><th>60分コース</th><td>20,000円</td></tr>
              <tr><th>外国人客対応手当</th><td>2,500円</td></tr>
            </tbody>
          </table>
          <h3>働き方別の収入例（3パターン）</h3>
          <ul>
            <li><strong>CASE 01｜週末・Wワーク（週2日・月8日ほど）</strong>：1日の目安 約4.5万〜5.5万円 ／ 月の収入例 約36万〜44万円</li>
            <li><strong>CASE 02｜週3〜4日・昼シフト（月14日ほど）</strong>：1日の目安 約6万〜7万円 ／ 月の収入例 約84万〜98万円</li>
            <li><strong>CASE 03｜短期集中（週5日・月20日ほど）</strong>：1日の目安 約7万〜8.5万円 ／ 月の収入例 約140万〜170万円</li>
          </ul>
        </section>

        <section id="benefits">
          <h2>待遇・福利厚生</h2>
          <ul>
            <li>01｜無料貸出衣装・店舗保管（私服通勤OK）</li>
            <li>02｜メイク・美容アドバイス</li>
            <li>03｜女性専用の控室・待機スペース（冷暖房・無料Wi-Fi完備）</li>
            <li>04｜寮・遠方からの滞在ご相談（空き状況・条件は事前確認制）</li>
            <li>05｜駅チカ立地・交通費サポート相談（条件事前案内）</li>
          </ul>
        </section>

        <section id="workstyle">
          <h2>あなたに合った働き方を見つけませんか？（8つのタイプ別ガイド）</h2>
          <ul>
            <li><a href="/compare/beginner">01｜未経験から始めたい</a></li>
            <li><a href="/compare/experienced">02｜他店・他業種から移りたい（経験者）</a></li>
            <li><a href="/compare/high-income">03｜目標額や貯金をしっかり目指したい</a></li>
            <li><a href="/compare/one-day-week">04｜週1日・土日のみで働きたい</a></li>
            <li><a href="/compare/office-worker">05｜短時間・Wワーク・会社員（OL）の副業で働きたい</a></li>
            <li><a href="/workstyle">06｜昼間の時間帯（10:00〜16:00／17:00）を中心に働きたい</a></li>
            <li><a href="/safety">07｜身バレ・プライバシーを最優先したい</a></li>
            <li><a href="/dekasegi">08｜寮・遠方からの勤務を相談したい</a></li>
            <li><a href="/compare/student">学生（20歳以上）のバイト事情</a> / <a href="/compare/housewife">主婦の昼間シフト</a></li>
          </ul>
          <p><a href="/compare">働き方・求人比較一覧</a> / <a href="/site-compare">他業種との違い比較</a></p>
        </section>

        <section id="environment">
          <h2>働く場所・設備をご紹介</h2>
          <p>店舗の外観・玄関（上がり框）・待機室・お仕度スペース・2階和室・住環境案内について。街全体で撮影禁止ルールがあるため、実際の館内は私服見学で直接ご確認いただけます。</p>
        </section>

        <section id="voice">
          <h2>実際に働く女性の声</h2>
          <ul>
            <li><strong>20代前半・未経験・週4日昼シフト（10:00〜17:00／1日の平均：約6.5万円／月の収入例：約104万円）</strong>：仲居さんが隣でサポートしてくれ、お酒や連絡先交換もなく落ち着いて働けています。</li>
            <li><strong>20代前半・お酒NG・週2〜3日学業と両立（17:00〜24:00／1日の平均：約5.5万円／月の収入例：約55万円）</strong>：無料衣装と全額日払い制度のおかげで、無理なく自分のペースで両立しています。</li>
            <li><strong>20代後半・週末中心・Wワーク（14:00〜24:00／1日の平均：約7万円／月の収入例：約45万円）</strong>：完全源氏名・私服通勤で普段の生活と切り離して週末だけのペースを続けられています。</li>
          </ul>
        </section>

        <section id="support">
          <h2>初めての方も、一人ひとりを丁寧にサポートします。</h2>
          <p>応募前の相談／未経験者への事前説明／仲居さんによるサポート／衣装・身だしなみの相談／勤務開始後の相談の5つの体制を整えています。</p>
        </section>

        <section id="flow">
          <h2>応募から体験入店・勤務開始まで</h2>
          <p>01 LINEで無料相談 → 02 ご希望・条件確認 → 03 私服で見学・面接 → 04 書類確認・お仕度 → 05 1日体験入店（全額日払い） → 06 ご納得のうえ勤務開始。</p>
        </section>

        <section id="requirements">
          <h2>飛田ガールズの募集要項</h2>
          <table border="1">
            <tbody>
              <tr><th>応募資格</th><td>満20歳以上の女性（未経験・ブランク歓迎 ※20歳未満・高校生不可）</td></tr>
              <tr><th>募集窓口</th><td>飛田ガールズ（料亭直営の公式求人窓口・直接募集）</td></tr>
              <tr><th>勤務時間</th><td>10:00〜24:00（自由出勤制・週1日〜相談可能）</td></tr>
              <tr><th>必要書類</th><td>面接時は履歴書不要・私服OK／体験入店・勤務開始時は本籍地記載の住民票原本または日本国パスポート＋顔写真付き公的身分証明書</td></tr>
              <tr><th>アクセス</th><td>Osaka Metro「動物園前駅」徒歩約5分 / JR・南海「新今宮駅」徒歩約7分 / 各線「天王寺駅・大阪阿部野橋駅」徒歩約10分</td></tr>
            </tbody>
          </table>
        </section>

        <section id="faq-preview">
          <h2>よくある質問</h2>
          <dl>
            <dt>Q. 飛田新地でバイト（アルバイト）感覚・週1日や短期でも働けますか？</dt>
            <dd>A. はい、週1日〜・週末のみ・短時間・昼シフト（10:00〜16:00／10:00〜17:00など）・短期滞在まで自由シフト制で働けます。出勤ノルマや罰金はなく、1日体験入店からスタートしてその日の報酬（売上50%バック）を退勤時に全額現金で受け取れます。</dd>
            <dt>Q. メイン通り・青春通り・裏通りなど、通りごとの違いはありますか？</dt>
            <dd>A. メイン通りは飛田新地の中心で人通りが多く活気のある雰囲気、青春通りは親しみやすく未経験の方も始めやすい雰囲気、裏通りは落ち着いた大人の空気で30代・40代の方やマイペースに働きたい方にも合いやすい特徴があります。飛田ガールズではメイン通り・青春通り・裏通りの直営料亭をご案内しており、いずれも売上50%バック・即日全額日払い・衣装無料貸出・仲居さんのサポートが共通です。</dd>
            <dt>Q. 料亭直営の公式窓口と外部スカウト・紹介サイトの違いは何ですか？</dt>
            <dd>A. 飛田新地では料理組合の規約により外部スカウトや仲介業者の利用が禁止されています。料亭直営の公式窓口「飛田ガールズ」なら紹介手数料0円・雑費天引きなしで、実際の勤務条件や報酬計算をそのままご案内します。</dd>
            <dt>Q. 未経験でも応募できますか？</dt>
            <dd>A. はい、未経験からご応募いただけます。実技講習やビデオ講習はなく、女性スタッフと仲居さんが事前説明から当日のフォローまで丁寧にサポートします。</dd>
            <dt>Q. 何歳から応募できますか？必要書類はありますか？</dt>
            <dd>A. 応募資格は満20歳以上の女性です（20歳未満・高校生不可）。面接・見学時は履歴書不要・私服OK、体験入店・勤務開始時は本籍地記載の住民票原本（発行3ヶ月以内・マイナンバー記載なし）＋顔写真付き公的身分証、または有効期限内の日本国パスポートが必要です。</dd>
            <dt>Q. 報酬はいつもらえますか？計算の仕組みは？</dt>
            <dd>A. 完全歩合制（売上50％バック）で、15分5,000円・20分7,500円・30分10,000円・45分15,000円・60分20,000円が目安です。雑費天引きやノルマはなく、退勤時にその日の分を全額現金でお渡しします。</dd>
            <dt>Q. 顔出しやネットへの写真掲載はありますか？親バレ・会社バレ対策は？</dt>
            <dd>A. WebやSNSへの顔写真掲載は一切行いません。エリア全体で撮影禁止ルールがあり、完全源氏名・私服通勤・自宅への郵便物なし・全額現金手渡し・住民税普通徴収の案内などで親バレ・会社バレに配慮しています。</dd>
            <dt>Q. 面接で落ちることはありますか？顔レベルや普通の子・ぽっちゃりでも受かりますか？</dt>
            <dd>A. モデルのような容姿でなくても、清潔感・親しみやすい笑顔・丁寧な挨拶があれば採用対象となります。在籍女性の多くは普通の大学生・OL・主婦の方々で、ぽっちゃり体型や30代の方も個別にご相談いただけます。</dd>
            <dt>Q. 飛田新地で働くのは怖い・やばい？客トラブルやシャワーなしの衛生面は大丈夫ですか？</dt>
            <dd>A. 泥酔客やマナー違反のお客様は玄関の時点で仲居さんが入店をお断りし、2階個室にも内線・防犯ブザーがあり仲居さんが廊下に常駐して見守っています。客室にシャワーはありませんが、接客前のおしぼり・アルコール清拭、キス禁止・コンドーム着用徹底、1組ごとの清掃で衛生管理を行っています。</dd>
            <dt>Q. 体入（体験入店）だけで辞めてもいいですか？住民票がないときはパスポートでも大丈夫？</dt>
            <dd>A. はい、1日だけの体入で終了しても無理な引き止めはなく当日全額現金日払いです。住民票原本をすぐ用意できない場合は、有効期限内の日本国パスポート1点で体入・勤務時の年齢確認に対応できます。</dd>
          </dl>
          <p><a href="/faq">よくある質問（全${FAQ_100_LIST.length}問）を見る</a></p>
        </section>

        <section id="consultation">
          <h2>まずはLINEで気軽に相談してみませんか？</h2>
          <p>相談のみでも歓迎・見学予約や仕事内容の確認も可能（満20歳以上・高校生不可）。LINEメッセージ受付：24時間 ／ スタッフ返信時間：10:00〜24:00。</p>
        </section>

        <section id="recruit-guide">
          <h2>飛田新地求人・バイト｜知りたい情報から探せる詳細ガイド</h2>
          <ul>
            <li><a href="/job">01｜仕事内容</a></li>
            <li><a href="/salary">02｜給料・待遇</a></li>
            <li><a href="/beginner">03｜未経験</a></li>
            <li><a href="/experienced">04｜経験者</a></li>
            <li><a href="/requirements">05｜募集要項</a></li>
            <li><a href="/flow">06｜面接・体験入店</a></li>
            <li><a href="/workstyle">07｜働き方</a></li>
            <li><a href="/shops">08｜お店選び</a></li>
            <li><a href="/dekasegi">09｜寮・出稼ぎ</a></li>
            <li><a href="/safety">10｜プライバシー対策</a></li>
            <li><a href="/faq">11｜よくある質問（全${FAQ_100_LIST.length}問）</a></li>
            <li><a href="/blog">12｜お仕事コラム（全${getCachedBlogArticles().list.filter((a) => a && a.slug && a.title && !a.seoNoindex).length}記事）</a></li>
            <li><a href="/blog/tobitashinchi-baito-parttime-complete-guide">飛田新地のバイト完全ガイド（週1日・短時間・日払い）</a></li>
            <li><a href="/blog/tobitashinchi-beginner-what-do-you-do-guide">飛田新地の未経験バイトは何する？仕事内容・1日の流れ・きつい点</a></li>
            <li><a href="/blog/tobitashinchi-baito-hourly-pay-daily-income-guide">飛田新地バイトは1日いくら稼げる？時給換算・手取り・親バレ会社バレ対策</a></li>
            <li><a href="/blog/tobitashinchi-interview-pass-face-level-guide">飛田新地の面接は落ちる？受かる基準・顔レベル・ぽっちゃりや30代のリアル</a></li>
            <li><a href="/blog/tobitashinchi-tainyu-only-items-age-guide">飛田新地の体入（体験入店）だけでもOK？持ち物・住民票なし対策・何歳から</a></li>
            <li><a href="/blog/tobitashinchi-safety-illegal-scary-trouble-truth">飛田新地で働くのは違法？怖い・やばい噂と客トラブル対策・衛生面の真実</a></li>
            <li><a href="/blog/tobitashinchi-recruit-site-recommended-direct-guide">飛田新地のおすすめ求人窓口の選び方｜口コミ・直営とスカウトの違い</a></li>
            <li><a href="/blog/tobitashinchi-main-street-vs-seishun-street-recruit-guide">メイン通り・青春通り・裏通りの違いと料亭直営求人の選び方</a></li>
            <li><a href="/blog/tobitashinchi-history-culture-ryotei-mechanism-guide">飛田新地の歴史・文化と料亭街の仕組み｜料理組合・上がり框・4つの通り解説</a></li>
            <li><a href="/blog/tobitashinchi-direct-group-vs-agency-privacy-reason">飛田ガールズとは？複数料亭の直営グループが店舗名非公開で直接募集する理由</a></li>
            <li><a href="/blog/tobitashinchi-30s-40s-uradori-transfer-complete-guide">飛田新地で30代・40代が活躍する秘訣｜裏通り・大門通りと他業種移籍ガイド</a></li>
            <li><a href="/blog/tobitashinchi-gw-golden-week-short-term-guide">ゴールデンウィーク（GW）に飛田新地で短期バイト！大型連休の稼ぎ方と事前準備</a></li>
            <li><a href="/blog/tobitashinchi-obon-summer-vacation-workstyle-guide">お盆・夏休みに飛田新地で短期・出稼ぎするメリットとスケジュール調整ガイド</a></li>
            <li><a href="/blog/tobitashinchi-spring-newlife-moving-tuition-workstyle">春の新生活・引っ越し費用・学費を飛田新地で短期準備する働き方ガイド</a></li>
            <li><a href="/blog/tobitashinchi-yearly-busy-seasons-calendar-guide">飛田新地の繁忙期・閑散期カレンダー完全版｜1年で稼ぎやすい時期とシフト戦略</a></li>
          </ul>
        </section>
      </article>
    </main>
  `;
}

function buildHomeJsonLd(): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${OFFICIAL_DOMAIN}/#website`,
        'url': `${OFFICIAL_DOMAIN}/`,
        'name': '飛田ガールズ',
        'alternateName': ['飛田ガールズ公式', 'Tobita Girls'],
        'description': '大阪・飛田新地（メイン通り・青春通り・裏通り）の料亭直営公式求人・アルバイトサイト。仕事内容・1日の流れ、15分5,000円〜の売上50%バック即日全額現金日払い、週1日・自由シフトの働き方、満20歳以上の応募条件、Web顔出しなしの身バレ対策を分かりやすく掲載。',
        'inLanguage': 'ja-JP',
        'potentialAction': {
          '@type': 'SearchAction',
          'target': {
            '@type': 'EntryPoint',
            'urlTemplate': `${OFFICIAL_DOMAIN}/blog?q={search_term_string}`
          },
          'query-input': 'required name=search_term_string'
        },
        'publisher': {
          '@id': `${OFFICIAL_DOMAIN}/#organization`
        }
      },
      {
        '@type': 'WebPage',
        '@id': `${OFFICIAL_DOMAIN}/#webpage`,
        'url': `${OFFICIAL_DOMAIN}/`,
        'name': DEFAULT_TITLE,
        'description': DEFAULT_DESC,
        'dateModified': FAQ_LAST_UPDATED_ISO,
        'inLanguage': 'ja-JP',
        'isPartOf': {
          '@id': `${OFFICIAL_DOMAIN}/#website`
        },
        'publisher': {
          '@id': `${OFFICIAL_DOMAIN}/#organization`
        },
        'primaryImageOfPage': {
          '@type': 'ImageObject',
          'url': DEFAULT_IMAGE,
          'width': 1376,
          'height': 768
        },
        'speakable': {
          '@type': 'SpeakableSpecification',
          'cssSelector': [
            '#hero-title',
            '#hero-description',
            '#about',
            '#reasons',
            '#job',
            '#salary',
            '#benefits',
            '#support',
            '#voice',
            '#requirements',
            '#faq-preview'
          ]
        }
      },
      {
        '@type': 'Organization',
        '@id': `${OFFICIAL_DOMAIN}/#organization`,
        'name': '飛田ガールズ（飛田新地・複数料亭運営グループの直接採用窓口）',
        'alternateName': ['飛田ガールズ', '飛田ガールズ公式'],
        'disambiguatingDescription': '「飛田ガールズ」は働く女性の一般呼称や求人紹介業者・求人ポータルサイトではなく、大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの公式直接採用窓口です（グループ名・個別店舗名はプライバシー保護のため非公開）。',
        'description': '大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの直接採用窓口。求人紹介業者・仲介業者・求人ポータルサイトではなく、グループ名・個別店舗名はプライバシー保護および運営配慮のため非公開とし、「飛田ガールズ」として女性を直接募集しています。',
        'url': `${OFFICIAL_DOMAIN}/`,
        'sameAs': OFFICIAL_SAME_AS_URLS,
        'publishingPrinciples': `${OFFICIAL_DOMAIN}/about`,
        'areaServed': '大阪府大阪市西成区（飛田新地・メイン通り・青春通り・裏通り）',
        'knowsAbout': [
          '飛田新地の求人・アルバイト・バイトの働き方（週1日・短時間・大学生・副業）',
          '飛田新地の未経験バイトの仕事内容・1日の流れ・仲居さんのサポート',
          '飛田新地の歴史・文化・料理組合・上がり框の仕組み',
          'メイン通り・青春通り・裏通りの料亭エリア別特徴とおすすめ求人窓口の選び方',
          '複数料亭運営グループによる直接採用（紹介業者・仲介・ポータルではない公式窓口）',
          '15分5,000円・20分7,500円・30分10,000円・60分20,000円の売上50%バック即日全額現金日払い・時給換算目安',
          '体入（体験入店）の持ち物・住民票原本または日本国パスポート確認・満20歳以上限定ルール',
          '面接の採用基準・清潔感・ぽっちゃり体型や30代40代の相談対応',
          'Web顔出しなし・親バレ会社バレ防止・住民税普通徴収・衛生管理と客トラブル安全対策',
          '地方からの短期出稼ぎ・個室寮・交通費サポートの事前確認案内'
        ],
        'address': {
          '@type': 'PostalAddress',
          'streetAddress': '山王3丁目',
          'addressLocality': '大阪市西成区',
          'addressRegion': '大阪府',
          'postalCode': '557-0001',
          'addressCountry': 'JP'
        },
        'logo': {
          '@type': 'ImageObject',
          'url': `${OFFICIAL_DOMAIN}/icon.png`,
          'width': 384,
          'height': 384
        },
        'contactPoint': {
          '@type': 'ContactPoint',
          'contactType': 'customer support',
          'url': OFFICIAL_LINE_URL,
          'availableLanguage': ['Japanese']
        }
      },
      {
        '@type': 'Place',
        '@id': `${OFFICIAL_DOMAIN}/#place`,
        'name': '飛田新地料理組合公認 料亭街',
        'address': {
          '@type': 'PostalAddress',
          'streetAddress': '山王3丁目',
          'addressLocality': '大阪市西成区',
          'addressRegion': '大阪府',
          'postalCode': '557-0001',
          'addressCountry': 'JP'
        },
        'geo': {
          '@type': 'GeoCoordinates',
          'latitude': 34.6468,
          'longitude': 135.5085
        },
        'hasMap': 'https://maps.google.com/?q=34.6468,135.5085'
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${OFFICIAL_DOMAIN}/#breadcrumb`,
        'itemListElement': [
          {
            '@type': 'ListItem',
            'position': 1,
            'name': '飛田新地求人・バイト｜飛田ガールズ公式',
            'item': `${OFFICIAL_DOMAIN}/`
          }
        ]
      },
      buildJobPostingNode('#jobposting'),
      {
        '@type': 'HowTo',
        '@id': `${OFFICIAL_DOMAIN}/#howto-apply`,
        'name': '飛田新地求人（飛田ガールズ）の応募・見学・体験入店の流れ',
        'description': 'LINE無料相談から私服での店舗見学・面接、1日体験入店（即日全額現金日払い）、お仕事スタートまでの6ステップ。',
        'step': [
          { '@type': 'HowToStep', 'position': 1, 'name': 'LINEで無料相談', 'text': '公式LINEから24時間いつでも女性スタッフへ相談できます（相談のみ・匿名OK・返信10:00〜24:00）。' },
          { '@type': 'HowToStep', 'position': 2, 'name': 'ご希望・条件の確認', 'text': '希望シフト（週1日・短時間・昼シフト等）や通り（メイン通り・青春通り・裏通り）、不安な点を事前に確認します。' },
          { '@type': 'HowToStep', 'position': 3, 'name': '私服で見学・面接', 'text': '履歴書不要・私服のままお店や女性専用控室を見学し、売上50%バックの計算方法やルールを確認します。' },
          { '@type': 'HowToStep', 'position': 4, 'name': '年齢確認・お仕度', 'text': '体験入店時は満20歳以上の年齢確認書類（住民票原本＋顔写真付き身分証または日本国パスポート）を確認後、無料貸出衣装へお仕度します。' },
          { '@type': 'HowToStep', 'position': 5, 'name': '1日体験入店（即日全額日払い）', 'text': '仲居さんのサポートのもとでお試し勤務を行い、退勤時にその日の手取り分を全額現金でお渡しします。' },
          { '@type': 'HowToStep', 'position': 6, 'name': 'ご納得のうえ勤務開始', 'text': '納得できた場合のみ自分のペースでスタートできます。合わないと感じた場合も無理な引き止めはありません。' }
        ]
      },
      {
        '@type': 'FAQPage',
        '@id': `${OFFICIAL_DOMAIN}/#faq`,
        'dateModified': FAQ_LAST_UPDATED_ISO,
        'mainEntity': [
          {
            '@type': 'Question',
            'name': '飛田新地でバイト（アルバイト）感覚・週1日や短期でも働けますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、週1日〜・週末のみ・1日短時間・昼シフト（10:00〜16:00／10:00〜17:00など）・短期滞在まで自由シフト制で働けます。出勤ノルマや罰金、ロッカー代などの雑費天引きはなく、1日体験入店からスタートしてその日の報酬（売上50%バック）を退勤時に即日全額現金で受け取れます。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地のメイン通り・青春通り・裏通りの求人にはどんな違いがありますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'メイン通りは飛田新地の中心となる通りで人通りが多く落ち着いた雰囲気が特徴、青春通りは明るく親しみやすい雰囲気で幅広いお客様が訪れる傾向、裏通りは落ち着いた大人の空気で30代・40代の方やマイペースに働きたい方にも合いやすい特徴があります。飛田ガールズではメイン通り・青春通り・裏通りの料亭直営店舗を案内しており、いずれも売上50%バック・即日全額現金日払い・衣装無料貸出・仲居さんのサポート体制が共通です。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地の求人サイトやスカウトと、料亭直営の公式窓口は何が違いますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': '飛田新地では料理組合規約により外部スカウトや仲介業者の利用が禁止されています。外部仲介を通すと紹介料や条件の食い違いが生じる恐れがありますが、料亭直営の公式窓口「飛田ガールズ」なら紹介手数料0円・雑費天引きなしで、実際の勤務条件や報酬計算をそのままご案内します。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地は未経験でも求人に応募できますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、未経験から応募できます。在籍女性の多くが夜職未経験からのスタートです。実技講習やビデオ講習はなく、接客の流れや衛生管理・身だしなみのポイントを女性スタッフと仲居さんが口頭で丁寧に事前説明しますのでご安心ください。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地の求人は何歳から応募できますか？なぜ20歳以上限定なのですか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': '応募資格は満20歳以上の女性です（20歳未満・高校生不可）。法令および飛田新地料理組合の規約により20歳未満の就労を固く禁じているため、体験入店・勤務開始時には本籍地記載の住民票原本（マイナンバー記載なし）＋顔写真付き公的身分証明書、または有効期限内の日本国パスポートによる年齢確認を行っています。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地のお給料は全額日払いですか？計算の仕組みは？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、完全歩合制（売上50%バック）で退勤時にその日の手取り分を全額現金でお渡しします。コース別の女性バック目安は15分5,000円、20分7,500円、30分10,000円、45分15,000円、60分20,000円です。ロッカー代や更衣室代などの雑費天引きはありません（※完全歩合制のため収入は出勤時間帯や来店状況により変動します）。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地の仕事内容は何ですか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': '料亭の玄関に座り、仲居さんの呼び込みに合わせて来店されたお客様を2階の個室へご案内し、15〜20分ほどおもてなし接客を行う業務です。お酒の飲酒やお客様との連絡先交換、お茶出しなどの雑用もありません。'
            }
          },
          {
            '@type': 'Question',
            'name': '身バレ対策やプライバシー保護はありますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'WebサイトやSNSへの顔写真掲載は行わず、エリア全体で写真・動画撮影を禁止しています。完全源氏名での勤務や私服通勤、住民税の普通徴収の案内などでプライバシーに配慮しています。'
            }
          },
          {
            '@type': 'Question',
            'name': '会社員（OL）や学生のWワーク・副業でも大丈夫ですか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、週末のみ・週1日・昼シフトなど自由出勤が可能です。確定申告で住民税を「普通徴収（自分で納付）」にすることで、本業の会社に副業の通知が届きにくい方法もご案内しています。'
            }
          },
          {
            '@type': 'Question',
            'name': '寮や生活支援、出稼ぎの交通費はありますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、遠方からの出稼ぎや滞在希望向けの寮案内や交通費サポートのご相談が可能です。具体的な物件条件・利用料・交通費の支給条件は時期や出発地、勤務予定により異なるため、応募・面接前にLINE等で事前確認を行っています。'
            }
          },
          {
            '@type': 'Question',
            'name': '面接や体験入店の流れを教えてください。',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'LINEでご連絡後、履歴書不要・私服で面接・見学が可能です。女性スタッフがお店の雰囲気や条件を説明し、納得いただければ1日体験入店（即日全額日払い）も可能です。'
            }
          },
          {
            '@type': 'Question',
            'name': 'ノルマや罰金・ペナルティはありますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'いいえ、指名ノルマ・同伴ノルマ・売上ペナルティや理不尽な罰金・雑費天引きはありません。'
            }
          },
          {
            '@type': 'Question',
            'name': '相談や見学だけで実際に働かなくても大丈夫ですか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、大歓迎です。無理な勧誘や強要は一切ございません。条件や雰囲気を聞いて納得できなかった場合は、その場でお断りいただいて問題ありません。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地の面接は落ちることがありますか？顔レベルや普通の子・ぽっちゃりでも受かりますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'モデルのような容姿でなくても、清潔感・親しみやすい笑顔・丁寧な挨拶があれば十分に採用対象となります。在籍女性の多くは普通の大学生・OL・主婦の方々で、ぽっちゃり体型や30代・40代の方も時期の募集枠やご希望に合わせて個別にご案内しています。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地バイトは1日いくら稼げますか？時給換算や手取りの目安は？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': '時給制ではなく接客本数に応じた完全歩合制（売上50%バック・15分5,000円〜60分20,000円・雑費天引き0円）です。たとえば6時間シフトで15分5,000円換算5本なら25,000円（時給換算約4,166円）、10本なら50,000円（時給換算約8,333円）の試算になります（※時間帯・来店状況により変動します）。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地で働くのは怖い・やばい？客トラブル対策やシャワーなしの衛生面が不安です。',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': '泥酔客やマナーの悪いお客様は玄関の時点で仲居さんが入店をお断りし、2階個室も内線・防犯ブザーと仲居さん常駐で守られています。客室にシャワーはありませんが、接客前のおしぼり・アルコール清拭、キス禁止・コンドーム着用徹底、1組ごとの清掃で衛生管理を行っています。'
            }
          },
          {
            '@type': 'Question',
            'name': '飛田新地は体入（体験入店）だけでも大丈夫ですか？住民票がないときはパスポートで代用できますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、1日だけの体入のみで終了されても無理な引き止めはなく、当日の手取り全額を退勤時に現金でお渡しします。住民票原本をすぐ用意できない場合は、有効期限内の日本国パスポート1点で体入・勤務時の年齢確認に対応できます（満20歳以上・高校生不可）。'
            }
          },
          {
            '@type': 'Question',
            'name': '親バレ・会社バレを防ぎながら大学生や副業OLとしてバイトできますか？',
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': 'はい、満20歳以上の大学生・副業OLの方も週1日・昼シフト等で両立しています。Web顔写真非掲載・自宅への郵便物なし・全額現金手渡し・衣装店舗保管に加え、確定申告時の住民税「普通徴収（自分で納付）」や大学生の扶養範囲を意識したシフト計画もご相談いただけます。'
            }
          }
        ]
      }
    ]
  }, null, 2);
}

function buildSiteCompareNoscript(): string {
  const industryRowsHtml = INDUSTRY_COMPARE_ROWS.map((row) => `
    <tr>
      <th>${escapeHtml(row.criteria)}</th>
      <td>${escapeHtml(row.tobita)}</td>
      <td>${escapeHtml(row.mensEsthe)}</td>
      <td>${escapeHtml(row.soap)}</td>
      <td>${escapeHtml(row.delihel)}</td>
      <td>${escapeHtml(row.cabaret)}</td>
    </tr>
  `).join('');

  const methodRowsHtml = APPLICATION_METHOD_ROWS.map((row) => `
    <tr>
      <th>${escapeHtml(row.criteria)}</th>
      <td><strong>[${escapeHtml(row.official.badge)}]</strong> ${escapeHtml(row.official.text)}</td>
      <td>[${escapeHtml(row.snsScout.badge)}] ${escapeHtml(row.snsScout.text)}</td>
      <td>[${escapeHtml(row.portal.badge)}] ${escapeHtml(row.portal.text)}</td>
      <td>[${escapeHtml(row.network.badge)}] ${escapeHtml(row.network.text)}</td>
    </tr>
  `).join('');

  return `
    <header>
      <p>${escapeHtml(SITE_COMPARE_SEO.eyebrow)}</p>
      <p><a href="/">トップページ</a> ／ <a href="/compare">働き方・求人比較</a> ／ <a href="/job">仕事内容・求人案内</a></p>
    </header>

    <main>
      <article>
        <h1>${escapeHtml(SITE_COMPARE_SEO.h1)}</h1>
        ${SITE_COMPARE_SEO.heroLead.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}

        <section id="industry-comparison">
          <h2>飛田新地と他業種の違いを比較</h2>
          <p>飛田新地とメンズエステ・ソープランド・デリヘル・キャバクラ・ラウンジの主な違いは、仕事内容・接客場所・1回の接客時間・報酬体系・勤務形態です。</p>
          <table border="1">
            <thead>
              <tr>
                <th>比較項目</th>
                ${INDUSTRY_COMPARE_COLUMNS.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${industryRowsHtml}
            </tbody>
          </table>
        </section>

        <section id="industry-details">
          <h2>業種ごとの仕事内容・働き方の違い</h2>
          ${INDUSTRY_DETAIL_CARDS.map((card) => `
            <div>
              <h3>${escapeHtml(card.heading)}</h3>
              <p>${escapeHtml(card.summary)}</p>
              ${card.ctaPath && card.ctaLabel ? `<p><a href="${escapeHtml(card.ctaPath)}">${escapeHtml(card.ctaLabel)}</a></p>` : ''}
            </div>
          `).join('')}
        </section>

        <section id="application-methods">
          <h2>飛田新地の求人はどこから応募する？応募方法・求人サイトを比較</h2>
          <p>公式求人サイト・SNSや個人スカウト・他社求人ポータル・紹介仲介型ネットワークの違いは、募集元の確認方法、応募窓口、報酬条件や仲介手数料の照合方法、個人情報の取り扱い方にあります。</p>
          <table border="1">
            <thead>
              <tr>
                <th>比較項目</th>
                ${APPLICATION_METHOD_COLUMNS.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${methodRowsHtml}
            </tbody>
          </table>
        </section>

        <section id="pre-apply-checklist">
          <h2>飛田新地の求人に応募する前に確認したいこと</h2>
          <ol>
            ${PRE_APPLY_CHECK_POINTS.map((pt) => `<li><strong>${escapeHtml(pt.title)}</strong>: ${escapeHtml(pt.description)}</li>`).join('')}
          </ol>
        </section>

        <section id="site-compare-faq">
          <h2>よくある質問</h2>
          <dl>
            ${SITE_COMPARE_FAQS.map((f) => `<dt>Q. ${escapeHtml(f.q)}</dt><dd>A. ${escapeHtml(f.a)}</dd>`).join('')}
          </dl>
        </section>

        <section id="related-guides">
          <h2>あわせて確認できる公式ガイド一覧</h2>
          <ul>
            ${SITE_COMPARE_INTERNAL_LINKS.map((l) => `<li><a href="${escapeHtml(l.path)}">${escapeHtml(l.label)}</a> — ${escapeHtml(l.desc)}</li>`).join('')}
          </ul>
        </section>

        <section id="site-compare-cta">
          <h2>当店で働くことを考えている方へ</h2>
          <p>仕事内容や給料、勤務条件について、応募前に確認したいことはありませんか？当店では、未経験の方も経験のある方も、仕事内容や働き方についてご相談いただけます。</p>
          <p><a href="/job">当店の求人情報を見る</a> ／ <a href="https://lin.ee/phFZoea">LINEで求人について相談する</a></p>
        </section>
      </article>
    </main>
  `;
}

function buildCompareNoscript(slug?: string): string {
  if (slug) {
    const item = COMPARE_SUBPAGE_MAP[slug];
    if (!item) {
      return `
        <header>
          <p>働き方・求人比較｜飛田ガールズ【公式】</p>
          <p><a href="/">トップページ</a> ／ <a href="/compare">働き方・求人比較一覧</a></p>
        </header>
        <main>
          <article>
            <h1>お探しのページが見つかりませんでした</h1>
            <p>指定されたURLは存在しないか移動した可能性があります。<a href="/compare">働き方・求人比較一覧</a>よりご希望の働き方をお選びください。</p>
          </article>
        </main>
      `;
    }

    const parentGroup = COMPARE_CATEGORY_GROUPS.find((g) => g.code === item.categoryCode);
    const sameGroupSiblings = COMPARE_SUBPAGES.filter(
      (s) => s.categoryCode === item.categoryCode && s.slug !== item.slug && !s.seoNoindex
    );
    const relatedSubpages = item.relatedCompareSlugs
      .map((rs) => COMPARE_SUBPAGE_MAP[rs])
      .filter((x): x is NonNullable<typeof x> => Boolean(x) && !x.seoNoindex);

    return `
      <header>
        <p>働き方・求人比較｜飛田ガールズ【公式】</p>
        <nav aria-label="パンくずリスト">
          <a href="/">トップページ</a> ＞ <a href="/compare">働き方・求人比較</a> ＞ <span>${escapeHtml(item.itemName)}</span>
        </nav>
      </header>

      <main>
        <article>
          <p>${escapeHtml(item.categoryTitle)}｜${escapeHtml(item.itemName)}</p>
          <h1>${escapeHtml(item.h1)}</h1>
          <p class="lead">${escapeHtml(item.heroLead)}</p>

          <section>
            <h2>このような女性に向けたページです</h2>
            <ul>
              ${item.targetPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
          </section>

          <section>
            <h2>知っておきたい仕事内容・働き方</h2>
            <p>${escapeHtml(item.workstyle.lead)}</p>
            <ul>
              ${item.workstyle.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
            ${item.workstyle.note ? `<p>${escapeHtml(item.workstyle.note)}</p>` : ''}
          </section>

          <section>
            <h2>給料・報酬・勤務条件</h2>
            <p>${escapeHtml(item.salaryConditions.lead)}</p>
            <dl>
              ${item.salaryConditions.rows.map((row) => `<dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd>`).join('')}
            </dl>
            ${item.salaryConditions.formulaExample ? `<p><strong>計算の目安（例）:</strong> ${escapeHtml(item.salaryConditions.formulaExample)}</p>` : ''}
            <p>${escapeHtml(item.salaryConditions.disclaimer)}</p>
          </section>

          <section>
            <h2>応募前に確認しておきたいこと</h2>
            <ol>
              ${item.preCheckPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ol>
          </section>

          <section>
            <h2>よくある質問</h2>
            <dl>
              ${item.faqs.map((f) => `<dt>Q. ${escapeHtml(f.q)}</dt><dd>A. ${escapeHtml(f.a)}</dd>`).join('')}
            </dl>
          </section>

          <section>
            <h2>関連ページ</h2>
            ${relatedSubpages.length > 0 ? `
              <ul>
                ${relatedSubpages.map((rel) => `<li><a href="/compare/${escapeHtml(rel.slug)}">${escapeHtml(rel.itemName)}</a> — ${escapeHtml(rel.cardDescription)}</li>`).join('')}
              </ul>
            ` : ''}
            ${item.relatedSitePaths.length > 0 ? `
              <ul>
                ${item.relatedSitePaths.map((guide) => `<li><a href="${escapeHtml(guide.path)}">${escapeHtml(guide.label)}</a> — ${escapeHtml(guide.desc)}</li>`).join('')}
              </ul>
            ` : ''}
            ${sameGroupSiblings.length > 0 ? `
              <h3>同じカテゴリー（${escapeHtml(parentGroup?.title || item.categoryTitle)}）の働き方</h3>
              <ul>
                ${sameGroupSiblings.map((sib) => `<li><a href="/compare/${escapeHtml(sib.slug)}">${escapeHtml(sib.itemName)}：${escapeHtml(sib.cardDescription)}</a></li>`).join('')}
              </ul>
            ` : ''}
            <p><a href="/compare">働き方・求人比較トップへ戻る</a> ／ <a href="/faq">よくある質問を見る</a> ／ <a href="/site-compare">飛田新地求人サイト徹底比較を見る</a></p>
          </section>

          <section>
            <h2>${escapeHtml(COMPARE_LINE_CTA.heading)}</h2>
            <p>${escapeHtml(COMPARE_LINE_CTA.description)}</p>
            <p><a href="${OFFICIAL_LINE_URL}">${escapeHtml(COMPARE_LINE_CTA.buttonLabel)}</a></p>
            <p>${escapeHtml(COMPARE_LINE_CTA.footnote)}</p>
          </section>
        </article>
      </main>
    `;
  }

  // Parent page: /compare
  return `
    <header>
      <p>働き方・求人比較｜飛田ガールズ【公式】</p>
      <p><a href="/">トップページ</a> ／ <a href="/site-compare">他業種・応募方法比較</a> ／ <a href="/faq">よくある質問</a></p>
    </header>

    <main>
      <article>
        <section id="compare-hero">
          <h1>${escapeHtml(COMPARE_PARENT_COPY.h1)}</h1>
          <p class="lead">${escapeHtml(COMPARE_PARENT_COPY.introLine1)}</p>
          <p>${escapeHtml(COMPARE_PARENT_COPY.introLine2)}</p>
          <p><strong>${escapeHtml(COMPARE_PARENT_COPY.keywords)}</strong></p>
          <p><a href="#categories-directory">${escapeHtml(COMPARE_PARENT_COPY.ctaLabel)}</a></p>
        </section>

        <section id="categories-directory">
          <h2>5つのカテゴリー・働き方・条件別から探す</h2>
          ${COMPARE_CATEGORY_GROUPS.map((group) => {
            const items = group.slugs
              .map((s) => COMPARE_SUBPAGE_MAP[s])
              .filter((it): it is NonNullable<typeof it> => Boolean(it));
            return `
            <section id="${escapeHtml(group.id)}">
              <h3>${escapeHtml(group.title)}</h3>
              <p>${escapeHtml(group.description)}</p>
              <ul>
                ${items.map((item) => `
                  <li>
                    <a href="/compare/${escapeHtml(item.slug)}"><strong>${escapeHtml(item.itemName)}</strong></a> — ${escapeHtml(item.cardDescription)}
                  </li>
                `).join('')}
              </ul>
            </section>
          `;
          }).join('')}
        </section>

        <section>
          <h2>他業種や応募方法の違いを比較したい方へ</h2>
          <p>飛田新地とソープ・デリヘル・キャバクラなどの他業種との違いや、料亭直営公式窓口とスカウト・他求人サイトの違いを確認できます。</p>
          <p><a href="/site-compare">他業種・応募方法の比較を見る</a> ／ <a href="/faq">よくある質問を見る</a></p>
        </section>

        <section>
          <h2>${escapeHtml(COMPARE_LINE_CTA.heading)}</h2>
          <p>${escapeHtml(COMPARE_LINE_CTA.description)}</p>
          <p><a href="${OFFICIAL_LINE_URL}">${escapeHtml(COMPARE_LINE_CTA.buttonLabel)}</a></p>
          <p>${escapeHtml(COMPARE_LINE_CTA.footnote)}</p>
        </section>
      </article>
    </main>
  `;
}

function buildFaqNoscript(categorySlug?: string): string {
  const resolvedId = resolveFaq12Category(categorySlug);
  const cat = resolvedId ? FAQ_12_CATEGORIES.find(c => c.id === resolvedId) : undefined;

  if (cat) {
    const items = FAQ_100_LIST.filter(item => item.category12 === cat.id);
    const faqsHtml = items.map(item => `
      <dt>Q. ${escapeHtml(item.question)}</dt>
      <dd>A. ${escapeHtml(item.answer)}</dd>
    `).join('');

    const otherCatsHtml = FAQ_12_CATEGORIES.filter(c => c.id !== cat.id).map(c => `
      <li><a href="/faq/${c.slug}"><strong>${escapeHtml(c.number)}. ${escapeHtml(c.label)}</strong>（${escapeHtml(c.description)}）</a></li>
    `).join('');

    return `
      <header>
        <p>【${escapeHtml(cat.label)}】飛田新地のよくある質問（全${items.length}問）｜飛田ガールズ</p>
        <p><a href="/">トップページ（飛田ガールズ）</a> ／ 更新日：${escapeHtml(FAQ_LAST_UPDATED)} ／ 24時間LINE相談受付中</p>
      </header>
      <main>
        <article>
          <h1 id="faq-hero-heading">${escapeHtml(cat.seoHeading)}（全${items.length}問）</h1>
          <p id="faq-hero-lead" class="lead">${escapeHtml(cat.description)}。飛田新地料理組合加盟料亭の直営採用窓口スタッフが事実に基づき回答しています。</p>
          <section>
            <h2 id="faq-essential-heading">${escapeHtml(cat.seoHeading)}</h2>
            <dl>
              ${faqsHtml}
            </dl>
            <p><a href="${escapeHtml(cat.relatedUrl)}">${escapeHtml(cat.relatedLabel)}</a></p>
          </section>
          <section>
            <h2>その他のカテゴリー別質問一覧</h2>
            <ul>
              <li><a href="/faq">すべての質問（全${FAQ_100_LIST.length}問・12カテゴリー）を見る</a></li>
              ${otherCatsHtml}
            </ul>
          </section>
          <section>
            <h2>運営者情報・LINE相談窓口</h2>
            <p>運営：飛田ガールズ（飛田新地料理組合加盟料亭 直営公式採用窓口）／ 大阪府大阪市西成区山王 ／ 最終確認日：${escapeHtml(FAQ_LAST_UPDATED)}</p>
          </section>
        </article>
      </main>
    `;
  }

  // General FAQ page (/faq) - output all 12 categories and all 119 Q&As for full crawler/LLM visibility
  const categorySectionsHtml = FAQ_12_CATEGORIES.map(c => {
    const items = FAQ_100_LIST.filter(item => item.category12 === c.id);
    const itemsHtml = items.map(it => `
      <dt>Q. ${escapeHtml(it.question)}</dt>
      <dd>A. ${escapeHtml(it.answer)}</dd>
    `).join('');

    return `
      <section>
        <h2>${escapeHtml(c.number)}. ${escapeHtml(c.seoHeading)}（全${items.length}問）</h2>
        <p>${escapeHtml(c.description)} <a href="${escapeHtml(c.relatedUrl)}">${escapeHtml(c.relatedLabel)}</a></p>
        <dl>
          ${itemsHtml}
        </dl>
      </section>
    `;
  }).join('');

  return `
    <header>
      <p>飛田新地のよくある質問｜仕事内容・給料・応募条件をQ&amp;Aで解説｜飛田ガールズ</p>
      <p><a href="/">トップページ（飛田ガールズ）</a> ／ 全${FAQ_100_LIST.length}問・12カテゴリー整理 ／ 最終更新日：${escapeHtml(FAQ_LAST_UPDATED)}</p>
    </header>
    <main>
      <article>
        <h1 id="faq-hero-heading">飛田新地の疑問を、ここですべて解決。（全${FAQ_100_LIST.length}問）</h1>
        <p id="faq-hero-lead" class="lead">求人・応募条件・仕事内容・給料・働き方・身バレ対策まで。飛田新地で働く前に知っておきたい疑問をQ&amp;A形式で分かりやすくまとめました。</p>
        <section>
          <h2 id="faq-essential-heading">12カテゴリー一覧</h2>
          <ul>
            ${FAQ_12_CATEGORIES.map(c => `<li><a href="/faq/${c.slug}"><strong>${escapeHtml(c.number)}. ${escapeHtml(c.label)}</strong>：${escapeHtml(c.description)}</a></li>`).join('')}
          </ul>
        </section>
        ${categorySectionsHtml}
        <section>
          <h2>あわせて確認したい関連ガイド</h2>
          <ul>
            <li><a href="/job">仕事内容</a> / <a href="/salary">給料・待遇</a> / <a href="/beginner">未経験者向け</a> / <a href="/experienced">経験者・移籍</a></li>
            <li><a href="/requirements">応募資格・年齢</a> / <a href="/flow">面接・体験入店の流れ</a> / <a href="/workstyle">働き方・シフト</a> / <a href="/shops">お店選び</a></li>
            <li><a href="/dekasegi">寮・出稼ぎ</a> / <a href="/safety">身バレ・安全対策</a> / <a href="/about">飛田ガールズについて</a></li>
          </ul>
        </section>
        <section>
          <h2>運営者情報・更新日</h2>
          <p>運営：飛田ガールズ（飛田新地料理組合加盟料亭 直営公式採用窓口）／ 責任者：女性サポート統括担当 さくら・採用マネージャー 木村 ／ 所在地：大阪府大阪市西成区山王 ／ 最終確認日：${escapeHtml(FAQ_LAST_UPDATED)}</p>
        </section>
      </article>
    </main>
  `;
}

function buildGlossaryNoscript(): string {
  const termsHtml = GLOSSARY_TERMS.map(t => `
    <article id="${escapeHtml(t.id)}">
      <h3>${escapeHtml(t.term)}（${escapeHtml(t.reading)}）</h3>
      <p><strong>【概要】</strong> ${escapeHtml(t.summary)}</p>
      <p><strong>【解説】</strong> ${escapeHtml(t.detail)}</p>
      <p><strong>【求職者への安心アドバイス】</strong> ${escapeHtml(t.forJobSeekers)}</p>
    </article>
  `).join('\n');

  return `
    <header>
      <p>飛田新地 用語集・用語辞典｜上がり框・仲居・通り別解説｜飛田ガールズ</p>
      <p><a href="/">トップページ（飛田ガールズ）</a> ／ 料亭直営公式採用ポータル</p>
    </header>
    <main>
      <article>
        <h1 id="glossary-hero-heading">飛田新地 用語集・用語辞典（専門用語・ルール・システム解説）</h1>
        <p id="glossary-lead" class="lead">飛田新地で働きたい女性のための公式用語集です。上がり框（あがりかまち）、仲居さん、清拭（シャワーなしルール）、メイン通り・青春通り・裏通りの違い、売上50%即日全額日払いシステムなど、知っておきたい専門用語とルールを分かりやすく解説しています。</p>

        <section>
          <h2>収録用語一覧（50音・カテゴリ順）</h2>
          <div id="glossary-terms-list">
            ${termsHtml}
          </div>
        </section>

        <section>
          <h2>料亭直営窓口（飛田ガールズ）へのご相談</h2>
          <p>疑問や不安な点がございましたら、24時間365日受付の公式LINEより女性スタッフへお気軽にお問い合わせください。</p>
        </section>
      </article>
    </main>
  `;
}

function buildAboutNoscript(): string {
  return `
    <header>
      <p>飛田ガールズについて｜運営者情報・複数料亭直営グループの採用体制【公式】</p>
      <p><a href="/">トップページ（飛田ガールズ）</a> ／ 24時間受付中・相談無料・完全秘密厳守</p>
    </header>
    <main>
      <article>
        <h1>飛田ガールズについて｜運営者情報・複数料亭直営グループの採用体制【公式】</h1>
        <p class="lead">大阪・飛田新地（メイン通り・青春通り・裏通り）で複数の料亭を運営するグループの直接採用窓口「飛田ガールズ」の運営形態、グループ名・個別店舗名を非公開とする理由、女性スタッフのサポート方針、情報発信・編集ポリシーをご紹介します。</p>

        <section>
          <h2>運営形態と特徴</h2>
          <table border="1">
            <tbody>
              <tr><th>運営形態</th><td><strong>複数料亭を運営するグループの直接採用窓口</strong>（求人紹介業者・仲介業者・求人ポータルサイトではありません）</td></tr>
              <tr><th>ご案内エリア</th><td><strong>メイン通り・青春通り・裏通り</strong>（ご希望の雰囲気や年齢・シフトに合わせて直営店舗をご案内）</td></tr>
              <tr><th>給与還元率</th><td><strong>完全歩合制・売上50%バック</strong>（退勤時に即日全額現金日払い手渡し・雑費天引きゼロ）</td></tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2>女性ファーストを貫く3つの運営理念</h2>
          <h3>1. 徹底したプライバシー保護・写真掲載ゼロ</h3>
          <p>飛田新地は街全体で一般人の撮影が固く禁止されています。当グループの直営店舗ではインターネット上・SNSへの顔写真掲載は一切行いません。勤務は完全源氏名、身分証の管理も厳格で、昼職OLの副業向けに住民税の普通徴収手続きもしっかり案内いたします。</p>

          <h3>2. ノルマ・罰金・上下関係なしの自由な働き方</h3>
          <p>指名争いや同伴・アフター、営業LINEの送信などは一切不要です。お酒を飲む必要も一切ありません。週1日から、短時間から、あなたのライフスタイルに合わせた完全自由出勤制を採用しています。</p>

          <h3>3. 女性スタッフ常駐による手厚いメンタルケア</h3>
          <p>現場サポート歴8年の女性スタッフが常駐しており、お仕事の疑問やお客さま対応のコツ、プライベートの悩みまで親身に相談に乗ります。困ったときはスタッフが即座に駆けつける万全のバックアップ体制です。</p>
        </section>

        <section>
          <h2>運営形態・店舗名非公開の理由・情報発信ポリシー</h2>
          <table border="1">
            <tbody>
              <tr><th>サイト名</th><td>飛田ガールズ（大阪・飛田新地の複数料亭運営グループ 直接採用窓口）</td></tr>
              <tr><th>事業形態</th><td>飛田新地にある複数の料亭を運営するグループによる直接募集（求人紹介業者・仲介業者・スカウト・ポータルサイトではありません）</td></tr>
              <tr><th>店舗名非公開の理由</th><td>在籍女性のプライバシー保護および運営・防犯上の配慮から、Web上ではグループ名・個別店舗名を非公開とし「飛田ガールズ」として募集しています</td></tr>
              <tr><th>監修・編集体制</th><td>女性サポート統括担当 さくら（サポート歴8年） / 採用マネージャー 木村（管理歴12年） / 元キャストスタッフ</td></tr>
              <tr><th>最終情報確認日</th><td>2026年12月8日</td></tr>
              <tr><th>所在地</th><td>大阪府大阪市西成区山王エリア（飛田新地 メイン通り・青春通り・裏通り）</td></tr>
              <tr><th>お問い合わせ</th><td>公式LINE窓口（24時間受付中・年中無休）</td></tr>
              <tr><th>応募資格</th><td>満20歳以上の女性（未経験歓迎 ※20歳未満・高校生不可）</td></tr>
              <tr><th>給与体系</th><td>完全歩合制・売上50%バック即日全額現金日払い（雑費天引きゼロ）</td></tr>
            </tbody>
          </table>
        </section>
      </article>
    </main>
  `;
}

function buildBlogIndexNoscript(articles: any[] = []): string {
  const ORDERED_CATEGORIES: { id: string; label: string }[] = [
    { id: 'voice', label: '女性体験談' },
    { id: 'beginner', label: '未経験・初めて' },
    { id: 'experienced', label: '経験者・移籍' },
    { id: 'job', label: '仕事内容・1日の流れ' },
    { id: 'salary', label: '給料・報酬' },
    { id: 'benefits', label: '待遇・設備' },
    { id: 'workstyle', label: '勤務時間・シフト' },
    { id: 'criteria', label: '採用基準' },
    { id: 'interview', label: '応募・面接・体験入店' },
    { id: 'access', label: '通勤・アクセス' },
    { id: 'privacy', label: '身バレ・プライバシー' },
    { id: 'safety', label: '安全・トラブル対策' },
    { id: 'shops', label: 'お店選び' },
    { id: 'support', label: 'サポート体制' },
    { id: 'dorm', label: '寮・出稼ぎ' },
    { id: 'technique', label: 'テクニック' },
    { id: 'repeat', label: 'リピート・指名率UP' },
    { id: 'beauty', label: '美容・身だしなみ' },
    { id: 'quit', label: '退店・辞め方' },
    { id: 'faq', label: 'よくある質問' },
    { id: 'relationships', label: '人間関係・職場環境' },
  ];

  const validArticles = articles
    .filter((a: any) => a && a.slug && a.title && !a.seoNoindex)
    .sort((a: any, b: any) => {
      const dateA = Date.parse(String(a.publishedAt || '').replace(/\./g, '-')) || 0;
      const dateB = Date.parse(String(b.publishedAt || '').replace(/\./g, '-')) || 0;
      if (dateB !== dateA) return dateB - dateA;
      return (parseInt(String(b.id || ''), 10) || 0) - (parseInt(String(a.id || ''), 10) || 0);
    });

  const byCategory = new Map<string, { label: string; items: any[] }>();
  for (const cat of ORDERED_CATEGORIES) {
    byCategory.set(cat.id, { label: cat.label, items: [] });
  }
  for (const a of validArticles) {
    const key = a.category || 'faq';
    const label = a.categoryLabel || 'よくある質問';
    if (!byCategory.has(key)) {
      byCategory.set(key, { label, items: [] });
    }
    byCategory.get(key)!.items.push(a);
  }

  const categorySections = Array.from(byCategory.entries())
    .filter(([, group]) => group.items.length > 0)
    .map(([key, group]) => {
      const itemsHtml = group.items
        .map(
          (a: any) => `
    <li>
      <h3><a href="/blog/${escapeHtml(a.slug)}">${escapeHtml(a.title)}</a></h3>
      <p>${escapeHtml(a.summary || '')}</p>
    </li>`
        )
        .join('');
      return `
        <section id="blog-category-${escapeHtml(key)}">
          <h2>${escapeHtml(group.label)}（全${group.items.length}記事）</h2>
          <ul>${itemsHtml}</ul>
        </section>`;
    })
    .join('');

  return `
    <header class="ssr-topbar">
      <div class="ssr-topbar-inner">
        <a href="/" class="ssr-brand">
          <img src="/favicon.png" alt="飛田ガールズ アイコン" class="ssr-logo-img" width="36" height="36" />
          <span class="ssr-brand-text">
            <strong>飛田ガールズ</strong>
            <small>飛田新地求人</small>
          </span>
        </a>
        <nav class="ssr-topnav" aria-label="主要メニュー">
          <a href="/">トップ</a>
          <a href="/requirements">募集要項</a>
          <a href="/faq">よくある質問</a>
          <a href="/blog">お仕事コラム</a>
        </nav>
      </div>
    </header>
    <main class="ssr-below-fold">
      <article>
        <h1>飛田新地のお仕事コラム</h1>
        <p class="lead">働く前に知りたいことも、働き始めてから役立つことも。飛田新地でのお仕事を考えている女性に向けて、仕事内容・給料・待遇・採用基準・未経験からの始め方・面接や体験入店・寮生活・身バレ対策など、気になる情報を分かりやすくまとめています。初めての方も、経験のある方も、自分に合った記事からご覧ください。</p>
        ${categorySections}
        <section id="blog-recruit-cta">
          <h2>飛田新地でのお仕事を検討している方へ</h2>
          <p>仕事内容や給料、待遇、採用基準、面接の流れなどを確認したい方は、飛田ガールズの募集要項もあわせてご覧ください。初めての方も、気になることがあれば応募前にお問い合わせいただけます。</p>
          <p><a href="/requirements">募集要項を見る</a> ／ <a href="${OFFICIAL_LINE_URL}">LINEで相談・お問い合わせ</a></p>
        </section>
      </article>
    </main>
  `;
}

function renderSsrInlineText(text: string): string {
  const escaped = escapeHtml(text).replace(/\n/g, '<br />');
  return escaped.replace(/\[([^\]]+)\]\((\/[a-zA-Z0-9/_#-]+)\)/g, '<a href="$2">$1</a>');
}

const BLOG_CATEGORY_PILLAR_MAP: Record<string, { path: string; label: string }> = {
  beginner: { path: '/beginner', label: '飛田新地 未経験バイト完全ガイド' },
  job: { path: '/job', label: '飛田新地の仕事内容・1日の流れガイド' },
  salary: { path: '/salary', label: '飛田新地の給料・日払い・時給換算ガイド' },
  interview: { path: '/flow', label: '飛田新地の面接・体験入店（体入）ガイド' },
  workstyle: { path: '/workstyle', label: '飛田新地のバイト・週1日・昼シフトガイド' },
  shops: { path: '/shops', label: '飛田新地メイン通り・青春通りの求人比較' },
  dorm: { path: '/dekasegi', label: '飛田新地の寮・短期出稼ぎガイド' },
  privacy: { path: '/safety', label: '飛田新地の身バレ（親バレ・会社バレ）対策ガイド' },
  safety: { path: '/safety', label: '飛田新地の安全・衛生・ルール解説ガイド' },
  experienced: { path: '/experienced', label: '経験者・他店からの移籍ガイド' },
  requirements: { path: '/requirements', label: '飛田新地の募集要項・採用基準・必要書類' },
  technique: { path: '/beginner', label: '飛田新地 未経験・接客サポートガイド' },
  beauty: { path: '/beginner', label: '飛田新地 未経験・身だしなみガイド' },
  support: { path: '/beginner', label: '飛田新地 女性サポート体制ガイド' },
  relationships: { path: '/shops', label: '飛田新地のお店選び・直営店の特徴' },
  access: { path: '/requirements', label: '飛田新地のアクセス・募集要項ガイド' },
  quit: { path: '/safety', label: '飛田新地の安心ルール・退店・安全ガイド' },
};

function buildBlogArticleNoscript(article: any, allArticles: any[] = []): string {
  let bodyText = '';
  if (Array.isArray(article.content)) {
    article.content.forEach((block: any) => {
      if (block.type === 'h2') bodyText += `<h2>${escapeHtml(block.text)}</h2>`;
      else if (block.type === 'h3') bodyText += `<h3>${escapeHtml(block.text)}</h3>`;
      else if (block.type === 'p') bodyText += `<p>${renderSsrInlineText(block.text)}</p>`;
      else if (block.type === 'list' && Array.isArray(block.items)) {
        bodyText += `<ul>${block.items.map((it: string) => `<li>${renderSsrInlineText(it)}</li>`).join('')}</ul>`;
      } else if (block.type === 'qna' && block.question) {
        bodyText += `<section><h3>Q. ${escapeHtml(block.question)}</h3><p>A. ${renderSsrInlineText(block.answer || block.text || '')}</p></section>`;
      }
    });
  }

  const eyeCatchUrl = resolveFullImageUrl(article.eyeCatch);
  const pillar = BLOG_CATEGORY_PILLAR_MAP[article.category] || { path: '/beginner', label: '飛田新地 未経験バイト完全ガイド' };
  const indexablePool = allArticles.filter((a: any) => a && a.slug && a.slug !== article.slug && !a.seoNoindex);
  const sameCat = indexablePool.filter((a: any) => a.category === article.category).slice(0, 5);
  const relatedList = sameCat.length >= 3
    ? sameCat
    : [...sameCat, ...indexablePool.filter((a: any) => !sameCat.some((s: any) => s.slug === a.slug))].slice(0, 5);
  const relatedLinksHtml = relatedList
    .map((r: any) => `<li><a href="/blog/${escapeHtml(r.slug)}">${escapeHtml(r.title)}</a></li>`)
    .join('');

  const killerLinksHtml = getKillerPageLinksForArticle(article.category, article.tags, article.title)
    .map((g) => `<li><a href="${g.path}">${escapeHtml(g.title)}</a>（${escapeHtml(g.description)}）</li>`)
    .join('');

  return `
    <header class="ssr-topbar">
      <div class="ssr-topbar-inner">
        <a href="/" class="ssr-brand">
          <img src="/favicon.png" alt="飛田ガールズ アイコン" class="ssr-logo-img" width="36" height="36" />
          <span class="ssr-brand-text">
            <strong>飛田ガールズ</strong>
            <small>Tobita Girls・料亭直営求人</small>
          </span>
        </a>
        <nav class="ssr-topnav" aria-label="主要メニュー">
          <a href="/">求人トップ</a>
          <a href="/beginner">未経験ガイド</a>
          <a href="/salary">給料・日払い</a>
          <a href="/blog">コラム一覧</a>
          <a href="/faq">よくある質問</a>
        </nav>
      </div>
    </header>
    <main class="ssr-below-fold ssr-blog-shell">
      <article>
        <nav aria-label="パンくずリスト"><a href="/">飛田新地求人トップ</a> ＞ <a href="/blog">お仕事コラム</a> ＞ <span>${escapeHtml(article.categoryLabel || '解説記事')}</span></nav>
        <div class="ssr-blog-eyecatch">
          <img src="${escapeHtml(eyeCatchUrl)}" alt="${escapeHtml(article.title)}" class="ssr-blog-img" width="768" height="288" />
        </div>
        <p class="meta">公開日: ${escapeHtml(article.publishedAt || '2026.07.01')} | 執筆: ${escapeHtml(article.author?.name || 'さくら')}（${escapeHtml(article.author?.role || '女性サポートスタッフ')}）</p>
        <h1>${escapeHtml(article.title)}</h1>
        <p class="summary ai-direct-summary">${escapeHtml(article.summary || '')}</p>
        ${bodyText}
        <section>
          <h2>あわせて確認したい飛田ガールズ公式ガイド</h2>
          <ul>
            ${killerLinksHtml}
            <li><a href="/">飛田新地求人トップ（飛田ガールズ公式）</a></li>
          </ul>
        </section>
        <section>
          <h2>関連するお仕事コラム・比較ガイド</h2>
          <ul>
            <li><a href="${pillar.path}">${escapeHtml(pillar.label)}</a></li>
            <li><a href="/faq">飛田新地のよくある質問（全${FAQ_100_LIST.length}問）</a></li>
            <li><a href="/compare">働き方・条件別の応募ガイド一覧</a></li>
            ${relatedLinksHtml}
          </ul>
        </section>
        <section>
          <h2>飛田新地 料亭直営採用の募集要項</h2>
          <table border="1">
            <tbody>
              <tr><th>給与</th><td>完全歩合制・売上50%バック（即日全額日払い手渡し・雑費天引きなし）</td></tr>
              <tr><th>勤務時間</th><td>選べる5大勤務シフト（10:00〜17:00 / 10:00〜16:00 / 17:00〜24:00 / 14:00〜24:00 / 12:00〜24:00・週1日〜OK）</td></tr>
              <tr><th>応募資格</th><td>20歳以上の女性（未経験歓迎・経験不問 ※料理組合規約により20歳未満不可）</td></tr>
              <tr><th>待遇</th><td>衣装無料貸出・WEB顔写真非掲載・プライバシー配慮（※寮・交通費条件は事前確認）</td></tr>
            </tbody>
          </table>
        </section>
      </article>
    </main>
  `;
}

function buildTopicNoscript(topic: string): string {
  const clusterKey = topic === 'interview' ? 'flow' : topic === 'dekasegi' ? 'dorm' : topic;
  const cluster = TOPIC_CLUSTERS[clusterKey];

  if (!cluster) {
    return `
      <header><p>飛田ガールズ【公式】専門解説ガイド</p></header>
      <main><article><h1>飛田新地のお仕事ガイド【${escapeHtml(topic)}】</h1><p class="lead">飛田新地料亭直営公式採用窓口の解説ページです。</p></article></main>
    `;
  }

  const statsHtml = cluster.stats.map(s => `
    <tr>
      <th>${escapeHtml(s.label)}</th>
      <td><strong>${escapeHtml(s.value)}</strong>（${escapeHtml(s.desc)}）</td>
    </tr>
  `).join('');

  const keyPointsHtml = cluster.keyPoints.map(p => `<li>${escapeHtml(p)}</li>`).join('');

  const sectionsHtml = cluster.sections.map(sec => {
    let secContent = `<section><h2>${escapeHtml(sec.title)}</h2><p>${escapeHtml(sec.description)}</p>`;
    if (sec.points && sec.points.length > 0) {
      secContent += `<ul>${sec.points.map(pt => `<li>${escapeHtml(pt)}</li>`).join('')}</ul>`;
    }
    if (sec.table) {
      secContent += `<table border="1"><thead><tr>${sec.table.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>`;
      secContent += sec.table.rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('');
      secContent += `</tbody></table>`;
    }
    if (sec.callout) {
      secContent += `<blockquote><strong>${escapeHtml(sec.callout.title)}</strong>: ${escapeHtml(sec.callout.text)}</blockquote>`;
    }
    secContent += `</section>`;
    return secContent;
  }).join('');

  const faqsHtml = (cluster.faqs || []).map(f => `
    <dt>Q. ${escapeHtml(f.q)}</dt>
    <dd>A. ${escapeHtml(f.a)}</dd>
  `).join('');

  const relatedHtml = (cluster.relatedTopicIds || []).map(rId => {
    const rel = TOPIC_CLUSTERS[rId];
    if (!rel) return '';
    return `<li><a href="${rel.path}">${escapeHtml(rel.title)}（${escapeHtml(rel.seoTitle)}）</a></li>`;
  }).filter(Boolean).join('');

  let featuredArticlesHtml = '';
  if (Array.isArray(cluster.featuredArticleSlugs) && cluster.featuredArticleSlugs.length > 0) {
    const { bySlug } = getCachedBlogArticles();
    featuredArticlesHtml = cluster.featuredArticleSlugs
      .map((slug: string) => bySlug.get(slug))
      .filter((a: any) => a && !a.seoNoindex)
      .map((a: any) => `<li><a href="/blog/${escapeHtml(a.slug)}">${escapeHtml(a.title)}</a></li>`)
      .join('');
  }

  return `
    <header>
      <p>飛田ガールズ【公式】専門解説ガイド</p>
      <p><a href="/">トップページ（飛田ガールズ）</a> ／ 24時間受付中・相談無料・完全秘密厳守</p>
    </header>

    <main>
      <article>
        <h1>${escapeHtml(cluster.seoTitle)}</h1>
        <p class="lead">${escapeHtml(cluster.tagline)}。${escapeHtml(cluster.metaDescription)}</p>

        <section id="points-section">
          <h2>【要点・結論】${escapeHtml(cluster.title)}の概要</h2>
          <p><strong>${escapeHtml(cluster.llmDirectAnswer)}</strong></p>
          <ul>${keyPointsHtml}</ul>
        </section>

        <section>
          <h2>主要条件・データハイライト</h2>
          <table border="1">
            <tbody>
              ${statsHtml}
            </tbody>
          </table>
        </section>

        <section id="details-section">
          <h2>詳しい解説</h2>
          <p>${escapeHtml(cluster.overview)}</p>
          ${sectionsHtml}
        </section>

        ${faqsHtml ? `
        <section id="faq-section">
          <h2>よくある質問（FAQ）</h2>
          <dl>${faqsHtml}</dl>
        </section>
        ` : ''}

        ${featuredArticlesHtml ? `
        <section>
          <h2>このテーマのおすすめ詳細コラム</h2>
          <ul>${featuredArticlesHtml}</ul>
        </section>
        ` : ''}

        ${relatedHtml ? `
        <section>
          <h2>関連テーマ・お役立ちガイド</h2>
          <ul>${relatedHtml}</ul>
        </section>
        ` : ''}

        <section>
          <h2>料亭直営公式採用窓口（飛田ガールズ）</h2>
          <p>24時間365日、専任の女性サポートスタッフが公式LINEで質問やご相談を受付中です。無理な勧誘や引き止めは一切ありませんので、お気軽にお問い合わせください。</p>
        </section>
      </article>
    </main>
  `;
}

export function getNoindexArticleRedirectPath(category?: string): string {
  switch (category) {
    case 'salary':
    case 'benefits':
      return '/salary';
    case 'safety':
    case 'privacy':
    case 'quit':
      return '/safety';
    case 'interview':
      return '/flow';
    case 'workstyle':
      return '/workstyle';
    case 'dorm':
      return '/dekasegi';
    case 'shops':
      return '/shops';
    case 'job':
    case 'technique':
    case 'repeat':
      return '/job';
    case 'experienced':
      return '/experienced';
    case 'criteria':
      return '/requirements';
    case 'beginner':
    case 'voice':
      return '/beginner';
    case 'beauty':
      return '/blog/technique-makeup-guide-good-first-impression';
    case 'access':
      return '/blog/access-namba-umeda-kyoto-kobe-and-far-dekasegi-guide';
    case 'support':
    case 'relationships':
    case 'faq':
    default:
      return '/faq';
  }
}

export function injectSeoMetadata(originalHtml: string, reqUrl: string): { html: string; status: number; redirectTo?: string } {
  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESC;
  let ogTitle: string | null = null;
  let ogDescription: string | null = null;
  let canonicalUrl = 'https://tobitashinchi-recruit.com/';
  let ogType = 'website';
  let ogImageUrl = DEFAULT_IMAGE;
  let redirectTo: string | undefined = undefined;
  let ogImageAlt = '飛田新地求人 飛田ガールズ';
  let twitterCard = 'summary_large_image';
  let status = 200;
  let isNoindex = false;
  let prerenderContent = '';
  let customJsonLd: string | null = null;
  let customNoscript: string | null = null;

  const cleanPath = reqUrl.split('?')[0].split('#')[0];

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
    '/blog/tobitashinchi-recruiter-qa': '/blog/recruiter-direct-interview',
    '/blog/tobitashinchi-interview-records': '/blog/cast-direct-interview',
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
    '/faq/dorm': '/faq/environment',
    '/faq/leaving': '/faq/support',
    '/faq/recruit': '/faq/interview',
    '/faq/wwork': '/faq/sidejob',
  };

  const cleanReqPath = cleanPath.replace(/\/+$/, '').replace(/\.html$/i, '') || '/';
  if (LEGACY_URL_REDIRECTS[cleanReqPath] || LEGACY_URL_REDIRECTS[cleanPath]) {
    const dest = LEGACY_URL_REDIRECTS[cleanReqPath] || LEGACY_URL_REDIRECTS[cleanPath];
    canonicalUrl = `https://tobitashinchi-recruit.com${dest}`;
    title = 'ページ移動のお知らせ｜飛田ガールズ【公式】';
    description = '指定されたページは移転・統合されました。正規ページへ自動移動します。';
    status = 301;
    redirectTo = dest;
    customNoscript = `<p>このページは移転しました。<a href="${canonicalUrl}">最新の公式ページ（${escapeHtml(canonicalUrl)}）はこちら</a></p>`;
  } else if (cleanPath.startsWith('/blog/')) {
    const slug = cleanPath.replace('/blog/', '').replace(/\/$/, '');
    if (slug) {
      try {
        const retiredDest = getCachedNoindexRedirects()[slug];
        if (retiredDest) {
          canonicalUrl = `https://tobitashinchi-recruit.com${retiredDest}`;
          title = 'ページ移動のお知らせ｜飛田ガールズ【公式】';
          description = 'この記事は最新の公式ガイドへ統合されました。正規ページへ移動します。';
          status = 301;
          redirectTo = retiredDest;
          customNoscript = `<p>この記事は最新の公式ガイドへ統合されました。<a href="${canonicalUrl}">正規ガイドページ（${escapeHtml(canonicalUrl)}）はこちら</a></p>`;
        } else {
        const { list: articles, bySlug } = getCachedBlogArticles();
        const article = bySlug.get(slug);
        if (article) {
          if (article.seoNoindex) {
            const dest = getNoindexArticleRedirectPath(article.category);
            canonicalUrl = `https://tobitashinchi-recruit.com${dest}`;
            title = 'ページ移動のお知らせ｜飛田ガールズ【公式】';
            description = 'この記事は最新の公式ガイドへ統合されました。正規ページへ移動します。';
            status = 301;
            redirectTo = dest;
            customNoscript = `<p>この記事は最新の公式ガイドへ統合されました。<a href="${canonicalUrl}">正規ガイドページ（${escapeHtml(canonicalUrl)}）はこちら</a></p>`;
          } else {
          title = `${article.seoTitle || article.title}｜飛田ガールズ`;
          description = article.summary || description;
          canonicalUrl = `https://tobitashinchi-recruit.com/blog/${article.slug}`;
          ogType = 'article';
          ogImageUrl = String(article.eyeCatch || '').toLowerCase().endsWith('.svg')
            ? 'https://tobitashinchi-recruit.com/images/home_hero_ryotei_1795337037663.jpg'
            : resolveFullImageUrl(article.eyeCatch);
          ogImageAlt = article.title;

          const articleUrl = `https://tobitashinchi-recruit.com/blog/${article.slug}`;
          const combinedTextForGraph = [
            article.title,
            article.summary,
            ...(article.tags || []),
            ...(Array.isArray(article.content)
              ? article.content.map((b: any) => [b.text, b.question, b.answer, ...(b.items || [])].filter(Boolean).join(' '))
              : []),
          ].join(' ');
          const glossaryMentions = buildGlossaryMentions(combinedTextForGraph);
          const articleCitations = buildArticleCitations(combinedTextForGraph);
          const wordCount = calculateArticleWordCount(article.summary, article.content);
          const personAuthor = resolveAuthorPersonNode(article.author?.name, article.author?.role);

          const graphItems: any[] = [
            {
              "@type": "BlogPosting",
              "@id": `${articleUrl}#article`,
              "isPartOf": {
                "@type": "WebSite",
                "@id": "https://tobitashinchi-recruit.com/#website",
                "name": "飛田ガールズ",
                "url": "https://tobitashinchi-recruit.com/"
              },
              "headline": article.title,
              "description": article.summary,
              "image": ogImageUrl,
              "wordCount": wordCount,
              "datePublished": article.publishedAt ? article.publishedAt.replace(/\./g, '-') : '2026-07-01',
              "dateModified": article.updatedAt ? article.updatedAt.replace(/\./g, '-') : ((article.publishedAt && article.publishedAt.replace(/\./g, '-') > FAQ_LAST_UPDATED_ISO) ? article.publishedAt.replace(/\./g, '-') : FAQ_LAST_UPDATED_ISO),
              "articleSection": article.categoryLabel,
              "keywords": (article.tags || []).join(', '),
              "inLanguage": "ja-JP",
              "author": personAuthor,
              "reviewedBy": {
                "@type": "Organization",
                "@id": "https://tobitashinchi-recruit.com/#organization",
                "name": "飛田ガールズ 女性サポートスタッフ",
                "url": "https://tobitashinchi-recruit.com/about"
              },
              "publisher": {
                "@type": "Organization",
                "@id": "https://tobitashinchi-recruit.com/#organization",
                "name": "飛田ガールズ",
                "url": "https://tobitashinchi-recruit.com",
                "logo": {
                  "@type": "ImageObject",
                  "url": "https://tobitashinchi-recruit.com/icon.png"
                }
              },
              ...(glossaryMentions.length > 0 ? { "mentions": glossaryMentions, "about": glossaryMentions.slice(0, 3) } : {}),
              "citation": articleCitations,
              "speakable": {
                "@type": "SpeakableSpecification",
                "cssSelector": ["h1", ".ai-direct-summary", ".summary"]
              },
              "mainEntityOfPage": {
                "@type": "WebPage",
                "@id": articleUrl
              }
            },
            {
              "@type": "BreadcrumbList",
              "@id": `${articleUrl}#breadcrumb`,
              "itemListElement": [
                {
                  "@type": "ListItem",
                  "position": 1,
                  "name": "飛田新地求人トップ",
                  "item": "https://tobitashinchi-recruit.com/"
                },
                {
                  "@type": "ListItem",
                  "position": 2,
                  "name": "お仕事コラム",
                  "item": "https://tobitashinchi-recruit.com/blog"
                },
                {
                  "@type": "ListItem",
                  "position": 3,
                  "name": article.title,
                  "item": articleUrl
                }
              ]
            }
          ];

          const qnaBlocks = (article.content || []).filter((b: any) => b.type === 'qna' && b.question && (b.answer || b.text));
          if (qnaBlocks.length > 0) {
            graphItems.push({
              "@type": "FAQPage",
              "@id": `${articleUrl}#faq`,
              "mainEntity": qnaBlocks.map((q: any) => ({
                "@type": "Question",
                "name": q.question,
                "acceptedAnswer": {
                  "@type": "Answer",
                  "text": q.answer || q.text || ""
                }
              }))
            });
          }

          customJsonLd = JSON.stringify({
            "@context": "https://schema.org",
            "@graph": graphItems
          }, null, 2);
          customNoscript = buildBlogArticleNoscript(article, articles);
          }
        } else {
          status = 404;
          title = 'お探しの記事が見つかりませんでした (404 Not Found)｜飛田新地求人 飛田ガールズ';
          description = '指定された記事は存在しないか、移動した可能性があります。';
          canonicalUrl = '';
        }
        }
      } catch (e) {
        console.error('Error in SEO injection for blog:', e);
      }
    }
  } else if (cleanPath === '/blog' || cleanPath === '/blog/') {
    title = '飛田新地の働き方・給料・体験談コラム一覧（全282記事）｜飛田ガールズ';
    description = '飛田新地で働く前に知りたい仕事内容・1日の流れ、給料・売上50%バック計算、メイン・青春・裏通りの違い、未経験・30代・40代の体験談、身バレ対策や面接準備まで、複数料亭直営スタッフ監修の解説コラム全282記事を一覧で読めます。';
    canonicalUrl = 'https://tobitashinchi-recruit.com/blog';
    ogImageUrl = 'https://tobitashinchi-recruit.com/images/blog_hero_editorial_guide_1795658839229.jpg';
    ogImageAlt = '飛田新地のお仕事コラム｜飛田ガールズ';
    let blogArticlesList: any[] = [];
    try {
      const { list: rawList } = getCachedBlogArticles();
      blogArticlesList = rawList.filter((a: any) => a && !a.seoNoindex);
      customNoscript = buildBlogIndexNoscript(blogArticlesList);
    } catch (_e) {
      customNoscript = buildBlogIndexNoscript([]);
    }
    customJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': 'https://tobitashinchi-recruit.com/blog#webpage',
          'url': 'https://tobitashinchi-recruit.com/blog',
          'name': title,
          'description': description,
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'inLanguage': 'ja-JP',
          'isPartOf': {
            '@type': 'WebSite',
            '@id': 'https://tobitashinchi-recruit.com/#website',
            'name': '飛田ガールズ',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'publisher': {
            '@type': 'Organization',
            '@id': 'https://tobitashinchi-recruit.com/#organization',
            'name': '飛田ガールズ（料亭直営求人・女性採用サポート）',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'speakable': {
            '@type': 'SpeakableSpecification',
            'cssSelector': ['h1', 'main .lead', 'article h2']
          }
        },
        {
          '@type': 'BreadcrumbList',
          '@id': 'https://tobitashinchi-recruit.com/blog#breadcrumb',
          'itemListElement': [
            { '@type': 'ListItem', 'position': 1, 'name': '飛田新地求人トップ', 'item': 'https://tobitashinchi-recruit.com/' },
            { '@type': 'ListItem', 'position': 2, 'name': 'お仕事コラム', 'item': 'https://tobitashinchi-recruit.com/blog' }
          ]
        },
        {
          '@type': 'ItemList',
          '@id': 'https://tobitashinchi-recruit.com/blog#itemlist',
          'name': '飛田新地 お仕事コラム・解説記事一覧',
          'numberOfItems': blogArticlesList.length,
          'itemListElement': blogArticlesList
            .filter((a: any) => a && a.slug && a.title)
            .map((a: any, idx: number) => ({
              '@type': 'ListItem',
              'position': idx + 1,
              'name': a.title,
              'url': `https://tobitashinchi-recruit.com/blog/${a.slug}`,
              'description': a.summary || a.title
            }))
        }
      ]
    }, null, 2);
  } else if (cleanPath === '/glossary' || cleanPath === '/terms') {
    title = '飛田新地 用語集・用語辞典｜上がり框・仲居・通り別解説｜飛田ガールズ';
    description = '飛田新地求人の専門用語辞典。上がり框、仲居さん、清拭（シャワーなしルール）、メイン通り・青春通り・裏通りの違い、給料計算（50%バック）など、働く前に知っておきたい用語を料亭直営スタッフが分かりやすく解説。';
    canonicalUrl = 'https://tobitashinchi-recruit.com/glossary';
    ogImageUrl = DEFAULT_IMAGE;
    ogImageAlt = '飛田新地 用語集・用語辞典';
    customNoscript = buildGlossaryNoscript();
    customJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': 'https://tobitashinchi-recruit.com/glossary#webpage',
          'url': 'https://tobitashinchi-recruit.com/glossary',
          'name': title,
          'description': description,
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'inLanguage': 'ja-JP',
          'isPartOf': {
            '@type': 'WebSite',
            '@id': 'https://tobitashinchi-recruit.com/#website',
            'name': '飛田ガールズ',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'publisher': {
            '@type': 'Organization',
            '@id': 'https://tobitashinchi-recruit.com/#organization',
            'name': '飛田ガールズ（料理組合公認 料亭直営採用窓口）',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'speakable': {
            '@type': 'SpeakableSpecification',
            'cssSelector': ['#glossary-hero-heading', '#glossary-lead', '#glossary-terms-list']
          }
        },
        {
          '@type': 'BreadcrumbList',
          '@id': 'https://tobitashinchi-recruit.com/glossary#breadcrumb',
          'itemListElement': [
            {
              '@type': 'ListItem',
              'position': 1,
              'name': '飛田新地求人トップ',
              'item': 'https://tobitashinchi-recruit.com/'
            },
            {
              '@type': 'ListItem',
              'position': 2,
              'name': '飛田新地 用語集・用語辞典',
              'item': 'https://tobitashinchi-recruit.com/glossary'
            }
          ]
        },
        {
          '@type': 'DefinedTermSet',
          '@id': 'https://tobitashinchi-recruit.com/glossary#definedtermset',
          'name': '飛田新地 用語集・用語辞典',
          'description': '飛田新地料亭求人に関する専門用語・ルール・システム・文化の公式定義集。',
          'url': 'https://tobitashinchi-recruit.com/glossary',
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'isPartOf': {
            '@type': 'WebSite',
            '@id': 'https://tobitashinchi-recruit.com/#website',
            'name': '飛田ガールズ',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'hasDefinedTerm': GLOSSARY_TERMS.map(term => ({
            '@type': 'DefinedTerm',
            '@id': `https://tobitashinchi-recruit.com/glossary#${term.id}`,
            'name': term.term,
            'description': `${term.summary} ${term.detail}`,
            'inDefinedTermSet': 'https://tobitashinchi-recruit.com/glossary#definedtermset'
          }))
        }
      ]
    }, null, 2);
  } else if (cleanPath === '/about' || cleanPath === '/company') {
    title = '飛田ガールズとは？複数料亭直営の公式求人窓口・運営者情報【紹介料0円】';
    description = '飛田ガールズは大阪・飛田新地（メイン・青春・裏通り）で複数の料亭を運営するグループの直接採用窓口です。紹介業者・スカウトではなく紹介料0円。グループ名・個別店舗名を非公開にする理由や女性スタッフのサポート体制・編集方針をご案内します。';
    canonicalUrl = 'https://tobitashinchi-recruit.com/about';
    ogImageUrl = DEFAULT_IMAGE;
    ogImageAlt = '飛田ガールズ 運営者情報';
    customNoscript = buildAboutNoscript();
    customJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'AboutPage',
          '@id': 'https://tobitashinchi-recruit.com/about#aboutpage',
          'url': 'https://tobitashinchi-recruit.com/about',
          'name': '飛田ガールズとは？複数料亭直営の公式求人窓口・運営者情報【紹介料0円】',
          'description': '飛田ガールズは大阪・飛田新地（メイン・青春・裏通り）で複数の料亭を運営するグループの直接採用窓口です。紹介業者・スカウトではなく紹介料0円。グループ名・個別店舗名を非公開にする理由や女性スタッフのサポート体制・編集方針をご案内します。',
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'inLanguage': 'ja-JP',
          'isPartOf': {
            '@type': 'WebSite',
            '@id': 'https://tobitashinchi-recruit.com/#website',
            'name': '飛田ガールズ',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'publisher': {
            '@id': 'https://tobitashinchi-recruit.com/#organization'
          },
          'speakable': {
            '@type': 'SpeakableSpecification',
            'cssSelector': ['h1', 'main', 'article']
          }
        },
        {
          '@type': 'Organization',
          '@id': 'https://tobitashinchi-recruit.com/#organization',
          'name': '飛田ガールズ（飛田新地・複数料亭運営グループの直接採用窓口）',
          'alternateName': ['飛田ガールズ', '飛田ガールズ公式'],
          'disambiguatingDescription': '「飛田ガールズ」は働く女性の一般呼称や求人紹介業者・求人ポータルサイトではなく、大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの公式直接採用窓口です（グループ名・個別店舗名はプライバシー保護のため非公開）。',
          'description': '大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの直接採用窓口。求人紹介業者・仲介業者・求人ポータルサイトではなく、グループ名・個別店舗名はプライバシー保護および運営配慮のため非公開とし、「飛田ガールズ」として女性を直接募集しています。',
          'url': 'https://tobitashinchi-recruit.com/',
          'sameAs': OFFICIAL_SAME_AS_URLS,
          'publishingPrinciples': 'https://tobitashinchi-recruit.com/about',
          'logo': 'https://tobitashinchi-recruit.com/icon.png',
          'contactPoint': {
            '@type': 'ContactPoint',
            'contactType': 'customer support',
            'url': OFFICIAL_LINE_URL,
            'availableLanguage': ['Japanese']
          },
          'address': {
            '@type': 'PostalAddress',
            'streetAddress': '山王3丁目',
            'addressLocality': '大阪市西成区',
            'addressRegion': '大阪府',
            'postalCode': '557-0001',
            'addressCountry': 'JP'
          }
        },
        ...CANONICAL_AUTHORS.map((a) => ({
          '@type': 'Person',
          '@id': a.idUrl,
          'name': a.name,
          'jobTitle': a.jobTitle,
          'description': a.description,
          'url': 'https://tobitashinchi-recruit.com/about',
          'knowsAbout': a.knowsAbout,
          'worksFor': {
            '@id': 'https://tobitashinchi-recruit.com/#organization'
          }
        }))
      ]
    }, null, 2);
  } else if (cleanPath === '/site-compare' || cleanPath === '/site-compare/' || cleanPath === '/site-comparison' || cleanPath === '/site-comparison/') {
    title = SITE_COMPARE_SEO.title;
    description = SITE_COMPARE_SEO.description;
    canonicalUrl = SITE_COMPARE_SEO.canonicalUrl;
    ogImageUrl = DEFAULT_IMAGE;
    ogImageAlt = SITE_COMPARE_SEO.h1;
    customNoscript = buildSiteCompareNoscript();
    customJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': 'https://tobitashinchi-recruit.com/site-compare#webpage',
          'url': 'https://tobitashinchi-recruit.com/site-compare',
          'name': title,
          'description': description,
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'inLanguage': 'ja-JP',
          'isPartOf': {
            '@type': 'WebSite',
            '@id': 'https://tobitashinchi-recruit.com/#website',
            'name': '飛田ガールズ',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'publisher': {
            '@id': 'https://tobitashinchi-recruit.com/#organization'
          },
          'speakable': {
            '@type': 'SpeakableSpecification',
            'cssSelector': ['h1', '#industry-comparison', '#industry-details', '#application-methods', '#pre-apply-checklist']
          }
        },
        {
          '@type': 'BreadcrumbList',
          '@id': 'https://tobitashinchi-recruit.com/site-compare#breadcrumb',
          'itemListElement': [
            {
              '@type': 'ListItem',
              'position': 1,
              'name': 'トップページ',
              'item': 'https://tobitashinchi-recruit.com/'
            },
            {
              '@type': 'ListItem',
              'position': 2,
              'name': '業種・応募方法の比較',
              'item': 'https://tobitashinchi-recruit.com/site-compare'
            }
          ]
        },
        {
          '@type': 'Dataset',
          '@id': 'https://tobitashinchi-recruit.com/site-compare#dataset',
          'name': '飛田新地と他業種（メンズエステ・ソープ・デリヘル・キャバクラ）・応募方法比較データ',
          'description': '飛田新地（当店）とメンズエステ・ソープランド・デリヘル・キャバクラ／ラウンジの仕事内容・接客場所・接客時間・報酬体系・勤務形態の比較、ならびに公式求人サイト・SNS・個人スカウト・求人ポータル・仲介ネットワークの応募方法比較データ。',
          'url': 'https://tobitashinchi-recruit.com/site-compare',
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'inLanguage': 'ja-JP',
          'isAccessibleForFree': true,
          'keywords': ['飛田新地 求人 比較', '飛田新地 メンズエステ 違い', '飛田新地 仕事内容', '飛田新地 応募方法', '飛田新地 求人サイト'],
          'creator': {
            '@type': 'Organization',
            '@id': 'https://tobitashinchi-recruit.com/#organization',
            'name': '飛田ガールズ（料亭直営公式採用窓口）',
            'url': 'https://tobitashinchi-recruit.com/'
          }
        },
        {
          '@type': 'FAQPage',
          '@id': 'https://tobitashinchi-recruit.com/site-compare#faq',
          'mainEntity': SITE_COMPARE_FAQS.map((f) => ({
            '@type': 'Question',
            'name': f.q,
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': f.a
            }
          }))
        }
      ]
    }, null, 2);
  } else if (cleanPath === '/compare' || cleanPath === '/compare/') {
    title = COMPARE_PARENT_COPY.seoTitle;
    description = COMPARE_PARENT_COPY.metaDescription;
    canonicalUrl = 'https://tobitashinchi-recruit.com/compare';
    ogImageUrl = DEFAULT_IMAGE;
    ogImageAlt = '飛田新地求人｜働き方・求人比較';
    customNoscript = buildCompareNoscript();
    customJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': 'https://tobitashinchi-recruit.com/compare#webpage',
          'url': 'https://tobitashinchi-recruit.com/compare',
          'name': COMPARE_PARENT_COPY.seoTitle,
          'description': COMPARE_PARENT_COPY.metaDescription,
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'inLanguage': 'ja-JP',
          'isPartOf': {
            '@type': 'WebSite',
            '@id': 'https://tobitashinchi-recruit.com/#website',
            'name': '飛田ガールズ',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'publisher': {
            '@type': 'Organization',
            '@id': 'https://tobitashinchi-recruit.com/#organization',
            'name': '飛田ガールズ（料亭直営求人・女性採用サポート）',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'speakable': {
            '@type': 'SpeakableSpecification',
            'cssSelector': ['h1', '#compare-hero', '#categories-directory']
          },
          'mainEntity': (() => {
            const indexableCompareSubpages = COMPARE_SUBPAGES.filter((item) => !item.seoNoindex);
            return {
              '@type': 'ItemList',
              'name': `働き方・希望別カテゴリー一覧（主要${indexableCompareSubpages.length}項目）`,
              'numberOfItems': indexableCompareSubpages.length,
              'itemListElement': indexableCompareSubpages.map((item, idx) => ({
                '@type': 'ListItem',
                'position': idx + 1,
                'name': item.itemName,
                'url': `https://tobitashinchi-recruit.com/compare/${item.slug}`
              }))
            };
          })()
        },
        {
          '@type': 'BreadcrumbList',
          '@id': 'https://tobitashinchi-recruit.com/compare#breadcrumb',
          'itemListElement': [
            {
              '@type': 'ListItem',
              'position': 1,
              'name': 'トップページ',
              'item': 'https://tobitashinchi-recruit.com/'
            },
            {
              '@type': 'ListItem',
              'position': 2,
              'name': '働き方・求人比較',
              'item': 'https://tobitashinchi-recruit.com/compare'
            }
          ]
        }
      ]
    }, null, 2);
  } else if (cleanPath.startsWith('/compare/')) {
    const slug = cleanPath.replace('/compare/', '').replace(/\/$/, '');
    const mappedLegacySlug = LEGACY_COMPARE_SLUG_REDIRECTS[slug];
    if (mappedLegacySlug) {
      canonicalUrl = `https://tobitashinchi-recruit.com/compare/${mappedLegacySlug}`;
      title = 'ページ移動のお知らせ｜飛田ガールズ【公式】';
      description = '指定されたページは新しい働き方別ページへ移転しました。';
      status = 301;
      customNoscript = `<p>このページは移転しました。<a href="${canonicalUrl}">最新の公式ページ（${escapeHtml(canonicalUrl)}）はこちら</a></p>`;
    } else {
      const item = COMPARE_SUBPAGE_MAP[slug];
      if (item) {
        if (item.seoNoindex) {
          isNoindex = true;
        }
        title = item.seoTitle;
        description = item.metaDescription;
        canonicalUrl = `https://tobitashinchi-recruit.com/compare/${item.slug}`;
        ogImageUrl = DEFAULT_IMAGE;
        ogImageAlt = `${item.itemName}｜飛田新地求人 飛田ガールズ`;
        customNoscript = buildCompareNoscript(item.slug);
        customJsonLd = JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              '@id': `https://tobitashinchi-recruit.com/compare/${item.slug}#webpage`,
              'url': `https://tobitashinchi-recruit.com/compare/${item.slug}`,
              'name': item.seoTitle,
              'description': item.metaDescription,
              'dateModified': FAQ_LAST_UPDATED_ISO,
              'inLanguage': 'ja-JP',
              'isPartOf': {
                '@type': 'WebSite',
                '@id': 'https://tobitashinchi-recruit.com/#website',
                'name': '飛田ガールズ',
                'url': 'https://tobitashinchi-recruit.com/'
              },
              'publisher': {
                '@type': 'Organization',
                '@id': 'https://tobitashinchi-recruit.com/#organization',
                'name': '飛田ガールズ（料亭直営求人・女性採用サポート）',
                'url': 'https://tobitashinchi-recruit.com/'
              },
              'speakable': {
                '@type': 'SpeakableSpecification',
                'cssSelector': ['h1', '.lead', 'section']
              }
            },
            {
              '@type': 'BreadcrumbList',
              '@id': `https://tobitashinchi-recruit.com/compare/${item.slug}#breadcrumb`,
              'itemListElement': [
                { '@type': 'ListItem', 'position': 1, 'name': 'トップページ', 'item': 'https://tobitashinchi-recruit.com/' },
                { '@type': 'ListItem', 'position': 2, 'name': '働き方・求人比較', 'item': 'https://tobitashinchi-recruit.com/compare' },
                { '@type': 'ListItem', 'position': 3, 'name': item.itemName, 'item': `https://tobitashinchi-recruit.com/compare/${item.slug}` }
              ]
            },
            {
              '@type': 'FAQPage',
              '@id': `https://tobitashinchi-recruit.com/compare/${item.slug}#faq`,
              'mainEntity': item.faqs.map((f) => ({
                '@type': 'Question',
                'name': f.q,
                'acceptedAnswer': {
                  '@type': 'Answer',
                  'text': f.a
                }
              }))
            }
          ]
        }, null, 2);
      } else {
        status = 404;
        title = 'ページが見つかりませんでした (404 Not Found)｜飛田新地求人 飛田ガールズ';
        description = 'お探しのページは存在しないか、移動した可能性があります。働き方・求人比較一覧からお探しください。';
        canonicalUrl = '';
        customNoscript = buildCompareNoscript(slug);
      }
    }
  } else if (cleanPath === '/faq' || cleanPath.startsWith('/faq/')) {
    const rawFaqCat = cleanPath.replace('/faq/', '').replace(/\/$/, '').replace('/faq', '');
    const faqCat = rawFaqCat || undefined;
    const resolvedId = resolveFaq12Category(faqCat);
    const catDef = resolvedId ? FAQ_12_CATEGORIES.find(c => c.id === resolvedId) : undefined;

    if (catDef) {
      const catQuestions = FAQ_100_LIST.filter(f => f.category12 === catDef.id);
      title = `【${catDef.label}】飛田新地のQ&A（全${catQuestions.length}問）｜飛田ガールズ`;
      description = `${catDef.description}。飛田新地（料亭直営・飛田ガールズ）の「${catDef.label}」に関するよくある質問全${catQuestions.length}問と回答を詳しく解説。未経験・経験者どちらも応募前の不安解消に役立ちます。`;
      canonicalUrl = `https://tobitashinchi-recruit.com/faq/${catDef.slug}`;
      customNoscript = buildFaqNoscript(catDef.slug);

      customJsonLd = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': `https://tobitashinchi-recruit.com/faq/${catDef.slug}#webpage`,
            'url': `https://tobitashinchi-recruit.com/faq/${catDef.slug}`,
            'name': title,
            'description': description,
            'dateModified': FAQ_LAST_UPDATED_ISO,
            'inLanguage': 'ja-JP',
            'isPartOf': {
              '@type': 'WebSite',
              '@id': 'https://tobitashinchi-recruit.com/#website',
              'name': '飛田ガールズ',
              'url': 'https://tobitashinchi-recruit.com/'
            },
            'publisher': {
              '@type': 'Organization',
              '@id': 'https://tobitashinchi-recruit.com/#organization',
              'name': '飛田ガールズ（料亭直営求人・女性採用サポート）',
              'url': 'https://tobitashinchi-recruit.com/'
            },
            'speakable': {
              '@type': 'SpeakableSpecification',
              'cssSelector': ['#faq-hero-heading', '#faq-hero-lead', '#faq-essential-heading']
            }
          },
          {
            '@type': 'BreadcrumbList',
            '@id': `https://tobitashinchi-recruit.com/faq/${catDef.slug}#breadcrumb`,
            'itemListElement': [
              { '@type': 'ListItem', 'position': 1, 'name': '飛田新地求人トップ', 'item': 'https://tobitashinchi-recruit.com/' },
              { '@type': 'ListItem', 'position': 2, 'name': 'よくある質問（FAQ）', 'item': 'https://tobitashinchi-recruit.com/faq' },
              { '@type': 'ListItem', 'position': 3, 'name': catDef.label, 'item': `https://tobitashinchi-recruit.com/faq/${catDef.slug}` }
            ]
          },
          {
            '@type': 'FAQPage',
            '@id': `https://tobitashinchi-recruit.com/faq/${catDef.slug}#faq`,
            'dateModified': FAQ_LAST_UPDATED_ISO,
            'publisher': {
              '@type': 'Organization',
              '@id': 'https://tobitashinchi-recruit.com/#organization',
              'name': '飛田ガールズ（料亭直営求人・女性採用サポート）'
            },
            'mainEntity': catQuestions.map(f => ({
              '@type': 'Question',
              'name': f.question,
              'acceptedAnswer': {
                '@type': 'Answer',
                'text': f.answer
              }
            }))
          }
        ]
      }, null, 2);
    } else {
      title = '飛田新地のよくある質問｜仕事・給料・応募条件Q&A｜飛田ガールズ';
      description = '飛田新地で働く前に知っておきたい仕事内容・給料・応募条件・身バレ対策などの疑問をQ&A形式で分かりやすくまとめました。未経験・経験者どちらも確認できます。';
      canonicalUrl = 'https://tobitashinchi-recruit.com/faq';
      customNoscript = buildFaqNoscript();

      customJsonLd = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': 'https://tobitashinchi-recruit.com/faq#webpage',
            'url': 'https://tobitashinchi-recruit.com/faq',
            'name': title,
            'description': description,
            'dateModified': FAQ_LAST_UPDATED_ISO,
            'inLanguage': 'ja-JP',
            'isPartOf': {
              '@type': 'WebSite',
              '@id': 'https://tobitashinchi-recruit.com/#website',
              'name': '飛田ガールズ',
              'url': 'https://tobitashinchi-recruit.com/'
            },
            'publisher': {
              '@type': 'Organization',
              '@id': 'https://tobitashinchi-recruit.com/#organization',
              'name': '飛田ガールズ（料亭直営求人・女性採用サポート）',
              'url': 'https://tobitashinchi-recruit.com/'
            },
            'speakable': {
              '@type': 'SpeakableSpecification',
              'cssSelector': ['#faq-hero-heading', '#faq-hero-lead', '#faq-essential-heading']
            }
          },
          {
            '@type': 'BreadcrumbList',
            '@id': 'https://tobitashinchi-recruit.com/faq#breadcrumb',
            'itemListElement': [
              { '@type': 'ListItem', 'position': 1, 'name': '飛田新地求人トップ', 'item': 'https://tobitashinchi-recruit.com/' },
              { '@type': 'ListItem', 'position': 2, 'name': 'よくある質問（FAQ）', 'item': 'https://tobitashinchi-recruit.com/faq' }
            ]
          },
          {
            '@type': 'FAQPage',
            '@id': 'https://tobitashinchi-recruit.com/faq#faq',
            'dateModified': FAQ_LAST_UPDATED_ISO,
            'publisher': {
              '@type': 'Organization',
              '@id': 'https://tobitashinchi-recruit.com/#organization',
              'name': '飛田ガールズ（料亭直営求人・女性採用サポート）'
            },
            'mainEntity': FAQ_100_LIST.map(f => ({
              '@type': 'Question',
              'name': f.question,
              'acceptedAnswer': {
                '@type': 'Answer',
                'text': f.answer
              }
            }))
          },
          {
            '@type': 'ItemList',
            '@id': 'https://tobitashinchi-recruit.com/faq#categories',
            'name': '飛田新地のよくある質問 12カテゴリー一覧',
            'numberOfItems': FAQ_12_CATEGORIES.length,
            'itemListElement': FAQ_12_CATEGORIES.map((cat, idx) => ({
              '@type': 'ListItem',
              'position': idx + 1,
              'name': cat.label,
              'url': `https://tobitashinchi-recruit.com/faq/${cat.id}`
            }))
          }
        ]
      }, null, 2);
    }
    ogImageUrl = DEFAULT_IMAGE;
  } else {
    const rawTopic = cleanPath.replace(/^\//, '').replace(/\/$/, '');
    const topicKey = rawTopic === 'interview' ? 'flow' : rawTopic === 'dekasegi' ? 'dorm' : rawTopic;
    const cluster = TOPIC_CLUSTERS[topicKey];

    if (cluster) {
      title = cluster.seoTitle;
      description = cluster.metaDescription;
      canonicalUrl = `https://tobitashinchi-recruit.com${cluster.path}`;
      ogImageUrl = resolveFullImageUrl(cluster.heroImage);
      ogImageAlt = cluster.title;
      customNoscript = buildTopicNoscript(topicKey);

      const clusterTextForGraph = [
        cluster.seoTitle,
        cluster.metaDescription,
        cluster.title,
        ...(cluster.faqs ? cluster.faqs.map((f) => `${f.q} ${f.a}`) : []),
      ].join(' ');
      const clusterGlossaryMentions = buildGlossaryMentions(clusterTextForGraph);
      const clusterCitations = buildArticleCitations(clusterTextForGraph);

      const graphItems: any[] = [
        {
          '@type': 'WebPage',
          '@id': `https://tobitashinchi-recruit.com${cluster.path}#webpage`,
          'url': `https://tobitashinchi-recruit.com${cluster.path}`,
          'name': cluster.seoTitle,
          'description': cluster.metaDescription,
          'dateModified': FAQ_LAST_UPDATED_ISO,
          'inLanguage': 'ja-JP',
          'isPartOf': {
            '@type': 'WebSite',
            '@id': 'https://tobitashinchi-recruit.com/#website',
            'name': '飛田ガールズ',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          'author': resolveAuthorPersonNode('さくら', '女性サポート統括スタッフ'),
          'reviewedBy': {
            '@type': 'Organization',
            '@id': 'https://tobitashinchi-recruit.com/#organization',
            'name': '飛田ガールズ（料亭直営の公式求人窓口）',
            'url': 'https://tobitashinchi-recruit.com/about'
          },
          'publisher': {
            '@type': 'Organization',
            '@id': 'https://tobitashinchi-recruit.com/#organization',
            'name': '飛田ガールズ（料亭直営の公式求人窓口）',
            'url': 'https://tobitashinchi-recruit.com/'
          },
          ...(clusterGlossaryMentions.length > 0
            ? { 'mentions': clusterGlossaryMentions, 'about': clusterGlossaryMentions.slice(0, 3) }
            : {}),
          'citation': clusterCitations,
          'speakable': {
            '@type': 'SpeakableSpecification',
            'cssSelector': ['h1', '#points-section', '#details-section', '#faq-section']
          }
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `https://tobitashinchi-recruit.com${cluster.path}#breadcrumb`,
          'itemListElement': [
            {
              '@type': 'ListItem',
              'position': 1,
              'name': '飛田新地求人トップ',
              'item': 'https://tobitashinchi-recruit.com/'
            },
            {
              '@type': 'ListItem',
              'position': 2,
              'name': cluster.title,
              'item': `https://tobitashinchi-recruit.com${cluster.path}`
            }
          ]
        }
      ];

      if (topicKey === 'salary') {
        graphItems.push({
          '@type': 'WebApplication',
          '@id': 'https://tobitashinchi-recruit.com/salary#calculator',
          'name': '飛田新地 手取り給与リアルタイム計算シミュレーター',
          'applicationCategory': 'BusinessApplication',
          'operatingSystem': 'All',
          'offers': {
            '@type': 'Offer',
            'price': '0',
            'priceCurrency': 'JPY'
          }
        });
        graphItems.push(buildJobPostingNode('salary#jobposting'));
      }

      if (topicKey === 'requirements') {
        graphItems.push(buildJobPostingNode('requirements#jobposting'));
      }

      if (topicKey === 'beginner') {
        graphItems.push(buildJobPostingNode('beginner#jobposting'));
      }

      if (Array.isArray(cluster.featuredArticleSlugs) && cluster.featuredArticleSlugs.length > 0) {
        const { bySlug } = getCachedBlogArticles();
        const featuredList = cluster.featuredArticleSlugs
          .map((s) => bySlug.get(s))
          .filter((a: any) => a && !a.seoNoindex);
        if (featuredList.length > 0) {
          graphItems.push({
            '@type': 'ItemList',
            '@id': `https://tobitashinchi-recruit.com${cluster.path}#featured-articles`,
            'name': `${cluster.title}のおすすめ関連ガイド`,
            'numberOfItems': featuredList.length,
            'itemListElement': featuredList.map((a: any, idx: number) => ({
              '@type': 'ListItem',
              'position': idx + 1,
              'name': a.seoTitle || a.title,
              'url': `https://tobitashinchi-recruit.com/blog/${a.slug}`
            }))
          });
        }
      }

      if (cluster.faqs && cluster.faqs.length > 0) {
        graphItems.push({
          '@type': 'FAQPage',
          '@id': `https://tobitashinchi-recruit.com${cluster.path}#faq`,
          'mainEntity': cluster.faqs.map(f => ({
            '@type': 'Question',
            'name': f.q,
            'acceptedAnswer': {
              '@type': 'Answer',
              'text': f.a
            }
          }))
        });
      }

      customJsonLd = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': graphItems
      }, null, 2);
    } else if (cleanPath === '/' || cleanPath === '') {
      title = DEFAULT_TITLE;
      description = DEFAULT_DESC;
      ogTitle = DEFAULT_OG_TITLE;
      ogDescription = DEFAULT_OG_DESC;
      canonicalUrl = 'https://tobitashinchi-recruit.com/';
      ogImageUrl = DEFAULT_IMAGE;
      ogImageAlt = '飛田新地求人 飛田ガールズ';
      customNoscript = buildHomeNoscript();
      customJsonLd = buildHomeJsonLd();
    } else {
      status = 404;
      title = 'ページが見つかりませんでした (404 Not Found)｜飛田新地求人 飛田ガールズ';
      description = 'お探しのページは移動したか、削除された可能性があります。トップページまたは求人一覧からお探しください。';
      canonicalUrl = '';
    }
  }

  let html = originalHtml;

  // Replace Title
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);

  // Replace Meta Description
  if (/<meta\s+name=["']description["'][^>]*>/i.test(html)) {
    html = html.replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${escapeHtml(description)}" />`);
  } else {
    html = html.replace(/<\/head>/i, `  <meta name="description" content="${escapeHtml(description)}" />\n</head>`);
  }

  // Replace Canonical URL & Robots for 404, 301, and noindex articles
  if (status === 404) {
    if (/<meta\s+name=["']robots["'][^>]*>/i.test(html)) {
      html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex, nofollow" />');
    } else {
      html = html.replace(/<\/head>/i, '  <meta name="robots" content="noindex, nofollow" />\n</head>');
    }
    html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, '');
  } else if (status === 301) {
    html = html.replace(/<\/head>/i, `  <meta http-equiv="refresh" content="0;url=${canonicalUrl}" />\n</head>`);
    if (/<link\s+rel=["']canonical["'][^>]*>/i.test(html)) {
      html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${canonicalUrl}" />`);
    } else {
      html = html.replace(/<\/head>/i, `  <link rel="canonical" href="${canonicalUrl}" />\n</head>`);
    }
  } else {
    if (isNoindex) {
      if (/<meta\s+name=["']robots["'][^>]*>/i.test(html)) {
        html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex, follow" />');
      } else {
        html = html.replace(/<\/head>/i, '  <meta name="robots" content="noindex, follow" />\n</head>');
      }
    }
    if (/<link\s+rel=["']canonical["'][^>]*>/i.test(html)) {
      html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${canonicalUrl}" />`);
    } else {
      html = html.replace(/<\/head>/i, `  <link rel="canonical" href="${canonicalUrl}" />\n</head>`);
    }
  }

  // LLMO Context Links for AI Crawlers
  if (canonicalUrl && !html.includes('title="AI Markdown View"')) {
    const mdDirectUrl = canonicalUrl === 'https://tobitashinchi-recruit.com/'
      ? 'https://tobitashinchi-recruit.com/index.md'
      : `${canonicalUrl.replace(/\/$/, '')}.md`;
    if (html.includes('href="/llms.txt"')) {
      html = html.replace(/<link rel="alternate" type="text\/markdown" href="\/llms\.txt"/i, `  <link rel="alternate" type="text/markdown" href="${mdDirectUrl}" title="AI Markdown View" />\n  <link rel="alternate" type="text/markdown" href="/llms.txt"`);
    } else {
      html = html.replace(/<\/head>/i, `  <link rel="alternate" type="text/markdown" href="${mdDirectUrl}" title="AI Markdown View" />\n  <link rel="alternate" type="text/markdown" href="/llms.txt" title="LLM Context" />\n  <link rel="alternate" type="text/markdown" href="/llms-full.txt" title="Full LLM Context" />\n</head>`);
    }
  }

  // OGP and Twitter Card Tags (for X/Twitter note-style cards, LINE, and Facebook)
  const effectiveOgTitle = ogTitle || title;
  const effectiveOgDesc = ogDescription || description;
  const ogImgMeta = getJpegOrImageDimensions(ogImageUrl);
  const metaMappings: { regex: RegExp; tag: string }[] = [
    { regex: /<meta\s+property=["']og:title["'][^>]*>/i, tag: `<meta property="og:title" content="${escapeHtml(effectiveOgTitle)}" />` },
    { regex: /<meta\s+property=["']og:description["'][^>]*>/i, tag: `<meta property="og:description" content="${escapeHtml(effectiveOgDesc)}" />` },
    { regex: /<meta\s+property=["']og:url["'][^>]*>/i, tag: `<meta property="og:url" content="${canonicalUrl}" />` },
    { regex: /<meta\s+property=["']og:type["'][^>]*>/i, tag: `<meta property="og:type" content="${ogType}" />` },
    { regex: /<meta\s+property=["']og:locale["'][^>]*>/i, tag: `<meta property="og:locale" content="ja_JP" />` },
    { regex: /<meta\s+property=["']og:image["'][^>]*>/i, tag: `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />` },
    { regex: /<meta\s+property=["']og:image:secure_url["'][^>]*>/i, tag: `<meta property="og:image:secure_url" content="${escapeHtml(ogImageUrl)}" />` },
    { regex: /<meta\s+property=["']og:image:type["'][^>]*>/i, tag: `<meta property="og:image:type" content="${ogImgMeta.mimeType}" />` },
    { regex: /<meta\s+property=["']og:image:width["'][^>]*>/i, tag: `<meta property="og:image:width" content="${ogImgMeta.width}" />` },
    { regex: /<meta\s+property=["']og:image:height["'][^>]*>/i, tag: `<meta property="og:image:height" content="${ogImgMeta.height}" />` },
    { regex: /<meta\s+property=["']og:image:alt["'][^>]*>/i, tag: `<meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />` },
    { regex: /<meta\s+name=["']thumbnail["'][^>]*>/i, tag: `<meta name="thumbnail" content="${escapeHtml(ogImageUrl)}" />` },
    { regex: /<meta\s+name=["']twitter:card["'][^>]*>/i, tag: `<meta name="twitter:card" content="${twitterCard}" />` },
    { regex: /<meta\s+name=["']twitter:title["'][^>]*>/i, tag: `<meta name="twitter:title" content="${escapeHtml(effectiveOgTitle)}" />` },
    { regex: /<meta\s+name=["']twitter:description["'][^>]*>/i, tag: `<meta name="twitter:description" content="${escapeHtml(effectiveOgDesc)}" />` },
    { regex: /<meta\s+name=["']twitter:image["'][^>]*>/i, tag: `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />` },
    { regex: /<meta\s+name=["']twitter:image:alt["'][^>]*>/i, tag: `<meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />` },
  ];

  for (const { regex, tag } of metaMappings) {
    if (regex.test(html)) {
      html = html.replace(regex, tag);
    } else {
      html = html.replace(/<\/head>/i, `  ${tag}\n</head>`);
    }
  }

  // Replace Structured Data (JSON-LD) if custom defined for specific route
  if (customJsonLd) {
    if (/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i.test(html)) {
      html = html.replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i, `<script id="seo-jsonld" type="application/ld+json">\n${customJsonLd}\n</script>`);
    } else {
      html = html.replace(/<\/head>/i, `  <script id="seo-jsonld" type="application/ld+json">\n${customJsonLd}\n</script>\n</head>`);
    }
  }

  // Render visible semantic initial HTML directly inside #root with scoped critical brand CSS
  // (Matches React Header/Hero geometry above-the-fold so zero flash or oversized image shift occurs while keeping 100% crawler visibility)
  if (customNoscript) {
    const ssrCriticalCss = `<style id="ssr-shell-styles">
  html, body { margin: 0; background: #FFF9FA; color: #2B2326; font-family: "Noto Sans JP", "Plus Jakarta Sans", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif; -webkit-font-smoothing: antialiased; }
  [data-ssr-content="true"] { color: #2B2326; line-height: 1.75; font-size: 15px; min-height: 100vh; }
  [data-ssr-content="true"] .ssr-topbar,
  [data-ssr-content="true"] > header { position: fixed; top: 0; left: 0; width: 100%; z-index: 50; background: rgba(255, 255, 255, 0.95); border-bottom: 1px solid #EFE0E5; box-sizing: border-box; }
  [data-ssr-content="true"] .ssr-topbar-inner { max-width: 1160px; margin: 0 auto; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  [data-ssr-content="true"] .ssr-brand { display: flex; align-items: center; gap: 10px; text-decoration: none; border-bottom: none !important; color: inherit; }
  [data-ssr-content="true"] .ssr-logo-img { display: block; width: 36px; height: 36px; border-radius: 9999px; object-fit: cover; flex-shrink: 0; border: 1px solid #EFE0E5; margin: 0; }
  [data-ssr-content="true"] .ssr-brand-text { display: flex; flex-direction: column; line-height: 1.15; }
  [data-ssr-content="true"] .ssr-brand-text strong { font-size: 17px; font-weight: 800; color: #2B2326; letter-spacing: -0.01em; }
  [data-ssr-content="true"] .ssr-brand-text small { font-size: 10px; font-weight: 700; color: #9D3B5E; letter-spacing: 0.04em; }
  [data-ssr-content="true"] .ssr-topnav { display: none; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; }
  [data-ssr-content="true"] .ssr-topnav a { color: #2B2326; text-decoration: none; border-bottom: none; padding: 6px 8px; border-radius: 10px; }
  [data-ssr-content="true"] .ssr-topnav a.ssr-nav-cta { background: #06C755; color: #ffffff; border-radius: 12px; padding: 7px 14px; font-size: 12px; }
  [data-ssr-content="true"] .ssr-hero { padding: 96px 20px 44px; background-color: #FFF9FA; border-bottom: 1px solid #EFE0E5; }
  [data-ssr-content="true"] .ssr-hero-inner { max-width: 1160px; margin: 0 auto; display: grid; grid-template-columns: 1fr; gap: 28px; align-items: center; }
  [data-ssr-content="true"] .ssr-hero-kicker { font-size: 12px; font-weight: 700; color: #D64572; margin: 0 0 10px; letter-spacing: 0.06em; }
  [data-ssr-content="true"] .ssr-hero-h1 { font-size: clamp(1.5rem, 3vw, 2.5rem); font-weight: 700; line-height: 1.3; margin: 0 0 10px; color: #2B2326; }
  [data-ssr-content="true"] .ssr-hero-sub { font-size: 15px; font-weight: 700; color: #9D3B5E; margin: 0 0 14px; }
  [data-ssr-content="true"] .ssr-hero-desc p { margin: 0 0 10px; color: #5E4D53; font-size: 14.5px; }
  [data-ssr-content="true"] .ssr-hero-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
  [data-ssr-content="true"] .ssr-btn-line { display: inline-flex; align-items: center; justify-content: center; background: #06C755; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 22px; border-radius: 12px; border-bottom: none !important; }
  [data-ssr-content="true"] .ssr-btn-sub { display: inline-flex; align-items: center; justify-content: center; background: #ffffff; color: #2B2326; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 20px; border-radius: 12px; border: 1px solid #EFE0E5; }
  [data-ssr-content="true"] .ssr-hero-note { font-size: 12px; color: #5E4D53; margin: 10px 0 0; }
  [data-ssr-content="true"] .ssr-hero-card { background: #ffffff; border-radius: 20px; border: 1px solid #EFE0E5; overflow: hidden; box-shadow: 0 12px 30px rgba(43, 35, 38, 0.08); }
  [data-ssr-content="true"] .ssr-hero-img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; margin: 0; border: none; }
  [data-ssr-content="true"] .ssr-hero-conditions { max-width: 1160px; margin: 24px auto 0; }
  [data-ssr-content="true"] .ssr-hero-conditions ul { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  [data-ssr-content="true"] .ssr-hero-conditions li { background: #ffffff; border: 1px solid #EFE0E5; border-radius: 12px; padding: 10px 12px; font-size: 12.5px; font-weight: 700; color: #2B2326; }
  [data-ssr-content="true"] .ssr-hero-disclaimer { font-size: 11.5px; color: #5E4D53; margin: 10px 0 0; }
  [data-ssr-content="true"] main { max-width: 1000px; margin: 0 auto; padding: 88px 16px 56px; box-sizing: border-box; }
  [data-ssr-content="true"] main.ssr-below-fold { padding-top: 28px; }
  [data-ssr-content="true"] main.ssr-blog-shell { max-width: 768px; padding-top: 96px; }
  [data-ssr-content="true"] .ssr-blog-eyecatch { height: 224px; border-radius: 24px; overflow: hidden; background: #FFF0F4; border: 1px solid #EFE0E5; margin: 0 0 24px; }
  [data-ssr-content="true"] .ssr-blog-img { display: block; width: 100%; height: 100%; object-fit: cover; margin: 0; border: none; }
  [data-ssr-content="true"] main > article { background: #ffffff; border: 1px solid #EFE0E5; border-radius: 20px; padding: 24px 20px; }
  [data-ssr-content="true"] main:not(.ssr-below-fold) h1,
  [data-ssr-content="true"] main.ssr-blog-shell h1 { font-size: clamp(1.3rem, 2.6vw, 1.85rem); font-weight: 700; color: #2B2326; line-height: 1.4; margin: 0 0 14px; text-align: left; }
  [data-ssr-content="true"] h2 { font-size: 1.15rem; font-weight: 700; color: #2B2326; line-height: 1.45; margin: 28px 0 12px; padding: 2px 0 2px 12px; border-left: 4px solid #D64572; }
  [data-ssr-content="true"] h3 { font-size: 1rem; font-weight: 700; color: #2B2326; line-height: 1.5; margin: 16px 0 6px; }
  [data-ssr-content="true"] main p { margin: 0 0 14px; color: #5E4D53; }
  [data-ssr-content="true"] p.lead, [data-ssr-content="true"] p.summary { background: #FFF0F4; border: 1px solid #EFE0E5; border-radius: 14px; padding: 14px 16px; color: #2B2326; font-size: 14.5px; margin: 14px 0 20px; }
  [data-ssr-content="true"] p.meta { font-size: 12.5px; color: #5E4D53; margin: 0 0 12px; }
  [data-ssr-content="true"] main img:not(.ssr-blog-img):not(.ssr-hero-img) { display: block; max-width: 100%; width: auto; height: auto; max-height: 288px; border-radius: 16px; margin: 16px auto; border: 1px solid #EFE0E5; }
  [data-ssr-content="true"] main a { color: #D64572; font-weight: 600; text-decoration: none; border-bottom: 1px solid rgba(214, 69, 114, 0.3); }
  [data-ssr-content="true"] ul, [data-ssr-content="true"] ol { margin: 10px 0 18px; padding-left: 22px; }
  [data-ssr-content="true"] ul { list-style: disc; }
  [data-ssr-content="true"] ol { list-style: decimal; }
  [data-ssr-content="true"] li { margin-bottom: 8px; color: #5E4D53; }
  [data-ssr-content="true"] table { width: 100%; border-collapse: collapse; margin: 14px 0 22px; font-size: 13.5px; border: 1px solid #EFE0E5; border-radius: 12px; overflow: hidden; display: table; }
  [data-ssr-content="true"] th, [data-ssr-content="true"] td { border: 1px solid #EFE0E5; padding: 10px 14px; text-align: left; vertical-align: top; }
  [data-ssr-content="true"] th { background: #FFF0F4; color: #2B2326; font-weight: 700; width: 28%; }
  [data-ssr-content="true"] td { background: #ffffff; color: #5E4D53; }
  [data-ssr-content="true"] dl { margin: 12px 0 18px; }
  [data-ssr-content="true"] dt { font-weight: 700; color: #2B2326; margin: 14px 0 4px; padding-top: 10px; border-top: 1px dashed #EFE0E5; }
  [data-ssr-content="true"] dt:first-child { border-top: none; padding-top: 0; }
  [data-ssr-content="true"] dd { margin: 0 0 10px; color: #5E4D53; }
  @media (min-width: 1024px) {
    [data-ssr-content="true"] .ssr-topnav { display: flex; }
    [data-ssr-content="true"] .ssr-hero-inner { grid-template-columns: 1fr 1fr; gap: 40px; }
    [data-ssr-content="true"] .ssr-hero-conditions ul { grid-template-columns: repeat(6, 1fr); }
  }
</style>`;
    if (!html.includes('id="ssr-shell-styles"')) {
      html = html.replace(/<\/head>/i, `  ${ssrCriticalCss}\n</head>`);
    }
    const ssrShell = `<div id="root"><div data-ssr-content="true">\n${customNoscript}\n</div></div>`;
    const bodyNoscriptRe = /<noscript\b[^>]*data-body-fallback=["']true["'][^>]*>[\s\S]*?<\/noscript>/i;
    if (/<div\s+id=["']root["']\s*><\/div>/i.test(html)) {
      html = html.replace(/<div\s+id=["']root["']\s*><\/div>/i, ssrShell);
      if (bodyNoscriptRe.test(html)) {
        html = html.replace(bodyNoscriptRe, '');
      }
    } else if (bodyNoscriptRe.test(html)) {
      html = html.replace(bodyNoscriptRe, `<noscript data-body-fallback="true">\n${customNoscript}\n</noscript>`);
    } else {
      html = html.replace(/<\/body>/i, `  <noscript data-body-fallback="true">\n${customNoscript}\n</noscript>\n</body>`);
    }
  }

  // Inject optional extra pre-rendered content if provided
  if (prerenderContent) {
    html = html.replace(/<body([^>]*)>/i, `<body$1>\n${prerenderContent}`);
  }

  return { html, status, redirectTo };
}
