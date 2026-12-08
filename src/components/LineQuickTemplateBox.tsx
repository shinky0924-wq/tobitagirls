import React, { useState } from 'react';
import LucideIcon from './LucideIcon';

export type TemplateContext =
  | 'beginner'
  | 'salary'
  | 'flow'
  | 'blog'
  | 'shops'
  | 'workstyle'
  | 'requirements'
  | 'dekasegi'
  | 'safety';

interface LineQuickTemplateBoxProps {
  context?: TemplateContext;
}

const TEMPLATES_BY_CONTEXT: Record<TemplateContext, { label: string; text: string }[]> = {
  beginner: [
    {
      label: '未経験・質問だけ',
      text: '未経験ですが、まずは仕事内容や初日の流れについて質問だけしてもいいですか？',
    },
    {
      label: '合うお店・通り相談',
      text: '自分の年齢や希望シフトに合いそうな通り・店舗の雰囲気を聞いてみたいです。',
    },
    {
      label: '見学・体入の相談',
      text: 'まずは私服で見学・お話だけ（または1日体験入店）について相談したいです。',
    },
  ],
  salary: [
    {
      label: '給料・シフト相談',
      text: '週1日や昼シフトでの働き方や、当日の日払いの流れについて質問してみたいです。',
    },
    {
      label: '寮・交通費の確認',
      text: '短期・出稼ぎを検討しています。個室寮の空き状況や交通費の条件を事前に聞きたいです。',
    },
    {
      label: '祝い金条件の確認',
      text: '年末年始キャンペーン（入店祝い金10万円）の規定出勤日数などの条件を教えてください。',
    },
  ],
  flow: [
    {
      label: '面接・見学の予約相談',
      text: 'まずはお話・見学だけしてみたいです。直近で相談できる日時はありますか？',
    },
    {
      label: '持ち物・書類の確認',
      text: '体験入店を検討しています。必要書類（住民票やパスポート）について確認したいです。',
    },
    {
      label: '複数店舗の案内相談',
      text: '希望のシフトや雰囲気に合う店舗をご案内いただきたいです。まず相談だけでもいいですか？',
    },
  ],
  blog: [
    {
      label: '質問・相談だけ',
      text: 'コラムを読みました。まずは気になる点だけLINEで質問しても大丈夫ですか？',
    },
    {
      label: '合う店舗・シフト相談',
      text: '希望のシフトや雰囲気に合う直営店舗の案内や条件について聞いてみたいです。',
    },
    {
      label: '見学・体入の相談',
      text: '無理のないペースで検討したいです。私服見学や1日体験入店の流れを教えてください。',
    },
  ],
  shops: [
    {
      label: '合う通り・店舗を相談',
      text: 'メイン通り・青春通り・裏通りの中で、自分の雰囲気や希望シフトに合いそうなお店を聞いてみたいです。',
    },
    {
      label: '年齢・未経験の店舗相談',
      text: '年齢層や未経験スタートに合いやすい直営店舗の特徴について教えていただけますか？',
    },
    {
      label: '見学・条件確認だけ',
      text: '応募前に店舗の雰囲気やルールを確認したいです。まずは相談・見学だけでも大丈夫ですか？',
    },
  ],
  workstyle: [
    {
      label: '週1日・昼シフト相談',
      text: '週1日や昼間シフト（10:00〜16:00など）での働き方について相談してみたいです。',
    },
    {
      label: 'Wワーク・副業の相談',
      text: '本業と掛け持ち（Wワーク）を検討しています。希望の日時だけで無理なく働けますか？',
    },
    {
      label: '短期・集中シフト相談',
      text: '連休や一定期間だけ集中して働くことは可能でしょうか？シフトの組み方を聞きたいです。',
    },
  ],
  requirements: [
    {
      label: '応募条件・採用基準の確認',
      text: '満20歳以上です。未経験や自分の年齢・体型でも応募できるか、まず相談だけしてもいいですか？',
    },
    {
      label: '住民票・パスポート確認',
      text: '面接や体験入店に必要な書類（住民票やパスポート）について事前に確認したいです。',
    },
    {
      label: '見学・お話だけ希望',
      text: '募集要項を見ました。まずは私服で説明や見学だけお願いすることはできますか？',
    },
  ],
  dekasegi: [
    {
      label: '個室寮の空き・条件確認',
      text: '地方からの出稼ぎを検討しています。個室寮の空き状況や利用条件を事前に教えてください。',
    },
    {
      label: '交通費サポートの確認',
      text: '出発地からの交通費サポートの支給条件や、最低滞在日数の目安を確認したいです。',
    },
    {
      label: '短期滞在スケジュール相談',
      text: '数日〜数週間の短期滞在を希望しています。おすすめの時期や持ち物を相談できますか？',
    },
  ],
  safety: [
    {
      label: '身バレ・顔出しなし確認',
      text: '周囲に知られずに働きたいです。Web顔出しなしや私服通勤など身バレ対策の詳細を聞きたいです。',
    },
    {
      label: '住民税・副業対策の確認',
      text: '会社員（OL）の副業を検討しています。住民税の普通徴収や郵送物配慮について確認したいです。',
    },
    {
      label: '防犯・衛生ルールの確認',
      text: '店内の防犯体制や仲居さんの見守り、キス禁止・衛生管理のルールについて事前に質問したいです。',
    },
  ],
};

export default function LineQuickTemplateBox({ context = 'blog' }: LineQuickTemplateBoxProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const templates = TEMPLATES_BY_CONTEXT[context];

  const handleCopy = async (text: string, idx: number) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedIdx(idx);
      window.setTimeout(() => {
        setCopiedIdx((prev) => (prev === idx ? null : prev));
      }, 2400);
    } catch {
      setCopiedIdx(null);
    }
  };

  return (
    <div className="mt-5 max-w-xl mx-auto text-left bg-[#FFF9FB] border border-[#F0E5EA] rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs sm:text-[13px] font-bold text-[#35313A] flex items-center gap-1.5">
          <LucideIcon name="Copy" size={14} className="text-[#D94B7A] shrink-0" />
          <span>そのまま使える初回LINE相談文例（1タップでコピー）</span>
        </p>
        <span className="text-[11px] font-semibold text-[#9D3B5E]">
          初回は本名・顔写真不要
        </span>
      </div>

      <div className="space-y-2">
        {templates.map((tpl, idx) => {
          const isCopied = copiedIdx === idx;
          return (
            <button
              key={tpl.label}
              type="button"
              onClick={() => handleCopy(tpl.text, idx)}
              className="w-full text-left p-2.5 sm:p-3 rounded-xl bg-white hover:bg-[#FCE8EF]/40 border border-[#F0E5EA] hover:border-[#D94B7A]/40 transition-colors flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0">
                <span className="inline-block text-[10px] font-bold text-[#D94B7A] mb-0.5">
                  {tpl.label}
                </span>
                <p className="text-xs text-[#35313A] leading-relaxed break-words">
                  「{tpl.text}」
                </p>
              </div>
              <span
                className={`shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-lg border mt-0.5 whitespace-nowrap ${
                  isCopied
                    ? 'bg-[#06C755]/10 text-[#059640] border-[#06C755]/30'
                    : 'bg-[#FFF9FB] text-[#D94B7A] border-[#F0E5EA]'
                }`}
              >
                {isCopied ? 'コピー済' : 'コピー'}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#85818A] leading-relaxed">
        ※コピー後に上のLINEボタンから貼り付けて送信できます。質問だけ・見学希望だけでも構いません。
      </p>
    </div>
  );
}
