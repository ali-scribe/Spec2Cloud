/**
 * Zoom for the explorer (Requirement 17.14): "+", "−" and "Fit" buttons. The
 * frame also handles the keys "+", "-" and "0" (see DiagramExplorer). Nothing
 * needs drag or pinch; the frame scrolls inside itself.
 */
import { Icon } from "../ui/Icon";
import { FOCUS_RING, MIN_TARGET, cx } from "../ui/styles";

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;
export const ZOOM_STEP = 0.25;

export function clampZoom(value: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(value / ZOOM_STEP) * ZOOM_STEP));
}

export interface ZoomControlsProps {
  zoom: number;
  onZoom: (zoom: number) => void;
  onFit: () => void;
}

const BUTTON = cx("inline-flex h-8 items-center justify-center gap-1 rounded-control border border-control px-2 text-sm text-text hover:bg-hover disabled:text-disabled", MIN_TARGET, FOCUS_RING);

export function ZoomControls({ zoom, onZoom, onFit }: ZoomControlsProps) {
  return (
    <div role="group" aria-label="Zoom" className="flex items-center gap-1">
      <button type="button" className={BUTTON} aria-label="Zoom in" disabled={zoom >= ZOOM_MAX} onClick={() => onZoom(clampZoom(zoom + ZOOM_STEP))}>
        <Icon name="zoom-in" />
        <span aria-hidden="true">+</span>
      </button>
      <button type="button" className={BUTTON} aria-label="Zoom out" disabled={zoom <= ZOOM_MIN} onClick={() => onZoom(clampZoom(zoom - ZOOM_STEP))}>
        <Icon name="zoom-out" />
        <span aria-hidden="true">{"\u2212"}</span>
      </button>
      <button type="button" className={BUTTON} onClick={onFit}>
        <Icon name="fit" />
        <span>Fit</span>
      </button>
    </div>
  );
}
