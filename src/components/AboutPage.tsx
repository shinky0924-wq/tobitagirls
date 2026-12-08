import React, { useEffect } from 'react';
import LucideIcon from './LucideIcon';
import { updatePageJsonLd } from '../utils/jsonLd';
import {
  OFFICIAL_DOMAIN,
  OFFICIAL_LINE_URL,
  OFFICIAL_SAME_AS_URLS,
  CANONICAL_AUTHORS,
} from '../utils/knowledgeGraph';

interface AboutPageProps {
  onNavigateHome: () => void;
  onNavigateBlog: () => void;
  onCtaclick: () => void;
}

export default function AboutPage({ onNavigateHome, onNavigateBlog, onCtaclick }: AboutPageProps) {
  useEffect(() => {
    document.title = '飛田ガールズとは？複数料亭直営の公式求人窓口・運営者情報【紹介料0円】';
    const desc = '飛田ガールズは大阪・飛田新地（メイン・青春・裏通り）で複数の料亭を運営するグループの直接採用窓口です。紹介業者・スカウトではなく紹介料0円。グループ名・個別店舗名を非公開にする理由や女性スタッフのサポート体制・編集方針をご案内します。';
    const canonicalUrl = 'https://tobitashinchi-recruit.com/about';

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', desc);

    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) {
      canonicalLink.setAttribute('href', canonicalUrl);
    } else {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      canonicalLink.setAttribute('href', canonicalUrl);
      document.head.appendChild(canonicalLink);
    }

    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', document.title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', desc);
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) twTitle.setAttribute('content', document.title);
    const twDesc = document.querySelector('meta[name="twitter:description"]');
    if (twDesc) twDesc.setAttribute('content', desc);

    updatePageJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'AboutPage',
          '@id': `${OFFICIAL_DOMAIN}/about#aboutpage`,
          url: canonicalUrl,
          name: document.title,
          description: desc,
          dateModified: '2026-12-08',
          inLanguage: 'ja-JP',
          isPartOf: {
            '@type': 'WebSite',
            '@id': `${OFFICIAL_DOMAIN}/#website`,
            name: '飛田ガールズ',
            url: `${OFFICIAL_DOMAIN}/`,
          },
          publisher: {
            '@id': `${OFFICIAL_DOMAIN}/#organization`,
          },
        },
        {
          '@type': 'Organization',
          '@id': `${OFFICIAL_DOMAIN}/#organization`,
          name: '飛田ガールズ（飛田新地・複数料亭運営グループの直接採用窓口）',
          alternateName: ['飛田ガールズ', '飛田ガールズ公式'],
          disambiguatingDescription: '「飛田ガールズ」は働く女性の一般呼称や求人紹介業者・求人ポータルサイトではなく、大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの公式直接採用窓口です（グループ名・個別店舗名は非公開）。',
          description: '大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの直接採用窓口。求人紹介業者・仲介業者・求人ポータルサイトではなく、グループ名・個別店舗名はプライバシー保護および運営配慮のため非公開とし、「飛田ガールズ」として女性を直接募集しています。',
          url: `${OFFICIAL_DOMAIN}/`,
          sameAs: OFFICIAL_SAME_AS_URLS,
          publishingPrinciples: canonicalUrl,
          logo: `${OFFICIAL_DOMAIN}/icon.png`,
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            url: OFFICIAL_LINE_URL,
            availableLanguage: ['Japanese'],
          },
        },
        ...CANONICAL_AUTHORS.map((a) => ({
          '@type': 'Person',
          '@id': a.idUrl,
          name: a.name,
          jobTitle: a.jobTitle,
          description: a.description,
          url: canonicalUrl,
          knowsAbout: a.knowsAbout,
          worksFor: {
            '@id': `${OFFICIAL_DOMAIN}/#organization`,
          },
        })),
      ],
    });
  }, []);

  return (
    <div className="min-h-screen bg-surface py-8 sm:py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-zinc-500 mb-6">
          <a 
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="hover:text-rose-600 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <LucideIcon name="Home" size={13} />
            <span>飛田新地求人トップ（飛田ガールズ）</span>
          </a>
          <span>/</span>
          <span className="text-zinc-800 font-bold">飛田ガールズについて（運営者情報）</span>
        </div>

        {/* Hero Card with Traditional Ryotei Visual */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 border border-rose-100/80 shadow-sm mb-8 relative overflow-hidden">
          <div className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 text-xs font-bold px-3.5 py-1.5 rounded-full mb-4">
            <LucideIcon name="ShieldCheck" size={14} className="text-rose-600" />
            <span>複数料亭を運営するグループの直接採用窓口</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center mb-6">
            <div className="order-2 lg:order-1 lg:col-span-7">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-zinc-900 leading-snug mb-4 font-display text-balance max-w-xl lg:max-w-none">
                紹介業者を通さない安心の直接募集<br />
                <span className="text-rose-600">飛田新地 複数料亭の直営グループ</span>
              </h1>

              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed mb-4">
                「飛田ガールズ」は、大阪・飛田新地（メイン通り・青春通り・裏通り）にある複数の料亭を運営するグループの直接採用窓口です。
                求人紹介業者・仲介業者・求人ポータルサイトではありません。在籍女性のプライバシー保護と運営上の配慮からグループ名・個別店舗名は非公開とし、ご希望や雰囲気に合う直営料亭へ直接ご案内しています。
              </p>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 font-bold border border-rose-100">
                  <LucideIcon name="CheckCircle2" size={13} className="text-rose-600" />
                  <span>紹介料・仲介手数料ゼロ（直接採用）</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 font-bold border border-rose-100">
                  <LucideIcon name="CheckCircle2" size={13} className="text-rose-600" />
                  <span>女性スタッフ対応・LINEは24時間受付</span>
                </span>
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden shadow-md border border-rose-200/80 group bg-zinc-900 aspect-16/10 sm:aspect-4/3">
                <img
                  src="/images/tobita_street_lanterns_1788153077449.jpg"
                  alt="飛田新地 料亭の街並みと提灯"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="eager"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <span className="text-xs font-bold block text-white drop-shadow-sm">飛田新地 複数料亭の直営採用窓口</span>
                  <span className="text-[11px] text-zinc-300">メイン通り・青春通り・裏通りを直接ご案内</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-rose-100">
            <div className="p-4 bg-rose-50/50 rounded-2xl">
              <div className="text-xs text-zinc-500 font-bold mb-1">運営形態</div>
              <div className="text-xl font-black text-rose-600">複数料亭の直営</div>
              <div className="text-[11px] text-zinc-600 mt-0.5">仲介業者ではない直接採用窓口</div>
            </div>
            <div className="p-4 bg-rose-50/50 rounded-2xl">
              <div className="text-xs text-zinc-500 font-bold mb-1">ご案内エリア</div>
              <div className="text-xl font-black text-rose-600">メイン・青春・裏通り</div>
              <div className="text-[11px] text-zinc-600 mt-0.5">ご希望や年齢・雰囲気に合わせて相談可</div>
            </div>
            <div className="p-4 bg-rose-50/50 rounded-2xl">
              <div className="text-xs text-zinc-500 font-bold mb-1">給与還元</div>
              <div className="text-xl font-black text-rose-600">50%完全バック</div>
              <div className="text-[11px] text-zinc-600 mt-0.5">退勤時に即日全額現金手渡し</div>
            </div>
          </div>
        </div>

        {/* 3 Core Commitments */}
        <div className="space-y-6 mb-10">
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 flex items-center gap-2 leading-snug text-balance max-w-2xl">
            <LucideIcon name="Sparkles" size={22} className="text-rose-600 shrink-0" />
            <span>女性ファーストを貫く3つの運営理念</span>
          </h2>

          <div className="bg-white rounded-2xl p-6 border border-zinc-100 shadow-xs">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-black text-lg shrink-0">
                1
              </div>
              <div>
                <h3 className="font-bold text-base text-zinc-900 mb-1.5">徹底したプライバシー保護・写真掲載ゼロ</h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  飛田新地は街全体で一般人の撮影が固く禁止されています。当グループの直営店舗ではインターネット上・SNSへの顔写真掲載は一切行いません。
                  勤務は完全源氏名、身分証の管理も万全、住民税の普通徴収（副業対策）もしっかりアドバイスいたします。
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-zinc-100 shadow-xs">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-black text-lg shrink-0">
                2
              </div>
              <div>
                <h3 className="font-bold text-base text-zinc-900 mb-1.5">ノルマ・罰金・上下関係なしの自由な働き方</h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  指名争いや同伴・アフター、営業LINEの送信などは一切不要です。お酒を飲む必要も一切ありません。
                  週1日から、短時間から、あなたのライフスタイルに合わせた完全自由出勤制を採用しています。
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-zinc-100 shadow-xs">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-black text-lg shrink-0">
                3
              </div>
              <div>
                <h3 className="font-bold text-base text-zinc-900 mb-1.5">女性スタッフ常駐による手厚いメンタルケア</h3>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  経験豊富な女性サポートスタッフが常駐しており、お仕事の疑問やお客さま対応のコツ、プライベートの悩みまで親身に相談に乗ります。
                  困ったときはスタッフが即座に駆けつける万全のバックアップ体制です。
                </p>
              </div>
            </div>
          </div>

          {/* 運営形態・店舗名非公開の理由・編集ポリシー（E-E-A-T透明性セクション） */}
          <div className="bg-white rounded-2xl p-6 border border-rose-100/80 shadow-xs">
            <h2 className="text-base sm:text-lg font-black text-zinc-900 mb-3 flex items-center gap-2">
              <LucideIcon name="FileCheck2" size={18} className="text-rose-600 shrink-0" />
              <span>運営形態・店舗名非公開の理由・情報発信ポリシー</span>
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm text-zinc-600 leading-relaxed">
              <div className="bg-rose-50/40 rounded-xl p-4">
                <dt className="font-bold text-zinc-900 mb-1">運営主体と事業形態</dt>
                <dd>大阪・飛田新地で複数の料亭を運営するグループの直接採用窓口です。外部の求人紹介業者・仲介業者・スカウト・求人ポータルサイトではありません。</dd>
              </div>
              <div className="bg-rose-50/40 rounded-xl p-4">
                <dt className="font-bold text-zinc-900 mb-1">グループ名・個別店舗名を非公開とする理由</dt>
                <dd>在籍する女性のプライバシー保護と街全体の防犯配慮のため、Web上ではグループ名・個別店舗名を非公開とし、「飛田ガールズ」として直接募集しています。具体的な店舗の雰囲気や場所は面談・見学時に直接ご確認いただけます。</dd>
              </div>
              <div className="bg-rose-50/40 rounded-xl p-4">
                <dt className="font-bold text-zinc-900 mb-1">記事の執筆・監修体制</dt>
                <dd>女性サポート統括スタッフ（さくら）・採用・給与管理責任者（マネージャー木村）・元キャストスタッフ（しほ・さゆり等）が、実際の現場ルール・規約に基づいて執筆・確認しています。</dd>
              </div>
              <div className="bg-rose-50/40 rounded-xl p-4">
                <dt className="font-bold text-zinc-900 mb-1">情報の正確性と最終確認日</dt>
                <dd>報酬（完全歩合制・売上50%バック・即日全額現金日払い）、満20歳以上の応募資格、キャンペーン条件などの変更時は速やかに更新しています。（最終情報確認日：2026年12月8日）</dd>
              </div>
              <div className="bg-rose-50/40 rounded-xl p-4 sm:col-span-2">
                <dt className="font-bold text-zinc-900 mb-1">公式窓口URL・外部紹介およびAI検索向け参照情報</dt>
                <dd className="space-y-1">
                  <p>公式サイト：{OFFICIAL_DOMAIN}/ ／ 公式LINE相談窓口：{OFFICIAL_LINE_URL}</p>
                  <p>
                    AI検索・要約向け公式ガイド：
                    <a href="/llms.txt" className="text-rose-700 underline hover:text-rose-600 mx-1">llms.txt</a>
                    ／
                    <a href="/feed.xml" className="text-rose-700 underline hover:text-rose-600 mx-1">最新更新フィード（RSS）</a>
                    （全主要ページはURL末尾に <code className="text-[11px] bg-white px-1 py-0.5 rounded border border-rose-100">.md</code> を付けてテキスト参照可能）
                  </p>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="bg-gradient-to-br from-rose-500 to-rose-600 rounded-3xl p-6 sm:p-8 text-white text-center shadow-lg">
          <h3 className="text-xl sm:text-2xl font-black mb-2">まずは見学・ご相談からお気軽にどうぞ</h3>
          <p className="text-xs sm:text-sm text-rose-100 mb-6 max-w-lg mx-auto">
            履歴書不要・私服で見学OK。まずは公式LINEで気になることを何でも聞いてみてください。
          </p>
          <div className="flex flex-col sm:flex-row justify-center items-center gap-3">
            <button
              onClick={onCtaclick}
              className="w-full sm:w-auto bg-white text-rose-600 hover:bg-rose-50 font-bold px-6 py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
            >
              <LucideIcon name="MessageCircle" size={16} />
              <span>無料WEB相談・応募はこちら</span>
            </button>
            <a
              href="/blog"
              onClick={(e) => {
                e.preventDefault();
                onNavigateBlog();
              }}
              className="w-full sm:w-auto bg-rose-700/60 hover:bg-rose-700 text-white font-bold px-6 py-3 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
            >
              <LucideIcon name="BookOpen" size={16} />
              <span>お仕事コラムを読む</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
