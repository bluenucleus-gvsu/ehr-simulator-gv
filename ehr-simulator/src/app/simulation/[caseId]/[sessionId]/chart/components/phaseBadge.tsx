/**
 * Phase badge shown only in faculty/admin preview for items
 * with phase > 1, indicating the simulation phase at which the item releases.
 */
export default function PhaseBadge({ phase }: { phase: number }) {
  return (
    <span className="w-fit shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-500">
      Phase {phase}
    </span>
  );
}
