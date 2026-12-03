/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

let initialHomeJsonLdText: string | null = null;

const LEGACY_SCHEMA_IDS = [
  'cluster-schema',
  'flow-schema',
  'beginner-schema',
  'experienced-schema',
  'comparison-schema',
];

const FALLBACK_HOME_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': 'https://tobitashinchi-recruit.com/#website',
      url: 'https://tobitashinchi-recruit.com/',
      name: '飛田ガールズ',
      alternateName: ['飛田ガールズ公式', 'Tobita Girls'],
      description: '大阪・飛田新地（メイン通り・青春通り・裏通り）の料亭直営公式求人・アルバイトサイト。仕事内容・1日の流れ、15分5,000円〜の売上50%バック即日全額現金日払い、週1日・自由シフトの働き方、満20歳以上の応募条件、Web顔出しなしの身バレ対策を網羅。',
      inLanguage: 'ja-JP',
      publisher: {
        '@id': 'https://tobitashinchi-recruit.com/#organization',
      },
    },
    {
      '@type': 'WebPage',
      '@id': 'https://tobitashinchi-recruit.com/#webpage',
      url: 'https://tobitashinchi-recruit.com/',
      name: '飛田新地求人・バイト｜飛田ガールズ【公式・料亭直営の女性採用窓口】',
      description: '大阪・飛田新地（メイン通り・青春通り・裏通り）の料亭直営公式求人・アルバイト窓口「飛田ガールズ」。15分5,000円〜・売上50%バック即日全額現金日払い、週1日・短時間・昼シフトの自由出勤、未経験歓迎、Web顔出しなしの身バレ対策を分かりやすくご案内。満20歳以上・LINE無料相談受付中。',
      isPartOf: {
        '@id': 'https://tobitashinchi-recruit.com/#website',
      },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: 'https://tobitashinchi-recruit.com/images/home_hero_ryotei_1795337037663.jpg',
        width: 1376,
        height: 768,
      },
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: [
          '#hero-title',
          '#hero-description',
          '#about',
          '#reasons',
          '#job',
          '#salary',
          '#voice',
        ],
      },
    },
    {
      '@type': 'Organization',
      '@id': 'https://tobitashinchi-recruit.com/#organization',
      name: '飛田ガールズ（料亭直営の公式求人窓口）',
      url: 'https://tobitashinchi-recruit.com/',
      sameAs: [
        'https://tobitashinchi-recruit.com/',
        'https://lin.ee/phFZoea',
      ],
      publishingPrinciples: 'https://tobitashinchi-recruit.com/about',
      areaServed: '大阪府大阪市西成区（飛田新地・メイン通り・青春通り・裏通り）',
      knowsAbout: [
        '飛田新地の求人・アルバイト・バイトの働き方',
        'メイン通り・青春通り・裏通りの料亭エリア別特徴',
        '飛田新地の仕事内容・1日の流れ・仲居さんのサポート',
        '料亭直営の女性向け直接採用案内（スカウト・仲介なし）',
        '15分5,000円・20分7,500円・30分10,000円・60分20,000円の売上50%バック即日全額現金日払い',
        'Web顔出しなし・身バレ対策・プライバシー配慮',
        '未経験・週1日・短時間・地方出稼ぎ・経験者移籍のサポート体制',
      ],
      address: {
        '@type': 'PostalAddress',
        streetAddress: '山王3丁目',
        addressLocality: '大阪市西成区',
        addressRegion: '大阪府',
        postalCode: '557-0001',
        addressCountry: 'JP',
      },
      logo: {
        '@type': 'ImageObject',
        url: 'https://tobitashinchi-recruit.com/icon.png',
        width: 384,
        height: 384,
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        url: 'https://lin.ee/phFZoea',
        availableLanguage: ['Japanese'],
      },
    },
  ],
};

export function captureInitialHomeJsonLd() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (window.location.pathname === '/' || window.location.pathname === '') {
    const existing = document.getElementById('seo-jsonld');
    if (existing && existing.textContent && !initialHomeJsonLdText) {
      initialHomeJsonLdText = existing.textContent;
    }
  }
}

export function updatePageJsonLd(schemaData: Record<string, any>) {
  if (typeof document === 'undefined') return;
  try {
    for (const id of LEGACY_SCHEMA_IDS) {
      const legacy = document.getElementById(id);
      if (legacy) legacy.remove();
    }

    let script = document.getElementById('seo-jsonld') as HTMLScriptElement | null;
    if (!script) {
      const firstJsonLd = document.querySelector('script[type="application/ld+json"]') as HTMLScriptElement | null;
      if (firstJsonLd && firstJsonLd.id !== 'article-jsonld') {
        script = firstJsonLd;
        script.id = 'seo-jsonld';
      } else {
        script = document.createElement('script');
        script.id = 'seo-jsonld';
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
    }

    script.textContent = JSON.stringify(schemaData);
  } catch (err) {
    console.error('Failed to update #seo-jsonld:', err);
  }
}

export function restoreHomeJsonLd() {
  if (typeof document === 'undefined') return;
  if (initialHomeJsonLdText) {
    for (const id of LEGACY_SCHEMA_IDS) {
      const legacy = document.getElementById(id);
      if (legacy) legacy.remove();
    }
    let script = document.getElementById('seo-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'seo-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = initialHomeJsonLdText;
    return;
  }
  updatePageJsonLd(FALLBACK_HOME_JSON_LD);
}
