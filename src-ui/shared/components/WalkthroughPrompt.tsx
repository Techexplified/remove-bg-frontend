import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "../styles/walkthrough.css";

interface WalkthroughPromptProps {
  saving: boolean;
  onStart: () => void;
  onNotNow: () => void;
}

export function WalkthroughPrompt({
  saving,
  onStart,
  onNotNow,
}: WalkthroughPromptProps) {
  const startButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    startButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onNotNow();
        return;
      }
      if (event.key !== "Tab") return;
      const buttons = document.querySelectorAll<HTMLButtonElement>(
        ".walkthrough-welcome-card button:not(:disabled)"
      );
      if (!buttons.length) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onNotNow]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="walkthrough-layer walkthrough-welcome-layer">
      <div className="walkthrough-scrim walkthrough-scrim-full" />
      <section
        className="walkthrough-welcome-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-welcome-title"
        aria-describedby="walkthrough-welcome-description"
      >
        <div className="walkthrough-welcome-eyebrow">A QUICK INTRODUCTION</div>
        <h2 id="walkthrough-welcome-title">Want a quick tour?</h2>
        <p id="walkthrough-welcome-description">
          Take a short look at the Home screen and Edit Studio. You can replay it from Account whenever you need.
        </p>
        <div className="walkthrough-welcome-actions">
          <button
            ref={startButtonRef}
            type="button"
            className="walkthrough-skip"
            onClick={onNotNow}
            disabled={saving}
          >
            Not now
          </button>
          <button
            type="button"
            className="walkthrough-next"
            onClick={onStart}
            disabled={saving}
          >
            {saving ? "Saving..." : "Start tour"}
          </button>
        </div>
      </section>
    </div>,
    document.body
  );
}
