/**
 * The API's own signal that a Gemini diagram was replaced with the safe default.
 *
 * `spec2cloud/gemini.py` `_finish` appends exactly one notice when
 * `validate_mermaid` rejects Gemini's diagram:
 *   f"The diagram from Gemini was replaced with a safe default ({reason})."
 * where `reason` is one of the fixed literals in `spec2cloud/mermaid.py`.
 * The backend then re-validates the already-safe diagram, so `diagram.valid`
 * stays true for that result; this notice is the authoritative record.
 * Only the whole notice counts: no substring, case-folded or trimmed match,
 * and the diagram strings themselves are never compared.
 */
export const DIAGRAM_REPLACED_PREFIX = "The diagram from Gemini was replaced with a safe default (";
export const DIAGRAM_REPLACED_SUFFIX = ").";

/** True when `notice` is exactly the core's diagram-replacement notice with a non-empty one-line reason. */
export function isDiagramReplacedNotice(notice: string): boolean {
  if (!notice.startsWith(DIAGRAM_REPLACED_PREFIX) || !notice.endsWith(DIAGRAM_REPLACED_SUFFIX)) return false;
  const reason = notice.slice(DIAGRAM_REPLACED_PREFIX.length, notice.length - DIAGRAM_REPLACED_SUFFIX.length);
  return reason.length > 0 && reason.trim() === reason && !/[\r\n()]/.test(reason);
}

/** True when any API notice records that the diagram was replaced. */
export function diagramWasReplaced(notices: readonly string[]): boolean {
  return notices.some(isDiagramReplacedNotice);
}
