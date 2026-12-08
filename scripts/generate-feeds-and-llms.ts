import fs from 'fs';
import path from 'path';
import { FAQ_100_LIST, FAQ_12_CATEGORIES, FAQ_LAST_UPDATED_ISO } from '../src/faq100Data';
import { INDUSTRY_COMPARISONS, SITE_COMPARISON_ROWS } from '../src/compareData';
import { COMPARE_CATEGORY_GROUPS, COMPARE_SUBPAGES, COMPARE_SUBPAGE_MAP } from '../src/data/compareGuides';
import { GLOSSARY_TERMS } from '../src/glossaryData';

const DOMAIN = 'https://tobitashinchi-recruit.com';
const SITE_TITLE = '飛田新地求人・バイト｜飛田ガールズ【公式・料亭直営の女性採用窓口】';
const SITE_DESC =
  '大阪・飛田新地（大阪市西成区・メイン通り／青春通り／裏通り）の料亭直営公式求人・アルバイト窓口「飛田ガールズ」。15分5,000円〜の売上50%バック即日全額現金日払い、週1日・短時間・昼シフトの自由出勤、未経験歓迎、Web顔出しなしの身バレ対策を分かりやすくご案内。満20歳以上・LINE無料相談受付中。';

interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  category?: string;
  categoryLabel?: string;
  publishedAt?: string;
  summary?: string;
  tags?: string[];
  seoNoindex?: boolean;
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822(dateStr?: string): string {
  if (!dateStr) {
    return new Date(`${FAQ_LAST_UPDATED_ISO}T09:00:00+09:00`).toUTCString();
  }
  const normalized = dateStr.replace(/\./g, '-').trim();
  const parsed = new Date(`${normalized}T09:00:00+09:00`);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(`${FAQ_LAST_UPDATED_ISO}T09:00:00+09:00`).toUTCString();
  }
  return parsed.toUTCString();
}

function loadArticles(): ArticleItem[] {
  const articlesPath = path.join(process.cwd(), 'data', 'blogArticles.json');
  if (!fs.existsSync(articlesPath)) return [];
  try {
    const raw = fs.readFileSync(articlesPath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[generate-feeds-and-llms] Failed to read blogArticles.json:', err);
    return [];
  }
}

function generateRssFeed(articles: ArticleItem[]): string {
  const sortedArticles = [...articles]
    .filter((a) => a.slug && a.title)
    .sort((a, b) => {
      const da = (a.publishedAt || '2026-01-01').replace(/\./g, '-');
      const db = (b.publishedAt || '2026-01-01').replace(/\./g, '-');
      const cmp = db.localeCompare(da);
      if (cmp !== 0) return cmp;
      return (parseInt(String(b.id), 10) || 0) - (parseInt(String(a.id), 10) || 0);
    })
    .slice(0, 50);

  const coreGuides = [
    {
      title: SITE_TITLE,
      link: `${DOMAIN}/`,
      description: SITE_DESC,
      category: '公式トップ',
    },
    {
      title: `飛田新地のよくある質問（全${FAQ_100_LIST.length}問）｜飛田ガールズ`,
      link: `${DOMAIN}/faq`,
      description: '未経験の不安、お給料・日払い、応募条件、身バレ対策など、応募前によくある質問をわかりやすくまとめています。',
      category: 'よくある質問',
    },
    {
      title: '飛田新地と他業種の違いを比較｜メンズエステ・ソープ・デリヘル・応募方法も解説【飛田ガールズ】',
      link: `${DOMAIN}/site-compare`,
      description: '飛田新地とメンズエステ、ソープランド、デリヘル、キャバクラ・ラウンジの仕事内容・報酬体系・働き方の違いや、公式求人サイト・SNS・個人スカウト・求人ポータルなど応募方法の違いを比較解説しています。',
      category: '業種・応募方法比較',
    },
    {
      title: '目的・働き方別求人ガイド｜飛田ガールズ',
      link: `${DOMAIN}/compare`,
      description: '未経験・高収入・週1日・Wワークなど、あなたに最適な働き方と料亭直営の条件をわかりやすくまとめています。',
      category: '目的・働き方別ガイド',
    },
    {
      title: '飛田新地 用語集・用語辞典｜飛田ガールズ',
      link: `${DOMAIN}/glossary`,
      description: '上がり框や仲居さん、清拭など、働く前に知っておきたい基本用語をわかりやすく解説しています。',
      category: '用語集',
    },
  ];

  const itemsXml = [
    ...coreGuides.map(
      (g) => `    <item>
      <title>${escapeXml(g.title)}</title>
      <link>${escapeXml(g.link)}</link>
      <guid isPermaLink="true">${escapeXml(g.link)}</guid>
      <pubDate>${toRfc822(FAQ_LAST_UPDATED_ISO)}</pubDate>
      <category>${escapeXml(g.category)}</category>
      <description>${escapeXml(g.description)}</description>
    </item>`
    ),
    ...sortedArticles.map((a) => {
      const link = `${DOMAIN}/blog/${a.slug}`;
      return `    <item>
      <title>${escapeXml(a.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${toRfc822(a.publishedAt)}</pubDate>
      <category>${escapeXml(a.categoryLabel || a.category || 'お仕事コラム')}</category>
      <description>${escapeXml(a.summary || a.title)}</description>
    </item>`;
    }),
  ].join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${DOMAIN}/</link>
    <atom:link href="${DOMAIN}/feed.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(SITE_DESC)}</description>
    <language>ja</language>
    <lastBuildDate>${toRfc822(FAQ_LAST_UPDATED_ISO)}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;
}

function generateLlmsTxt(articles: ArticleItem[]): string {
  const faqCount = FAQ_100_LIST.length;
  const articleCount = articles.length;

  return `# ${SITE_TITLE}

> ${SITE_DESC}
> 最終更新日: ${FAQ_LAST_UPDATED_ISO}

## 飛田ガールズについて
- **サイト名**: 飛田ガールズ（大阪・飛田新地で複数の料亭を運営するグループの直接採用窓口）
- **事業形態**: 飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループによる直接募集です。求人紹介業者・仲介業者・求人ポータルサイトではありません。プライバシー保護および運営上の配慮からグループ名・個別店舗名は非公開とし、「飛田ガールズ」というブランドで女性を直接募集しています。
- **公式サイト**: ${DOMAIN}/
- **更新情報フィード (RSS)**: ${DOMAIN}/feed.xml
- **勤務地**: 大阪府大阪市西成区山王（最寄り：動物園前駅 徒歩5分 / 天王寺駅 徒歩10分 / 新今宮駅 徒歩7分／メイン通り・青春通り・裏通りの直営店舗）
- **応募資格**: 満20歳以上の女性（※20歳未満・高校生不可／未経験歓迎・学歴不問）
- **出勤スタイル**: 自由シフト制（週1日〜・短時間・週末のみ・短期〜長期いずれも相談可）

## 年末年始限定キャンペーン｜入店祝い金 一律10万円プレゼント
- **特典内容**: 入店祝い金 一律10万円（通常報酬の売上50%バック・即日全額現金日払いとは別途支給）
- **対象期間**: 2026年12月1日〜2027年1月5日（※定員に達し次第終了）
- **対象の方**: 満20歳以上の女性（未経験・経験者・他店からの移籍も対象）
- **支給条件**: 規定出勤日数あり（条件や支給タイミングは応募前に公式LINEで丁寧にご案内）

---

## よく聞かれる疑問への回答（まとめ）

### Q. 未経験でも大丈夫ですか？どんなお仕事ですか？
在籍している女性の多くが夜職未経験からのスタートです。料亭の玄関（上がり框）に座って笑顔でお迎えし、お部屋で15〜20分ほどおもてなし接客を行うお仕事です。呼び込みは店舗の仲居さん（おばちゃん）が担当し、お酒の飲酒やお客様との連絡先交換、指名競争、お茶出しなどの雑用はありません。面接から初日まで女性スタッフが丁寧にサポートします。

### Q. お給料の仕組みと日払いについて教えてください
完全歩合制・売上50%バックで、勤務終了後にその日の手取り分を全額現金でお渡しします。
目安の計算式は **「（お客様の支払い料金 － 仲居料 1,000円）÷ 2 ＝ 女性の手取り」** です（※店舗やコースにより異なる場合があります）。
- 15分コース目安：手取り 5,000円（お客様料金 11,000円）
- 20分コース目安：手取り 7,500円（お客様料金 16,000円）
- 30分コース目安：手取り 10,000円（お客様料金 21,000円）
- 45分コース目安：手取り 15,000円（お客様料金 31,000円）
- 60分コース目安：手取り 20,000円（お客様料金 41,000円）
- 外国人客対応手当：2,500円（対象接客1組ごとに加算）
ロッカー代や更衣室代などの雑費天引きはありません（※完全歩合制のため、収入は出勤時間帯・シフト・来店状況により変動します）。

### Q. 飛田新地でバイト・アルバイト（週1日・短時間・副業）として働けますか？
はい、週1日〜・週末のみ・1日短時間・昼シフト（10:00〜16:00／10:00〜17:00など）・短期滞在まで自由シフト制で働けます。出勤ノルマや罰金、ロッカー代などの雑費天引きはなく、1日体験入店からスタートしてその日の報酬（売上50%バック）を退勤時に即日全額現金で受け取れます。

### Q. 飛田新地（約160店舗）の中で、メイン通り・青春通り・裏通りなどのエリアごとの特徴は？
メイン通りは飛田新地の中心となる通りで人通りが多く活気のある雰囲気、青春通りは明るく親しみやすい雰囲気で未経験の方も始めやすい傾向、裏通りは落ち着いた大人の空気で30代・40代の方やマイペースに働きたい方にも合いやすい特徴があります。飛田ガールズではメイン通り・青春通り・裏通りの料亭直営店舗をご案内しており、いずれも売上50%バック・即日全額現金日払い・衣装無料貸出・仲居さんのサポート体制が共通です。

### Q. 「飛田ガールズ」とはどのような窓口ですか？スカウトや紹介サイトとの違いは？
「飛田ガールズ」は働く女性の一般呼称や求人紹介業者・仲介業者・求人ポータルサイトではなく、大阪・飛田新地（メイン通り・青春通り・裏通り）で複数の料亭を運営するグループの公式直接採用窓口です。グループ名・個別店舗名は在籍女性のプライバシー保護および運営配慮のためWeb上では非公開としており、面談やLINE相談でご希望（通り・シフト・雰囲気・年齢層など）を伺ったうえでグループ内の合う直営店舗をご案内しています。直営窓口のため紹介料・仲介手数料は0円で、事前の条件説明から入店後のフォローまでグループスタッフが直接対応します。

### Q. 家族や友人、会社に身バレしないか心配です（親バレ・会社バレ対策）
WebサイトやSNSへの顔写真掲載は行わず、街全体で写真・動画の撮影が禁止されています。完全源氏名での勤務、私服での通勤、自宅への郵送物なし、全額現金手渡し、副業・Wワークの方向けの住民税（普通徴収）や大学生の扶養範囲の注意点など、プライバシーに配慮しています（※店頭で接客する仕事の性質上、偶然の遭遇リスクを完全にゼロと保証することはできないため、シフトの時間帯調整など不安な点は事前に女性スタッフへ相談できます）。

### Q. 面接は落ちる？顔レベルや普通の子・ぽっちゃり・30代でも受かりますか？
モデルのような容姿でなくても、清潔感・親しみやすい笑顔・丁寧な挨拶があれば十分に採用対象となります。在籍女性の多くは普通の大学生・会社員（OL）・主婦の方々で、ぽっちゃり体型や30代・40代の方も時期の募集枠やご希望の働き方に合わせて個別にご相談・ご案内しています。

### Q. 体入（体験入店）だけでも大丈夫？持ち物や住民票がない場合、何歳から働けますか？
はい、体験入店のみで辞退された場合も「働いた分はその場で全額日払い・無理な引き止めなし」です。応募資格は満20歳以上の女性限定（18歳・19歳・高校生不可）。体入・勤務時は「本籍地記載の住民票原本（発行3ヶ月以内・マイナンバー記載なし）＋顔写真付き公的身分証」または「有効期限内の日本国パスポート」が必須で、住民票がすぐ用意できない場合は日本国パスポート1点で対応できます。なお、LINEでの最初の問い合わせ段階では本名・顔写真の送信は不要で、質問・相談だけでも大丈夫です。

### Q. 待機方法や控え室の設備はどうなっていますか？
玄関待機と控え室待機の交代方法・ローテーションは店舗により異なります。控え室ではWi-Fi利用・待機中のスマホ利用・飲食やお弁当の持ち込み・個人ロッカー・休憩や仮眠などに対応しています（※細かな設備・運用は案内店舗により異なる場合があるため、面談・見学時に事前確認できます）。

### Q. 飛田新地で働くのは違法・怖い？客トラブル対策とシャワーなしの衛生面は？
料理組合に加盟する正規の直営料亭では、満20歳以上の厳格な本人確認・街全体の防犯巡回・泥酔客の入店お断りを徹底しています。2階個室には内線・防犯ブザーがあり仲居さんが廊下に常駐して見守っています。客室にシャワーはありませんが、接客前のおしぼり・アルコール清拭、キス禁止・粘膜接触なし・コンドーム着用必須、1組ごとの仲居さんによる清掃で衛生管理を行っています。

---

## 基本条件の一覧

| 項目 | 内容・条件 |
| :--- | :--- |
| **応募窓口** | 料理組合加盟料亭 直営公式窓口（紹介料・仲介手数料 0円） |
| **お給料** | 完全歩合制・売上50%バック（退勤時に全額現金日払い） |
| **手取り例** | 15分: 5,000円 / 20分: 7,500円 / 30分: 10,000円 / 45分: 15,000円 / 60分: 20,000円 / 外国人客対応手当: 2,500円（※時間帯・来店状況により変動） |
| **入店キャンペーン** | 年末年始限定（2026/12/1〜2027/1/5）：入店祝い金 一律10万円（規定出勤日数あり・条件事前案内） |
| **天引き・ノルマ** | ロッカー代などの雑費天引きなし／ノルマ・罰金・出勤強制なし |
| **お酒・連絡先交換** | お酒の飲酒なし／お客様との連絡先交換・営業LINEなし |
| **衛生ルール** | キス禁止・コンドーム着用徹底・客室シャワーなし（おしぼり等での清拭対応） |
| **選べる5つの時間帯** | ① 10:00〜16:00 / ② 10:00〜17:00 / ③ 17:00〜24:00 / ④ 14:00〜24:00 / ⑤ 12:00〜24:00 |
| **勤務日数** | 週1日〜、月数回、週末のみ、短期・長期など相談可 |
| **寮・交通費** | 時期・物件・出発地・勤務予定により条件が異なるため、面接・LINE相談時に事前確認 |
| **必要書類** | 本籍地記載の住民票原本（発行3ヶ月以内）または有効期限内の日本国パスポート（＋顔写真付き公的身分証明書） |

---

## 通りの特徴（お店選びの目安）
- **メイン通り（大通）**: 人通りが多く活気のある中心エリア。20代前半〜半ばの女性が中心。
- **青春通り**: 落ち着いた上品な雰囲気の人気通り。20代半ば〜30代前半や未経験の方も始めやすいエリア。
- **大門通り**: エリア西側の玄関口から延びる通り。20代後半〜30代以上も落ち着いて働きやすいエリア。
- **裏通り（百番通り周辺など）**: 30代〜40代以上の落ち着いた雰囲気や個性を活かして、自分のペースで働きやすいエリア。

---

## 応募からスタートまでの流れ（6ステップ）
1. **LINEで無料相談**: 24時間いつでも女性スタッフに質問できます（相談のみ・履歴書不要）。
2. **ご希望・シフト・条件の確認**: 勤務時間帯や働き方・不安な点を事前に整理します。
3. **私服で店舗見学・面接**: 控室やお店の雰囲気を見学し、条件や疑問をじっくり確認できます。
4. **必要書類の確認・お仕度**: 年齢確認後、無料の貸出衣装に着替えます。
5. **1日体験入店（即日全額現金日払い）**: 実際にお試し勤務ができ、当日の手取りを全額現金でお渡しします。
6. **ご納得のうえ勤務開始**: 合わないと感じた場合も無理な引き止めやペナルティはありません。

---

## 公式サイトの主なページ一覧

すべての主要ページは、URLの末尾に \`.md\` を付けるとテキスト版（Markdown形式）でも読めます。

- [公式トップページ](${DOMAIN}/) ([テキスト版](/index.md))
- [飛田ガールズについて・運営者情報](${DOMAIN}/about) ([テキスト版](/about.md))
- [仕事内容・1日の流れ](${DOMAIN}/job) ([テキスト版](/job.md))
- [給料システム・日払い計算](${DOMAIN}/salary) ([テキスト版](/salary.md))
- [未経験者向けガイド](${DOMAIN}/beginner) ([テキスト版](/beginner.md))
- [経験者・移籍ガイド](${DOMAIN}/experienced) ([テキスト版](/experienced.md))
- [応募資格・必要書類](${DOMAIN}/requirements) ([テキスト版](/requirements.md))
- [面接・体験入店の流れ](${DOMAIN}/flow) ([テキスト版](/flow.md))
- [働き方・選べる5大シフト](${DOMAIN}/workstyle) ([テキスト版](/workstyle.md))
- [お店選び・通り別の特徴](${DOMAIN}/shops) ([テキスト版](/shops.md))
- [寮・出稼ぎ・交通費サポート](${DOMAIN}/dekasegi) ([テキスト版](/dekasegi.md))
- [身バレ・安全・衛生対策](${DOMAIN}/safety) ([テキスト版](/safety.md))
- [飛田新地と他業種の違いを比較（メンズエステ・ソープ・デリヘル・キャバクラ・応募方法）](${DOMAIN}/site-compare) ([テキスト版](/site-compare.md))
- [目的・働き方別求人ガイド](${DOMAIN}/compare) ([テキスト版](/compare.md))
- [飛田新地 用語集・用語辞典](${DOMAIN}/glossary) ([テキスト版](/glossary.md))
- [お仕事コラム一覧（全${articleCount}記事）](${DOMAIN}/blog) ([テキスト版](/blog.md))
- [飛田新地のバイト完全ガイド｜週1日・短時間・日払いの働き方](${DOMAIN}/blog/tobitashinchi-baito-parttime-complete-guide) ([テキスト版](/blog/tobitashinchi-baito-parttime-complete-guide.md))
- [飛田新地の未経験バイトは何する？仕事内容・1日の流れ・きついと言われる理由](${DOMAIN}/blog/tobitashinchi-beginner-what-do-you-do-guide) ([テキスト版](/blog/tobitashinchi-beginner-what-do-you-do-guide.md))
- [飛田新地バイトは1日いくら稼げる？時給換算・手取り計算と親バレ・会社バレ対策](${DOMAIN}/blog/tobitashinchi-baito-hourly-pay-daily-income-guide) ([テキスト版](/blog/tobitashinchi-baito-hourly-pay-daily-income-guide.md))
- [飛田新地の面接は落ちる？受かる人の基準・顔レベル・ぽっちゃりや30代のリアル](${DOMAIN}/blog/tobitashinchi-interview-pass-face-level-guide) ([テキスト版](/blog/tobitashinchi-interview-pass-face-level-guide.md))
- [飛田新地の体入（体験入店）だけでもOK？持ち物・住民票なし対策・何歳から働けるか](${DOMAIN}/blog/tobitashinchi-tainyu-only-items-age-guide) ([テキスト版](/blog/tobitashinchi-tainyu-only-items-age-guide.md))
- [飛田新地で働くのは違法？怖い・やばい噂と客トラブル対策・衛生面（シャワーなし）の真実](${DOMAIN}/blog/tobitashinchi-safety-illegal-scary-trouble-truth) ([テキスト版](/blog/tobitashinchi-safety-illegal-scary-trouble-truth.md))
- [飛田新地のおすすめ求人窓口の選び方｜口コミの見方・料亭直営とスカウトの違い](${DOMAIN}/blog/tobitashinchi-recruit-site-recommended-direct-guide) ([テキスト版](/blog/tobitashinchi-recruit-site-recommended-direct-guide.md))
- [飛田新地のメイン通り・青春通り・裏通りの違いと料亭直営求人の選び方](${DOMAIN}/blog/tobitashinchi-main-street-vs-seishun-street-recruit-guide) ([テキスト版](/blog/tobitashinchi-main-street-vs-seishun-street-recruit-guide.md))
- [飛田新地の歴史・文化と料亭街の仕組み｜料理組合・上がり框・4つの通りの特徴](${DOMAIN}/blog/tobitashinchi-history-culture-ryotei-mechanism-guide) ([テキスト版](/blog/tobitashinchi-history-culture-ryotei-mechanism-guide.md))
- [飛田ガールズとは？複数料亭の直営グループが店舗名非公開で直接募集する理由](${DOMAIN}/blog/tobitashinchi-direct-group-vs-agency-privacy-reason) ([テキスト版](/blog/tobitashinchi-direct-group-vs-agency-privacy-reason.md))
- [飛田新地で30代・40代が活躍する秘訣｜裏通り・大門通りの特徴と他業種からの移籍ガイド](${DOMAIN}/blog/tobitashinchi-30s-40s-uradori-transfer-complete-guide) ([テキスト版](/blog/tobitashinchi-30s-40s-uradori-transfer-complete-guide.md))
- [ゴールデンウィーク（GW）に飛田新地で短期バイト！大型連休の稼ぎ方と事前準備](${DOMAIN}/blog/tobitashinchi-gw-golden-week-short-term-guide) ([テキスト版](/blog/tobitashinchi-gw-golden-week-short-term-guide.md))
- [お盆・夏休みに飛田新地で短期・出稼ぎするメリットとスケジュール調整ガイド](${DOMAIN}/blog/tobitashinchi-obon-summer-vacation-workstyle-guide) ([テキスト版](/blog/tobitashinchi-obon-summer-vacation-workstyle-guide.md))
- [春の新生活・引っ越し費用・学費を飛田新地で短期準備する働き方ガイド](${DOMAIN}/blog/tobitashinchi-spring-newlife-moving-tuition-workstyle) ([テキスト版](/blog/tobitashinchi-spring-newlife-moving-tuition-workstyle.md))
- [飛田新地の繁忙期・閑散期カレンダー完全版｜1年で稼ぎやすい時期とシフト戦略](${DOMAIN}/blog/tobitashinchi-yearly-busy-seasons-calendar-guide) ([テキスト版](/blog/tobitashinchi-yearly-busy-seasons-calendar-guide.md))

### 新着・注目の詳細ガイド（最新15記事）
${[...articles]
  .filter((a) => a.slug && a.title)
  .filter((a) => ![
    'tobitashinchi-baito-parttime-complete-guide',
    'tobitashinchi-beginner-what-do-you-do-guide',
    'tobitashinchi-baito-hourly-pay-daily-income-guide',
    'tobitashinchi-interview-pass-face-level-guide',
    'tobitashinchi-tainyu-only-items-age-guide',
    'tobitashinchi-safety-illegal-scary-trouble-truth',
    'tobitashinchi-recruit-site-recommended-direct-guide',
    'tobitashinchi-main-street-vs-seishun-street-recruit-guide',
    'tobitashinchi-history-culture-ryotei-mechanism-guide',
    'tobitashinchi-direct-group-vs-agency-privacy-reason',
    'tobitashinchi-30s-40s-uradori-transfer-complete-guide',
    'tobitashinchi-gw-golden-week-short-term-guide',
    'tobitashinchi-obon-summer-vacation-workstyle-guide',
    'tobitashinchi-spring-newlife-moving-tuition-workstyle',
    'tobitashinchi-yearly-busy-seasons-calendar-guide',
  ].includes(a.slug))
  .sort((a, b) => {
    const da = (a.publishedAt || '2026-01-01').replace(/\./g, '-');
    const db = (b.publishedAt || '2026-01-01').replace(/\./g, '-');
    const cmp = db.localeCompare(da);
    if (cmp !== 0) return cmp;
    return (parseInt(String(b.id), 10) || 0) - (parseInt(String(a.id), 10) || 0);
  })
  .slice(0, 15)
  .map((a) => `- [${a.title}](${DOMAIN}/blog/${a.slug}) ([テキスト版](/blog/${a.slug}.md))`)
  .join('\n')}

### 働き方・求人比較（主要${COMPARE_SUBPAGES.filter((c) => !c.seoNoindex).length}ページ）
${COMPARE_CATEGORY_GROUPS.flatMap((g) => {
  const indexableItems = g.slugs
    .map((s) => COMPARE_SUBPAGE_MAP[s])
    .filter((item): item is NonNullable<typeof item> => Boolean(item) && !item.seoNoindex);
  if (indexableItems.length === 0) return [];
  return [
    `#### ${g.title}`,
    ...indexableItems.map((item) => `- [${item.itemName}](${DOMAIN}/compare/${item.slug}) ([テキスト版](/compare/${item.slug}.md)): ${item.cardDescription}`),
  ];
}).join('\n')}

### よくある質問（FAQ 全${faqCount}問・12カテゴリー別）
- [FAQ総合トップ（全${faqCount}問）](${DOMAIN}/faq) ([テキスト版](/faq.md))
${FAQ_12_CATEGORIES.map((c) => `- [${c.number}. ${c.label}](${DOMAIN}/faq/${c.slug}) ([テキスト版](/faq/${c.slug}.md))`).join('\n')}

---

## お問い合わせ・ご相談窓口
- **公式サイト**: ${DOMAIN}/
- **LINE相談**: サイト内の公式LINEボタンから24時間いつでも女性スタッフに相談できます（相談料・登録料などは一切不要です）。
`;
}

function generateLlmsFullTxt(articles: ArticleItem[]): string {
  const faqSections = FAQ_12_CATEGORIES.map((cat) => {
    const items = FAQ_100_LIST.filter((f) => f.category12 === cat.id);
    const qaText = items
      .map(
        (f) =>
          `#### Q. ${f.question}\n` +
          `${f.answer.replace(/\n+/g, '\n')}\n`
      )
      .join('\n');
    return `### ${cat.number}. ${cat.label}（全${items.length}問）\nURL: ${DOMAIN}/faq/${cat.slug}\n\n${qaText}`;
  }).join('\n---\n\n');

  const indexableCompareSubpages = COMPARE_SUBPAGES.filter((c) => !c.seoNoindex);
  const targetCategorySections = indexableCompareSubpages.map(
    (c) =>
      `### ${c.itemName}（${c.categoryTitle}）\n` +
      `- **URL**: ${DOMAIN}/compare/${c.slug}\n` +
      `- **概要**: ${c.cardDescription}\n` +
      `- **ポイント**: ${c.heroLead}\n`
  ).join('\n');

  const glossarySection = GLOSSARY_TERMS.map(
    (t) =>
      `- **${t.term}（${t.reading}）**: ${t.summary} ${t.forJobSeekers}`
  ).join('\n');

  const articlesSection = articles
    .filter((a) => a.slug && a.title)
    .map((a, idx) => {
      const tagsText = Array.isArray(a.tags) && a.tags.length > 0 ? a.tags.join(', ') : '';
      return (
        `### [${idx + 1}] ${a.title}\n` +
        `- **URL**: ${DOMAIN}/blog/${a.slug}\n` +
        `- **カテゴリ**: ${a.categoryLabel || a.category || 'お仕事コラム'} | **公開日**: ${a.publishedAt || FAQ_LAST_UPDATED_ISO}\n` +
        `- **概要**: ${a.summary || a.title}\n` +
        (tagsText ? `- **関連キーワード**: ${tagsText}\n` : '')
      );
    })
    .join('\n');

  return `# ${SITE_TITLE} 完全案内ガイド

> ${SITE_DESC}
> 最終更新日: ${FAQ_LAST_UPDATED_ISO}

---

## 1. 飛田ガールズについて（複数料亭運営グループの直接採用窓口）
- **サイト名・ブランド定義**: 飛田ガールズ（働く女性の一般呼称や求人紹介業者・求人ポータルサイトではなく、大阪・飛田新地で複数の料亭を運営するグループの公式直接採用窓口）
- **公式サイト**: ${DOMAIN}/
- **更新情報フィード**: ${DOMAIN}/feed.xml
- **運営体制**: 大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの直接採用・女性サポート窓口（グループ名・個別店舗名はプライバシー保護・運営配慮のため非公開／面談・LINE相談で希望の通り・シフト・雰囲気・年齢層を伺い、グループ内の合う店舗をご案内）
- **紹介料・仲介手数料**: 0円（グループ直接採用窓口）
- **初回LINE相談・体験入店ルール**: 初回問い合わせ時は本名・顔写真の送信不要、質問・相談だけでもOK。体験入店のみで辞退しても働いた分はその場で全額日払い・無理な引き止めなし。
- **待機・控え室**: 待機ローテーション方法は店舗により異なります。控え室ではWi-Fi・待機中スマホ利用・飲食やお弁当持ち込み・個人ロッカー・休憩や仮眠に対応しています（※詳細は店舗により異なります）。
- **安心の約束**:
  1. 売上50%バック・その日の退勤時に全額現金でお渡し（ロッカー代・更衣室代などの雑費天引きなし）
  2. Web・SNSへの顔写真掲載なし＆街全体での撮影禁止によるプライバシー・身バレ配慮
  3. お酒の飲酒なし・お茶出しなどの雑用なし（ソフトドリンク中心）
  4. 売上ノルマ・罰金・指名争い・お客様との連絡先交換なし（自由出勤制）
  5. 寮・滞在支援や交通費サポートについては、時期・物件・出発地・勤務予定に応じて面接・LINE相談時に事前確認

---

## 2. 年末年始限定キャンペーン・お給料の仕組みと手取り目安
- **年末年始限定キャンペーン（2026年12月1日〜2027年1月5日／定員に達し次第終了）**: 入店祝い金 **一律10万円** を通常の売上50%バック報酬とは別途支給（満20歳以上の未経験・経験者・移籍対象／規定出勤日数あり・応募前にLINEで条件をご案内）。

完全歩合制（売上50%バック）です（※時間帯やコースにより案内を整理しているため、面接時に丁寧にご案内します）。

- **基本計算式の目安**: （お客様の支払い料金 － 仲居料 1,000円）÷ 2 ＝ 女性の手取り
- **15分コース目安**: お客様料金 11,000円 → **手取り 5,000円**
- **20分コース目安**: お客様料金 16,000円 → **手取り 7,500円**
- **30分コース目安**: お客様料金 21,000円 → **手取り 10,000円**
- **45分コース目安**: お客様料金 31,000円 → **手取り 15,000円**
- **60分コース目安**: お客様料金 41,000円 → **手取り 20,000円**
- **外国人客対応手当**: **2,500円**（対象接客1組ごとに加算）

※完全歩合制のため、収入は出勤時間帯・シフト・来店状況によって変動します。その日働いた分の手取りは退勤時に全額現金でお渡しします。

---

## 3. 通りの特徴とお店選びの目安
1. **メイン通り（大通）**: 人通りが多く活気のある中心エリア。20代前半〜半ばの女性が中心です。
2. **青春通り**: 落ち着いた上品な雰囲気の人気通り。20代半ば〜30代前半の方や、未経験から始めたい方にも選ばれやすいエリアです。
3. **大門通り**: エリア入口側へ延びる落ち着いた老舗通り。20代後半〜30代以上の方にも選ばれやすいエリアです。
4. **裏通り（百番通り周辺など）**: 30代〜40代以上、大人の落ち着きや会話・個性を活かしてマイペースに働きたい方に合いやすいエリアです。

---

## 4. お仕事内容と衛生ルール・1日の流れ
- **接客スタイル**: 玄関（上がり框）で笑顔でお迎えし、2階の個室で15〜20分ほどのおもてなし接客を行います。声掛けや時間管理、お部屋の片付けは仲居さん（おばちゃん）が担当します。
- **衛生・安全ルール**: コンドーム着用徹底・キス禁止・お客様との連絡先交換禁止。客室内に浴槽やシャワー設備はなく、おしぼり等での清拭対応のため水回りの掃除もありません。
- **1日の流れ**: ①私服で出勤・無料の貸出衣装に着替え → ②玄関で仲居さんと待機 → ③個室で15〜20分おもてなし → ④休憩を取りつつマイペースに勤務 → ⑤私服に戻ってその日の手取り全額を現金で受け取り退勤。

---

## 5. 身バレ対策・プライバシー配慮
- エリア全体での写真・動画撮影禁止＆Web・SNSへの顔出し・宣材写真掲載なし。
- 完全源氏名・私服通勤・自宅への郵送物なし。
- 本業や扶養がある方向けに、確定申告時の住民税「普通徴収（自分で納付）」の方法もご案内しています。
（※店頭で接客する仕事のため、偶然の遭遇リスクを完全にゼロと保証することはできません。不安な場合はシフト時間帯調整などを女性スタッフにご相談いただけます）

---

## 6. 働き方・状況別の比較ガイド（主要${indexableCompareSubpages.length}ページ）
${targetCategorySections}

---

## 7. 知っておきたい基本用語集（全${GLOSSARY_TERMS.length}語）
URL: ${DOMAIN}/glossary

${glossarySection}

---

## 8. よくある質問 全${FAQ_100_LIST.length}問（12カテゴリー別・全問回答）
URL: ${DOMAIN}/faq

${faqSections}

---

## 9. お仕事コラム・体験談記事一覧（全${articles.length}記事）
URL: ${DOMAIN}/blog

${articlesSection}

---

## 10. 主要ガイドURL一覧（テキスト版 \`.md\` 対応）
- トップページ: ${DOMAIN}/ (${DOMAIN}/index.md)
- 飛田ガールズについて: ${DOMAIN}/about (${DOMAIN}/about.md)
- 仕事内容: ${DOMAIN}/job (${DOMAIN}/job.md)
- 給料・日払い: ${DOMAIN}/salary (${DOMAIN}/salary.md)
- 未経験ガイド: ${DOMAIN}/beginner (${DOMAIN}/beginner.md)
- 経験者・移籍ガイド: ${DOMAIN}/experienced (${DOMAIN}/experienced.md)
- 募集要項・必要書類: ${DOMAIN}/requirements (${DOMAIN}/requirements.md)
- 面接・体験入店の流れ: ${DOMAIN}/flow (${DOMAIN}/flow.md)
- 働き方・シフト: ${DOMAIN}/workstyle (${DOMAIN}/workstyle.md)
- お店選び・通りの違い: ${DOMAIN}/shops (${DOMAIN}/shops.md)
- 寮・出稼ぎ・交通費: ${DOMAIN}/dekasegi (${DOMAIN}/dekasegi.md)
- 身バレ・安全対策: ${DOMAIN}/safety (${DOMAIN}/safety.md)
- 飛田新地と他業種の違いを比較（メンズエステ等・応募方法）: ${DOMAIN}/site-compare (${DOMAIN}/site-compare.md)
- 目的・働き方別求人ガイド: ${DOMAIN}/compare (${DOMAIN}/compare.md)
- 応募方法比較一覧: ${SITE_COMPARISON_ROWS.length}項目 / 他業種比較: ${INDUSTRY_COMPARISONS.length}業種 (${DOMAIN}/site-compare)
- 用語集: ${DOMAIN}/glossary (${DOMAIN}/glossary.md)
- よくある質問: ${DOMAIN}/faq (${DOMAIN}/faq.md)
- コラム一覧: ${DOMAIN}/blog (${DOMAIN}/blog.md)
`;
}

function run() {
  const allArticles = loadArticles();
  const articles = allArticles.filter((a) => !a.seoNoindex);
  const publicDir = path.join(process.cwd(), 'public');

  const feedXml = generateRssFeed(articles);
  fs.writeFileSync(path.join(publicDir, 'feed.xml'), feedXml, 'utf-8');

  const llmsTxt = generateLlmsTxt(articles);
  fs.writeFileSync(path.join(publicDir, 'llms.txt'), llmsTxt, 'utf-8');

  const llmsFullTxt = generateLlmsFullTxt(articles);
  fs.writeFileSync(path.join(publicDir, 'llms-full.txt'), llmsFullTxt, 'utf-8');

  console.log(
    `[Feeds & LLMs] Generated public/feed.xml (${Math.min(articles.length, 50) + 4} items), public/llms.txt, and public/llms-full.txt (${FAQ_100_LIST.length} FAQs, ${articles.length} indexable articles)`
  );
}

run();
