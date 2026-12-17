import { Image as ImageIcon, Palette, Paintbrush, Sparkles, Lock, Loader2, ChevronRight } from "lucide-react";
import "../../../shared/styles/v2/exit-whatnext.css";

interface Props {
  isOpen: boolean;
  otherCount: number;
  isCountingOther?: boolean;
  isFreePlan: boolean;
  isExportingMore?: boolean;
  onRemoveMore: () => void;
  onAddBackground: () => void;
  onRefineEdges: () => void;
  onApplyFilter: () => void;
  onDone: () => void;
}

export function WhatNextSheet({
  isOpen,
  otherCount,
  isCountingOther = false,
  isFreePlan,
  isExportingMore = false,
  onRemoveMore,
  onAddBackground,
  onRefineEdges,
  onApplyFilter,
  onDone,
}: Props) {
  if (!isOpen) return null;

  const batchCapNote =
    otherCount > 15
      ? `${otherCount} other images on page · loads first 15 · 1 credit each`
      : `${otherCount} other image${otherCount === 1 ? "" : "s"} on this page · 1 credit each`;

  return (
    <div className="v2-whatnext-backdrop" onClick={onDone}>
      <div
        className="v2-whatnext-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="What next"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="v2-whatnext-handle" />

        <div className="v2-whatnext-head">
          <h2 className="v2-whatnext-title">What next?</h2>
          <p className="v2-whatnext-sub">Keep going with this image or the rest of your page.</p>
        </div>

        <div className="v2-whatnext-list">
          {isCountingOther && otherCount === 0 && (
            <div className="v2-whatnext-row highlight is-loading">
              <div className="v2-whatnext-icon rose">
                <Loader2 size={15} className="spin" />
              </div>
              <div className="v2-whatnext-text">
                <span className="v2-whatnext-row-title">Checking this page for more images…</span>
                <span className="v2-whatnext-row-sub">1 credit per extra cutout</span>
              </div>
            </div>
          )}

          {otherCount > 0 && (
            <button
              type="button"
              className="v2-whatnext-row highlight"
              disabled={isExportingMore}
              onClick={onRemoveMore}
            >
              <div className="v2-whatnext-icon rose">
                {isExportingMore ? (
                  <Loader2 size={15} className="spin" />
                ) : (
                  <ImageIcon size={15} strokeWidth={2.1} />
                )}
              </div>
              <div className="v2-whatnext-text">
                <span className="v2-whatnext-row-title">
                  {isExportingMore
                    ? "Loading page images…"
                    : `Remove ${otherCount} more background${otherCount === 1 ? "" : "s"}`}
                </span>
                <span className="v2-whatnext-row-sub">{batchCapNote}</span>
              </div>
              <ChevronRight size={14} color="#94a3b8" />
            </button>
          )}

          <button
            type="button"
            className="v2-whatnext-row"
            disabled={isExportingMore}
            onClick={onAddBackground}
          >
            <div className="v2-whatnext-icon rose">
              <Palette size={15} strokeWidth={2.1} />
            </div>
            <div className="v2-whatnext-text">
              <span className="v2-whatnext-row-title">Add a background</span>
              <span className="v2-whatnext-row-sub">Solid colour or gradient</span>
            </div>
            {isFreePlan ? (
              <span className="v2-whatnext-lock-pill">
                <Lock size={10} strokeWidth={2.4} />
                Starter
              </span>
            ) : (
              <ChevronRight size={14} color="#94a3b8" />
            )}
          </button>

          <button
            type="button"
            className="v2-whatnext-row"
            disabled={isExportingMore}
            onClick={onRefineEdges}
          >
            <div className="v2-whatnext-icon rose">
              <Paintbrush size={15} strokeWidth={2.1} />
            </div>
            <div className="v2-whatnext-text">
              <span className="v2-whatnext-row-title">Refine edges</span>
              <span className="v2-whatnext-row-sub">No credit needed · clean up hair and edges</span>
            </div>
            <ChevronRight size={14} color="#94a3b8" />
          </button>

          <button
            type="button"
            className="v2-whatnext-row"
            disabled={isExportingMore}
            onClick={onApplyFilter}
          >
            <div className="v2-whatnext-icon rose">
              <Sparkles size={15} strokeWidth={2.1} />
            </div>
            <div className="v2-whatnext-text">
              <span className="v2-whatnext-row-title">Apply a filter</span>
              <span className="v2-whatnext-row-sub">No credit needed · brightness, contrast &amp; presets</span>
            </div>
            <ChevronRight size={14} color="#94a3b8" />
          </button>
        </div>

        <button
          type="button"
          className="v2-whatnext-done-btn"
          disabled={isExportingMore}
          onClick={onDone}
        >
          Done for now
        </button>
      </div>
    </div>
  );
}
