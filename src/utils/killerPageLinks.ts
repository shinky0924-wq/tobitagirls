/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface KillerPageLink {
  path: string;
  title: string;
  description: string;
  badge: string;
}

const CORE_PAGES: Record<string, KillerPageLink> = {
  home: {
    path: '/',
    title: '飛田新地求人トップ（飛田ガールズ公式）',
    description: '複数料亭の直営公式窓口の基本条件・応募の流れをまとめて確認',
    badge: '公式トップ',
  },
  beginner: {
    path: '/beginner',
    title: '飛田新地 未経験ガイド（仕事内容・初日・サポート）',
    description: '未経験スタートの割合・口頭レクチャー・持ち物チェックリスト',
    badge: '未経験',
  },
  salary: {
    path: '/salary',
    title: '飛田新地の給料・日払い・待遇ガイド',
    description: '売上50%バックの計算式・コース別手取り・収入シミュレーター',
    badge: '給料・日払い',
  },
  flow: {
    path: '/flow',
    title: '面接・店舗見学・体験入店の流れガイド',
    description: '履歴書不要・私服OK・必要書類チェック表と1日タイムライン',
    badge: '面接・体入',
  },
  job: {
    path: '/job',
    title: '飛田新地の仕事内容・1日の流れガイド',
    description: '上がり框でのお迎え・15〜20分接客・仲居さんのサポート詳細',
    badge: '仕事内容',
  },
  safety: {
    path: '/safety',
    title: '身バレ防止・安全・衛生管理ガイド',
    description: '顔写真非掲載・撮影禁止・住民税普通徴収・清拭ルール',
    badge: '身バレ・安全',
  },
  shops: {
    path: '/shops',
    title: 'メイン通り・青春通り・裏通りの特徴とお店選び',
    description: '通りごとの雰囲気・客層・年代別のおすすめエリア比較',
    badge: '通り別・お店選び',
  },
  requirements: {
    path: '/requirements',
    title: '公式募集要項・応募資格・必要書類ガイド',
    description: '満20歳以上ルール・住民票原本またはパスポート確認・アクセス',
    badge: '募集要項',
  },
  workstyle: {
    path: '/workstyle',
    title: '自由シフト・週1日・副業（Wワーク）働き方ガイド',
    description: '選べる5つの時間帯・昼シフト・短期や週末のみの相談方法',
    badge: '働き方',
  },
  dekasegi: {
    path: '/dekasegi',
    title: '寮・出稼ぎ・遠方交通費サポートガイド',
    description: '個室マンション寮や短期滞在・交通費の事前確認ポイント',
    badge: '寮・出稼ぎ',
  },
  experienced: {
    path: '/experienced',
    title: '経験者・他業種からの移籍ガイド',
    description: 'キャバクラ・メンエス・他店からの移籍メリットと条件比較',
    badge: '経験者・移籍',
  },
  siteCompare: {
    path: '/site-compare',
    title: '飛田新地と他業種・応募方法の徹底比較',
    description: '他業種との違い・直営窓口と紹介業者やスカウトの比較表',
    badge: '業種・窓口比較',
  },
  faq: {
    path: '/faq',
    title: '飛田新地のよくある質問（FAQ全142問）',
    description: '応募前によくある疑問を12カテゴリーで結論ファースト回答',
    badge: 'FAQ全142問',
  },
};

const CATEGORY_TO_KEYS: Record<string, string[]> = {
  beginner: ['beginner', 'job', 'flow', 'salary'],
  voice: ['beginner', 'salary', 'workstyle', 'faq'],
  job: ['job', 'beginner', 'salary', 'safety'],
  salary: ['salary', 'workstyle', 'siteCompare', 'requirements'],
  benefits: ['salary', 'dekasegi', 'workstyle', 'requirements'],
  workstyle: ['workstyle', 'salary', 'safety', 'flow'],
  criteria: ['requirements', 'flow', 'beginner', 'shops'],
  interview: ['flow', 'requirements', 'beginner', 'faq'],
  access: ['requirements', 'shops', 'dekasegi', 'flow'],
  privacy: ['safety', 'workstyle', 'requirements', 'faq'],
  safety: ['safety', 'job', 'beginner', 'faq'],
  shops: ['shops', 'siteCompare', 'experienced', 'beginner'],
  support: ['beginner', 'safety', 'flow', 'faq'],
  dorm: ['dekasegi', 'salary', 'workstyle', 'requirements'],
  experienced: ['experienced', 'shops', 'siteCompare', 'salary'],
  technique: ['job', 'beginner', 'salary', 'shops'],
  repeat: ['job', 'salary', 'shops', 'experienced'],
  beauty: ['beginner', 'flow', 'job', 'requirements'],
  quit: ['safety', 'flow', 'faq', 'requirements'],
  faq: ['faq', 'beginner', 'salary', 'flow'],
  relationships: ['shops', 'beginner', 'safety', 'faq'],
};

/**
 * 記事のカテゴリ・タグ・タイトルから、検索意図が最も一致する
 * 公式サイトの中核キラーページ（4件）を返す
 */
export function getKillerPageLinksForArticle(
  category?: string,
  tags?: string[],
  title?: string
): KillerPageLink[] {
  const baseKeys = [...(CATEGORY_TO_KEYS[category || ''] || ['beginner', 'salary', 'flow', 'faq'])];
  const combined = `${title || ''} ${(tags || []).join(' ')}`;

  const boostKey = (key: string) => {
    const idx = baseKeys.indexOf(key);
    if (idx !== -1) baseKeys.splice(idx, 1);
    baseKeys.unshift(key);
  };

  if (/未経験|初めて|初心者/.test(combined)) boostKey('beginner');
  else if (/給料|日払い|手取り|時給|稼げる|バック/.test(combined)) boostKey('salary');
  else if (/面接|体入|体験入店|持ち物|住民票|パスポート/.test(combined)) boostKey('flow');
  else if (/身バレ|親バレ|会社バレ|顔出し|税金|住民税/.test(combined)) boostKey('safety');
  else if (/メイン通り|青春通り|裏通り|大門通り|通り/.test(combined)) boostKey('shops');
  else if (/出稼ぎ|寮|交通費/.test(combined)) boostKey('dekasegi');
  else if (/比較|スカウト|メンエス|ソープ|デリヘル|キャバクラ/.test(combined)) boostKey('siteCompare');

  const uniqueKeys = Array.from(new Set(baseKeys)).slice(0, 4);
  return uniqueKeys.map((k) => CORE_PAGES[k]).filter(Boolean);
}
