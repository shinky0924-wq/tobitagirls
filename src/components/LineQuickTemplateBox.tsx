import React, { useState } from 'react';
import LucideIcon from './LucideIcon';

type TemplateContext = 'beginner' | 'salary' | 'flow' | 'blog';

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
