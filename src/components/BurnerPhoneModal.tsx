import { MessageSquare, PhoneCall, Smartphone, X } from 'lucide-react';
import { motion } from 'motion/react';
import { NPC_PROFILES } from '../data/npcs';
import type { NpcId, PhoneMessage, PhoneQuickReply } from '../types/simulation';

interface BurnerPhoneModalProps {
  open: boolean;
  messages: PhoneMessage[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onQuickReply: (msg: PhoneMessage, reply: PhoneQuickReply) => void;
  onOpenNpcChat: (npcId: NpcId) => void;
}

const CATEGORY_META: Record<
  PhoneMessage['category'],
  { label: string; colorClass: string }
> = {
  tip: { label: 'Street Tip', colorClass: 'text-cyan-300' },
  warning: { label: 'VCPD Warning', colorClass: 'text-amber-300' },
  gossip: { label: 'Gossip Chain', colorClass: 'text-fuchsia-300' },
  lie_caught: { label: 'Lie Exposed', colorClass: 'text-rose-400' },
  goal: { label: 'Personal Agenda', colorClass: 'text-emerald-300' },
  companion: { label: 'Crew Ping', colorClass: 'text-rose-300' },
};

export function BurnerPhoneModal({
  open,
  messages,
  onClose,
  onMarkAllRead,
  onQuickReply,
  onOpenNpcChat,
}: BurnerPhoneModalProps) {
  if (!open) return null;

  const unreadCount = messages.filter((m) => !m.read).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className="fixed bottom-16 left-4 z-40 w-[min(360px,calc(100vw-2rem))] max-h-[min(70vh,560px)] rounded-2xl bg-[#0D0A1B]/98 border border-cyan-400/30 shadow-2xl flex flex-col overflow-hidden backdrop-blur-md"
      role="dialog"
      aria-label="Hack City Burner Phone"
    >
      {/* Handset Header */}
      <div className="px-4 py-3 border-b border-slate-400/15 bg-[#090714] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Smartphone className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-white leading-tight truncate">
              Burner Phone
            </h2>
            <p className="text-[11px] text-slate-400 font-mono tabular-nums">
              {messages.length} texts · {unreadCount} unread
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-2 py-1 rounded-md text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/15 transition-colors"
            >
              Read all
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close burner phone"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Message Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <PhoneCall className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-400 leading-relaxed">
              No texts yet. Explore Hack City—NPCs will ping you with street tips,
              warnings, and gossip reactions.
            </p>
          </div>
        ) : (
          [...messages].reverse().map((msg) => {
            const sender = NPC_PROFILES[msg.fromNpcId];
            const cat = CATEGORY_META[msg.category] ?? CATEGORY_META.tip;
            const isAlert = msg.category === 'lie_caught' || msg.category === 'warning';
            return (
              <div
                key={msg.id}
                className={`rounded-xl p-3 border space-y-2 transition-colors ${
                  isAlert
                    ? 'bg-rose-950/35 border-rose-400/35'
                    : !msg.read
                      ? 'bg-[#17122E] border-cyan-400/35'
                      : 'bg-[#120E24] border-slate-400/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={sender.portraitUrl}
                      alt={sender.shortName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-md object-cover border border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {sender.shortName}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums text-slate-400">
                        <span className={cat.colorClass}>{cat.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{msg.cityTime}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNpcChat(msg.fromNpcId);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/5 hover:bg-cyan-500/20 text-[10px] font-medium text-cyan-200 transition-colors shrink-0"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>Chat</span>
                  </button>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{msg.text}</p>

                {msg.repliedWith ? (
                  <div className="pt-1.5 border-t border-slate-400/15 text-[11px] text-cyan-300/90">
                    You replied: &ldquo;{msg.repliedWith}&rdquo;
                  </div>
                ) : (
                  msg.quickReplies &&
                  msg.quickReplies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.quickReplies.map((qr) => (
                        <button
                          key={qr.label}
                          type="button"
                          onClick={() => onQuickReply(msg, qr)}
                          className="px-2.5 py-1 rounded-md bg-[#0B0917] hover:bg-cyan-500/20 border border-cyan-400/30 text-[11px] font-medium text-cyan-200 transition-colors"
                        >
                          {qr.label}
                        </button>
                      ))}
                    </div>
                  )
                )}
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}
