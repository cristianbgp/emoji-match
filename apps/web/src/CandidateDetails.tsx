import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { m, useReducedMotion } from "motion/react";
import type { MatchResult } from "./api/generated";
import { settle } from "./motion";
import { NativeEmoji } from "./NativeEmoji";

export function CandidateDetails({ result }: { result: MatchResult }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const candidates = [...result.candidates].sort((a, b) => (b.probability ?? -1) - (a.probability ?? -1));
  return <details className="candidate-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>All candidates<m.span className="candidate-chevron" aria-hidden="true"
      animate={{ rotate: open ? 180 : 0 }} transition={reduce ? { duration: 0 } : settle}><ChevronDown /></m.span></summary>
    {open && <div className="candidate-body">
      <p>The full base catalog is searched first. Decisions selects from these candidates. Its option probabilities and the search similarity are separate signals; neither is measured accuracy.</p>
      <div className="candidate-table-wrap"><table>
        <caption className="sr-only">Candidates considered for this message</caption>
        <thead><tr><th scope="col">Emoji</th><th scope="col">Name</th><th scope="col">Option probability</th><th scope="col">Search similarity</th></tr></thead>
        <tbody>{candidates.map((candidate) => <tr key={candidate.id} data-selected={candidate.id === result.id}>
          <td><NativeEmoji emoji={candidate.emoji} name={candidate.name} decorative={false} /></td><td>{candidate.name}</td>
          <td>{candidate.probability === null ? "—" : `${(candidate.probability * 100).toFixed(1)}%`}</td>
          <td>{candidate.similarity.toFixed(3)}</td>
        </tr>)}</tbody>
      </table></div>
    </div>}
  </details>;
}
