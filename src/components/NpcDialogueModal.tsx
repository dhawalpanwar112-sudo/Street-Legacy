import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  MapPin,
  MessageSquare,
  Target,
  User,
  X,
} from 'lucide-react';
import { ActiveNpcDialogue } from '../game/types';

interface NpcDialogueModalProps {
  dialogue: ActiveNpcDialogue;
  onAcceptMission: (missionId: string) => void;
  onBack?: () => void;
  onClose: () => void;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  dialogue,
  onAcceptMission,
  onBack,
  onClose,
}) => {
  const [replyText, setReplyText] = useState(dialogue.greeting);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  useEffect(() => {
    setReplyText(dialogue.greeting);
    setSelectedTopicId(null);
  }, [dialogue]);

  const isMissionGiver = dialogue.kind === 'mission_giver';

  return (
    <div
      data-testid="npc-dialogue-modal"
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-3 sm:p-6"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a0e17] shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 sm:gap-3 border-b border-white/10 bg-[#0e1422] px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              data-testid="npc-back-btn"
              onClick={onBack ?? onClose}
              aria-label="Back"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                isMissionGiver
                  ? 'border-amber-400/45 bg-amber-500/15 text-amber-300'
                  : 'border-sky-400/40 bg-sky-500/15 text-sky-300'
              }`}
            >
              {isMissionGiver ? <Target className="h-5 w-5" /> : <User className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-white truncate">
                  {dialogue.name}
                </h2>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isMissionGiver
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                      : 'border-sky-400/35 bg-sky-500/15 text-sky-300'
                  }`}
                >
                  {isMissionGiver ? 'Mission Contact' : 'Solis Citizen'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span>{dialogue.role}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-slate-500" />
                  {dialogue.district}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Conversation"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Speech & Dialogue Topics */}
        <div className="flex-1 overflow-y-auto apex-scroll space-y-4 p-4 sm:p-5">
          <div
            data-testid="npc-dialogue-reply"
            className="rounded-xl border border-white/12 bg-[#111726] p-4 text-sm text-slate-200 leading-relaxed"
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <MessageSquare className="h-3 w-3 text-sky-400" />
              <span>{dialogue.name} says</span>
            </div>
            &ldquo;{replyText}&rdquo;
          </div>

          {/* Conversation Topic Chips */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Conversation Options
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {dialogue.topics.map((topic) => {
                const active = selectedTopicId === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    data-testid={`npc-topic-${topic.id}`}
                    onClick={() => {
                      setSelectedTopicId(topic.id);
                      setReplyText(topic.reply);
                    }}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                        : 'border-white/12 bg-[#111622] text-slate-200 hover:border-white/25 hover:bg-white/8'
                    }`}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Open-World Mission Offer Card */}
          {dialogue.mission && (
            <div
              data-testid="npc-mission-card"
              className="rounded-xl border border-amber-400/35 bg-[#121725] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Open-World Contract
                  </div>
                  <h3 className="font-display text-base font-bold text-white mt-0.5">
                    {dialogue.mission.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-mono-num text-xs font-bold text-amber-300">
                    <Coins className="h-3.5 w-3.5" />+{dialogue.mission.rewardCredits.toLocaleString()} CR
                  </span>
                  <span className="rounded-lg border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 font-mono-num text-xs font-bold text-sky-300">
                    +{dialogue.mission.rewardXp} XP
                  </span>
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                {dialogue.mission.description}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                <div className="font-mono-num text-[11px] text-slate-400">
                  {dialogue.mission.stagesCount} Objectives
                  {dialogue.mission.timeLimitSec
                    ? ` · ${dialogue.mission.timeLimitSec}s Time Limit`
                    : ' · No Timer'}
                </div>

                {dialogue.mission.alreadyActive ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 font-display text-xs font-bold text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    MISSION IN PROGRESS
                  </span>
                ) : (
                  <button
                    type="button"
                    data-testid="accept-npc-mission-btn"
                    onClick={() => onAcceptMission(dialogue.mission!.id)}
                    className="min-h-[44px] rounded-xl bg-amber-500 px-5 py-2.5 font-display text-xs font-bold tracking-wider text-slate-950 hover:bg-amber-400 transition cursor-pointer"
                  >
                    {dialogue.mission.alreadyCompleted ? 'REPLAY CONTRACT' : 'ACCEPT MISSION'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-white/10 bg-[#0d1320] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-white/15 bg-white/8 px-5 py-2 font-display text-xs font-bold text-white hover:bg-white/15 transition cursor-pointer"
          >
            Leave Conversation
          </button>
        </div>
      </div>
    </div>
  );
};
