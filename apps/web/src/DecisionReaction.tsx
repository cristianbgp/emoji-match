import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import { AnimatePresence, m, useIsPresent, useReducedMotion } from "motion/react";
import type { MatchResult } from "./api/generated";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "./components/ui/popover";
import { CandidateDetails } from "./CandidateDetails";
import { emojiPop, fade, press } from "./motion";
import type { EmojiRendering } from "./emoji-rendering";
import { NativeEmoji } from "./NativeEmoji";

function percentage(value: number | null | undefined) {
  return value == null ? "—" : `${(value * 100).toFixed(1)}%`;
}

export function DecisionReaction({ result, rendering, warningId }: { result: MatchResult | null; rendering: EmojiRendering; warningId: string }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const name = result?.name ?? (result?.status === "refused" ? "Selection declined" : "No clear match");
  const symbol = result?.emoji ?? (result?.status === "refused" ? "—" : "?");
  const displayWarning = Boolean(result?.emoji && rendering === "suspect");
  const selected = result?.candidates.find((candidate) => candidate.id === result.id);
  const alternatives = [...(result?.candidates ?? [])].filter((candidate) => candidate.id !== result?.id)
    .sort((a, b) => (b.probability ?? -1) - (a.probability ?? -1)).slice(0, 3);

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger className="reaction-button" disabled={!result} aria-busy={!result}
      data-display-warning={displayWarning || undefined} aria-describedby={displayWarning ? warningId : undefined}
      aria-label={result ? `View ${name} decision` : "Choosing an emoji"}
      render={<m.button whileTap={reduce || !result ? undefined : { scale: .96 }} transition={press} />}>
      <span className="reaction-content">
        <AnimatePresence>
          {!result ? <PendingReaction key="pending" /> : <m.span key="emoji" className="reaction-glyph" aria-hidden="true"
            initial={{ opacity: 0, transform: reduce ? "none" : "scale(0.8)" }}
            animate={{ opacity: 1, transform: reduce ? "none" : ["scale(0.8)", "scale(1.2)", "scale(1)"] }}
            transition={reduce ? fade : { ...emojiPop, opacity: fade }}>{displayWarning ? <TriangleAlert className="emoji-fallback-icon" /> : <span className="native-emoji">{symbol}</span>}</m.span>}
        </AnimatePresence>
      </span>
    </PopoverTrigger>
    <AnimatePresence>
    {open && result && <PopoverContent keepMounted className="decision-popover" side="top" align="end" sideOffset={10}
      collisionPadding={12} positionMethod="fixed"
      render={<m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        exit={{ opacity: 0 }} transition={fade} />}>
      <div className="decision-scroll">
        <div className="decision-heading">
          <span className="decision-emoji" aria-hidden="true">{displayWarning ? <TriangleAlert className="emoji-fallback-icon" /> : <span className="native-emoji">{symbol}</span>}</span>
          <PopoverHeader>
            <PopoverTitle>Decision details</PopoverTitle>
            <PopoverDescription className="decision-name">{name}</PopoverDescription>
          </PopoverHeader>
          <PopoverPrimitive.Close className="close-decision" aria-label="Close decision"
            render={<m.button whileTap={reduce ? undefined : { scale: .96 }} transition={press} />}><X aria-hidden="true" /></PopoverPrimitive.Close>
        </div>
        {displayWarning && <p className="decision-display-warning">Your device may not support this emoji. The selected match is <strong>{name}</strong>.</p>}
        <blockquote className="decision-message">{result.message}</blockquote>
        {result.status === "refused" ? <p className="decision-explanation">The model declined to select an emoji.</p> : <>
          <dl className="decision-scores" aria-label="Decision scores">
            <div><dt>Option probability</dt><dd>{percentage(selected?.probability)}</dd></div>
            <div><dt>Decision confidence</dt><dd>{percentage(result.confidence)}</dd></div>
            <div><dt>Search similarity</dt><dd>{selected?.similarity.toFixed(3) ?? "—"}</dd></div>
          </dl>
          {alternatives.length > 0 && <div className="decision-alternatives">
            <h3>Other candidates</h3>
            <ul aria-label="Other candidates">{alternatives.map((candidate) => <li key={candidate.id}>
              <span aria-hidden="true" className="alternative-emoji"><NativeEmoji emoji={candidate.emoji} name={candidate.name} /></span>
              <span className="alternative-name">{candidate.name}</span>
              <span>{percentage(candidate.probability)}</span>
            </li>)}</ul>
          </div>}
          <p className="decision-footnote">Model estimates, not measured accuracy. {result.candidates.length} candidates · {(result.elapsedMs / 1000).toFixed(2)}s</p>
        </>}
        <CandidateDetails result={result} />
      </div>
    </PopoverContent>}
    </AnimatePresence>
  </Popover>;
}

function PendingReaction() {
  const reduce = useReducedMotion();
  const present = useIsPresent();
  const idle = !reduce && present;
  return <m.span className="reaction-pending" role={present ? "status" : undefined}
    aria-label="Choosing an emoji" aria-hidden={!present} style={{ pointerEvents: "none" }}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
    <span aria-hidden="true" className="typing-dots">{[0, 1, 2].map((index) => <m.i key={index}
      animate={{
        opacity: idle ? [.5, 1, .5, .5] : .65,
        transform: idle ? ["translateY(0px)", "translateY(-3px)", "translateY(0px)", "translateY(0px)"] : "translateY(0px)",
      }}
      transition={idle ? {
        type: "tween", duration: 1.05, repeat: Infinity, delay: index * .14,
        times: [0, .22, .44, 1], ease: "easeInOut",
      } : { duration: reduce ? 0 : .1 }} />)}</span>
  </m.span>;
}
