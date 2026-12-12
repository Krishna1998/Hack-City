import { Loader2, RotateCcw, RefreshCw, X } from 'lucide-react';
import type { ChronicleEdition, ChronicleOutcome } from '../types/simulation';

interface ChronicleEndingModalProps {
  open: boolean;
  outcome: ChronicleOutcome;
  edition: ChronicleEdition | null;
  loading: boolean;
  error: string | null;
  stats: {
    credits: number;
    cityReputation: number;
    questsCompleted: number;
    cluesCount: number;
    cityTime: string;
    weather: string;
  };
  onPlayAgain: () => void;
  onRetry: () => void;
  onContinueRoam: () => void;
}

export function ChronicleEndingModal({
  open,
  outcome,
  edition,
  loading,
  error,
  stats,
  onPlayAgain,
  onRetry,
  onContinueRoam,
}: ChronicleEndingModalProps) {
  if (!open) return null;

  const isVictory = outcome === 'vault_victory';
  const repDisplay =
    stats.cityReputation > 0
      ? `+${stats.cityReputation}`
      : `${stats.cityReputation}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="chronicle-masthead"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
    >
      <article className="relative w-full max-w-4xl my-auto bg-[#F7F3EA] text-[#1C1917] border border-[#C8BFA8] shadow-[0_28px_80px_rgba(0,0,0,0.65)] rounded-sm overflow-hidden">
        {/* Archival Masthead */}
        <header className="px-5 sm:px-9 pt-6 sm:pt-8 pb-4 border-b-2 border-[#1C1917]">
          <div className="flex items-center justify-between gap-4 text-[11px] sm:text-xs font-sans uppercase tracking-[0.18em] text-[#57534E] pb-3 border-b border-[#D6CEBE]">
            <span>
              {edition?.editionTag ||
                (isVictory ? 'SPECIAL MIDNIGHT EDITION' : 'FIVE-STAR EXTRA EDITION')}
            </span>
            <span className="hidden sm:inline">
              {stats.cityTime} · {stats.weather} · Hack City Metro Desk
            </span>
            <button
              type="button"
              onClick={onContinueRoam}
              aria-label="Close newspaper and return to city"
              className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1C1917] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917] rounded px-1 py-0.5 whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>

          <div className="text-center pt-4 pb-2">
            <h1
              id="chronicle-masthead"
              className="text-3xl sm:text-5xl font-bold tracking-tight text-[#171412]"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              The Hack City Chronicle
            </h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-sans text-[#57534E]">
              <span
                className={`font-semibold uppercase tracking-widest ${
                  isVictory ? 'text-[#78350F]' : 'text-[#9A1C26]'
                }`}
              >
                {isVictory ? 'Downtown Vault Finale Complete' : 'Busted at Five Stars'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Legacy: {edition?.cityVerdictTitle || (isVictory ? 'Midnight Legend' : 'Most Wanted')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Price: 5₡</span>
            </div>
          </div>
        </header>

        {/* Body Content */}
        <div className="px-5 sm:px-9 py-6 sm:py-7 max-h-[68vh] overflow-y-auto">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-[#78350F]" />
              <p
                className="text-lg font-semibold text-[#1C1917]"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Going to press at the Hack City Chronicle...
              </p>
              <p className="text-sm text-[#57534E] max-w-md">
                Our midnight reporters are compiling witness statements from across Vice Strip based on your reputation, alliances, and final run.
              </p>
            </div>
          ) : error ? (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-4">
              <p
                className="text-xl font-bold text-[#9A1C26]"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Press Wire Interrupted
              </p>
              <p className="text-sm text-[#44403C] max-w-md leading-relaxed">
                {error}
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#1C1917] text-[#F7F3EA] hover:bg-[#292524] transition-colors rounded-sm whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Edition</span>
              </button>
            </div>
          ) : edition ? (
            <div className="space-y-6">
              {/* Tier 1: Dominant Lead Headline & Deck */}
              <div className="border-b border-[#D6CEBE] pb-5">
                <h2
                  className="text-2xl sm:text-4xl font-bold leading-tight text-[#171412] [text-wrap:balance]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {edition.headline}
                </h2>
                <p
                  className="mt-2.5 text-base sm:text-lg text-[#44403C] leading-snug italic"
                  style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}
                >
                  {edition.subheadline}
                </p>
              </div>

              {/* Tier 2: Asymmetric Editorial Columns (70% Narrative / 30% City Ledger & NPC Fates) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                <div className="lg:col-span-8 space-y-5">
                  <div
                    className="space-y-4 text-[15px] sm:text-base text-[#292524] leading-[1.75]"
                    style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}
                  >
                    {edition.leadStory.map((para, idx) => (
                      <p
                        key={idx}
                        className={
                          idx === 0
                            ? 'first-letter:text-5xl first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#171412]'
                            : ''
                        }
                      >
                        {para}
                      </p>
                    ))}
                  </div>

                  {/* Pull Quote framed cleanly with top/bottom hairline rules */}
                  <blockquote className="py-4 border-y border-[#C8BFA8] my-2">
                    <p
                      className="text-lg sm:text-xl italic text-[#171412] leading-snug"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      &ldquo;{edition.epilogueQuote}&rdquo;
                    </p>
                    <footer className="mt-2 text-xs font-sans uppercase tracking-wider text-[#57534E]">
                      — {edition.quoteSpeaker}, {edition.quoteRole}
                    </footer>
                  </blockquote>
                </div>

                {/* Right Margin Column: Final Run Ledger & District Witness Reactions */}
                <aside className="lg:col-span-4 lg:border-l lg:border-[#D6CEBE] lg:pl-6 space-y-5">
                  <div>
                    <h3 className="text-xs font-sans font-semibold uppercase tracking-[0.16em] text-[#57534E] pb-2 border-b border-[#D6CEBE]">
                      Final City Ledger
                    </h3>
                    <dl className="mt-3 space-y-2.5 text-sm">
                      <div className="flex items-baseline justify-between gap-2 border-b border-[#E7E0D0] pb-2">
                        <dt className="text-[#57534E]">Final Credits</dt>
                        <dd className="font-mono font-semibold text-[#171412] tabular-nums">
                          {stats.credits.toLocaleString()}₡
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 border-b border-[#E7E0D0] pb-2">
                        <dt className="text-[#57534E]">City Reputation</dt>
                        <dd className="font-mono font-semibold text-[#171412] tabular-nums">
                          {repDisplay}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 border-b border-[#E7E0D0] pb-2">
                        <dt className="text-[#57534E]">Contracts Closed</dt>
                        <dd className="font-mono font-semibold text-[#171412] tabular-nums">
                          {stats.questsCompleted}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-[#57534E]">Intel Clues</dt>
                        <dd className="font-mono font-semibold text-[#171412] tabular-nums">
                          {stats.cluesCount}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {edition.npcFates.length > 0 && (
                    <div>
                      <h3 className="text-xs font-sans font-semibold uppercase tracking-[0.16em] text-[#57534E] pb-2 border-b border-[#D6CEBE]">
                        Around Vice Strip
                      </h3>
                      <ul className="mt-3 space-y-3">
                        {edition.npcFates.map((fate, idx) => (
                          <li
                            key={`${fate.npcName}-${idx}`}
                            className="border-b border-[#E7E0D0] last:border-b-0 pb-2.5 last:pb-0"
                          >
                            <div className="text-xs font-sans font-semibold text-[#171412]">
                              {fate.npcName}{' '}
                              <span className="font-normal text-[#78716C]">
                                · {fate.role}
                              </span>
                            </div>
                            <p
                              className="mt-0.5 text-xs text-[#44403C] leading-relaxed"
                              style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}
                            >
                              {fate.verdict}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </aside>
              </div>
            </div>
          ) : null}
        </div>

        {/* Editorial Footer Action Strip */}
        <footer className="px-5 sm:px-9 py-4 bg-[#EFE9DC] border-t border-[#C8BFA8] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-sans text-[#57534E]">
            The Hack City Chronicle · Printed at Midnight
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onContinueRoam}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-[#292524] border border-[#A89F8D] hover:bg-[#E5DEC9] transition-colors rounded-sm whitespace-nowrap"
            >
              Keep Exploring
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold bg-[#171412] text-[#F7F3EA] hover:bg-[#2E2925] transition-colors rounded-sm whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
}
