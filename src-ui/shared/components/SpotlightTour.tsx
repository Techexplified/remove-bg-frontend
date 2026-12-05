import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Plan } from "../types/api";
import type { WalkthroughStep } from "../types/walkthrough";
import "../styles/walkthrough.css";

interface SpotlightTourProps {
  step: WalkthroughStep;
  index: number;
  total: number;
  plan: Plan | null;
  nextLabel: string;
  onNext: () => void;
  onPrevious: () => void;
  onSkip: () => void;
}

interface Box {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

interface Position {
  top: number;
  left: number;
}

export function SpotlightTour({
  step,
  index,
  total,
  plan,
  nextLabel,
  onNext,
  onPrevious,
  onSkip,
}: SpotlightTourProps) {
  const [box, setBox] = useState<Box | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<Position | null>(null);
  const tooltipRef = useRef<HTMLElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const description = step.description(plan);

  useEffect(() => {
    let active = true;
    let target: HTMLElement | null = null;
    let observer: ResizeObserver | null = null;
    let retryFrame = 0;
    let retryUntil = Date.now() + 3000;
    let didScrollIntoView = false;

    const updateBox = () => {
      if (!active) return;
      const element = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      if (!element) {
        setBox(null);
        if (Date.now() < retryUntil) {
          retryFrame = requestAnimationFrame(updateBox);
        }
        return;
      }

      const bounds = element.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) {
        setBox(null);
        if (Date.now() < retryUntil) {
          retryFrame = requestAnimationFrame(updateBox);
        }
        return;
      }

      const isOutsideViewport =
        bounds.top < 0 ||
        bounds.left < 0 ||
        bounds.bottom > window.innerHeight ||
        bounds.right > window.innerWidth;
      if (isOutsideViewport && !didScrollIntoView) {
        didScrollIntoView = true;
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
        retryFrame = requestAnimationFrame(updateBox);
        return;
      }

      if (!target) {
        target = element;
        if (typeof ResizeObserver !== "undefined") {
          observer = new ResizeObserver(updateBox);
          observer.observe(target);
        }
      }

      const pad = 5;
      const left = Math.max(0, bounds.left - pad);
      const top = Math.max(0, bounds.top - pad);
      const right = Math.min(window.innerWidth, bounds.right + pad);
      const bottom = Math.min(window.innerHeight, bounds.bottom + pad);
      setBox({ left, top, right, bottom, width: right - left, height: bottom - top });
    };

    updateBox();
    window.addEventListener("resize", updateBox);
    document.addEventListener("scroll", updateBox, true);

    return () => {
      active = false;
      cancelAnimationFrame(retryFrame);
      observer?.disconnect();
      window.removeEventListener("resize", updateBox);
      document.removeEventListener("scroll", updateBox, true);
    };
  }, [step.id, step.target]);

  useLayoutEffect(() => {
    const tooltip = tooltipRef.current;
    if (!tooltip) return;

    const bounds = tooltip.getBoundingClientRect();
    const margin = 12;
    const top = box
      ? box.bottom + margin + bounds.height <= window.innerHeight - margin
        ? box.bottom + margin
        : box.top - bounds.height - margin >= margin
          ? box.top - bounds.height - margin
          : Math.max(margin, (window.innerHeight - bounds.height) / 2)
      : Math.max(margin, (window.innerHeight - bounds.height) / 2);
    const desiredLeft = box
      ? box.left + box.width / 2 - bounds.width / 2
      : (window.innerWidth - bounds.width) / 2;
    const left = Math.max(
      margin,
      Math.min(desiredLeft, window.innerWidth - bounds.width - margin)
    );
    setTooltipPosition({ top, left });
  }, [box, step.id, description]);

  useEffect(() => {
    nextButtonRef.current?.focus();
  }, [step.id]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onSkip();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onNext();
      } else if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        onPrevious();
      } else if (event.key === "Tab") {
        const buttons = tooltipRef.current?.querySelectorAll<HTMLButtonElement>(
          "button:not(:disabled)"
        );
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [index, onNext, onPrevious, onSkip]);

  if (typeof document === "undefined") return null;

  const topScrim = box ? { left: 0, top: 0, width: "100%", height: box.top } : null;
  const bottomScrim = box
    ? {
        left: 0,
        top: box.bottom,
        width: "100%",
        height: Math.max(0, window.innerHeight - box.bottom),
      }
    : null;
  const leftScrim = box
    ? { left: 0, top: box.top, width: box.left, height: box.height }
    : null;
  const rightScrim = box
    ? {
        left: box.right,
        top: box.top,
        width: Math.max(0, window.innerWidth - box.right),
        height: box.height,
      }
    : null;

  return createPortal(
    <div className="walkthrough-layer">
      {box ? (
        <>
          <div className="walkthrough-scrim" style={topScrim ?? undefined} />
          <div className="walkthrough-scrim" style={bottomScrim ?? undefined} />
          <div className="walkthrough-scrim" style={leftScrim ?? undefined} />
          <div className="walkthrough-scrim" style={rightScrim ?? undefined} />
          <div
            className="walkthrough-focus"
            style={{
              top: box.top,
              left: box.left,
              width: box.width,
              height: box.height,
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="walkthrough-scrim walkthrough-scrim-full" />
      )}

      <section
        ref={tooltipRef}
        className={`walkthrough-card ${!box ? "walkthrough-card-centered" : ""}`}
        style={tooltipPosition ?? undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-title"
        aria-describedby="walkthrough-description"
      >
        <div className="walkthrough-progress">
          Step {index + 1} of {total}
        </div>
        <h2 id="walkthrough-title">{step.title}</h2>
        <p id="walkthrough-description">{description}</p>
        <div className="walkthrough-actions">
          <button type="button" className="walkthrough-skip" onClick={onSkip}>
            Skip tour
          </button>
          <div className="walkthrough-nav">
            {index > 0 && (
              <button type="button" className="walkthrough-back" onClick={onPrevious}>
                Back
              </button>
            )}
            <button
              ref={nextButtonRef}
              type="button"
              className="walkthrough-next"
              onClick={onNext}
            >
              {nextLabel}
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
}
