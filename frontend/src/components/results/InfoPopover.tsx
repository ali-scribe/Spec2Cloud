/**
 * The (i) control next to a key figure (Requirement 15.10): names the API
 * field the figure comes from and the assumption behind it. Built on the
 * shared Popover, so Esc and an outside click close it and focus returns.
 */
import { Popover } from "../ui/Popover";

export interface InfoPopoverProps {
  /** The figure's visible label, for example "Priced services". */
  figure: string;
  /** The API field, for example "costs.coverage.priced_services". */
  field: string;
  assumption: string;
}

export function InfoPopover({ figure, field, assumption }: InfoPopoverProps) {
  return (
    <Popover label={`About ${figure}`} title={figure}>
      <p>
        From <code className="font-mono text-text">{field}</code> in the API response.
      </p>
      <p className="mt-1">{assumption}</p>
    </Popover>
  );
}
