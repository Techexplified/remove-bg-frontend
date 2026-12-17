import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { closeExitFeedback, setSection } from "../../../app/slices/uiSlice";
import { markExitFeedbackShown } from "../../../app/slices/statusSlice";
import { submitFeedback } from "../../api/client";
import { usePluginBridgeContext } from "../../context/PluginBridgeContext";
import type { ExitFeedbackReason, ExitFeedbackTrigger } from "../../types/api";
import "../../styles/v2/exit-whatnext.css";

interface OptionDef {
  id: ExitFeedbackReason;
  label: string;
}

const CLOSE_BUTTON_OPTIONS: OptionDef[] = [
  { id: "got_what_i_needed", label: "I got what I needed" },
  { id: "result_not_quite_right", label: "The result wasn't quite right" },
  { id: "unsure_about_price", label: "I'm not sure about the price" },
  { id: "trying_other_tools", label: "I'm trying other tools" },
];

const LEAVE_PREVIEW_OPTIONS: OptionDef[] = [
  { id: "result_not_quite_right", label: "The result wasn't quite right" },
  { id: "unsure_about_price", label: "I'm not sure about the price" },
  { id: "trying_other_tools", label: "I'm trying other tools" },
  { id: "something_else", label: "Something else" },
];

export function ExitFeedbackModal() {
  const dispatch = useAppDispatch();
  const bridge = usePluginBridgeContext();
  const prompt = useAppSelector((s) => s.ui.exitFeedbackPrompt);
  const status = useAppSelector((s) => s.status.data);

  const [selectedReason, setSelectedReason] = useState<ExitFeedbackReason | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSelectedReason(null);
    setComment("");
    setSubmitting(false);
    setSubmitted(false);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [prompt?.trigger]);

  if (!prompt) return null;

  const isCloseTrigger = prompt.trigger === "close_button";
  const isSheetMode = !submitted && !isCloseTrigger;
  const options = isCloseTrigger ? CLOSE_BUTTON_OPTIONS : LEAVE_PREVIEW_OPTIONS;
  const plan = status?.plan ?? "free";
  const spendable = !status
    ? 0
    : status.credits + (plan === "pro" ? status.topupCreditsPro : status.topupCreditsStarter);

  const finishNavigation = (trigger: ExitFeedbackTrigger, returnTo?: typeof prompt.returnToSection) => {
    dispatch(closeExitFeedback());
    if (trigger === "close_button") {
      bridge.closePlugin();
    } else {
      dispatch(setSection(returnTo || "features"));
    }
  };

  const handleSkip = () => {
    if (submitting || submitted) return;
    dispatch(markExitFeedbackShown());
    void submitFeedback({
      type: "exit_feedback",
      trigger: prompt.trigger,
      action: "skipped",
    }).catch(() => {});
    finishNavigation(prompt.trigger, prompt.returnToSection);
  };

  const handleSend = async () => {
    if (!selectedReason || submitting || submitted) return;
    setSubmitting(true);
    dispatch(markExitFeedbackShown());

    const trimmedComment = isCloseTrigger ? comment.trim().slice(0, 280) : "";
    try {
      await submitFeedback({
        type: "exit_feedback",
        trigger: prompt.trigger,
        action: "answered",
        reason: selectedReason,
        ...(trimmedComment ? { comment: trimmedComment } : {}),
      });
    } catch {
      // Non-blocking: exit UX must still complete even on transient network errors
    }

    setSubmitting(false);
    setSubmitted(true);

    const capturedTrigger = prompt.trigger;
    const capturedReturn = prompt.returnToSection;
    timerRef.current = setTimeout(() => {
      finishNavigation(capturedTrigger, capturedReturn);
    }, 1200);
  };

  return (
    <div
      className={`v2-exit-overlay ${isSheetMode ? "is-sheet" : ""}`}
      role="dialog"
      aria-modal="true"
    >
      <div className={isSheetMode ? "v2-exit-sheet" : "v2-exit-card"}>
        {submitted ? (
          <div className="v2-exit-thanks">
            <div className="v2-exit-thanks-icon">
              <Check size={20} strokeWidth={2.6} />
            </div>
            <h2 className="v2-exit-thanks-title">Thanks for telling us</h2>
            <p className="v2-exit-thanks-sub">
              We read every answer and use it to improve RemoveBG.
              {isCloseTrigger && spendable > 0 && (
                <>
                  {" "}
                  You still have {spendable} credit{spendable === 1 ? "" : "s"} whenever you need
                  them.
                </>
              )}
            </p>
            {isCloseTrigger && <span className="v2-exit-closing-note">Closing…</span>}
          </div>
        ) : (
          <>
            {isCloseTrigger ? (
              <button
                type="button"
                className="v2-exit-dismiss-x"
                onClick={handleSkip}
                aria-label="Skip feedback"
                title="Skip"
              >
                <X size={15} strokeWidth={2.2} />
              </button>
            ) : (
              <div className="v2-whatnext-handle" />
            )}

            <div className={`v2-exit-header ${isSheetMode ? "is-left" : ""}`}>
              <h2 className="v2-exit-title">
                {isCloseTrigger ? "Quick question before you go" : "Not using this result?"}
              </h2>
              <p className="v2-exit-subtitle">
                {isCloseTrigger
                  ? "What made you stop here today?"
                  : "Tell us why in one tap. It helps us improve RemoveBG."}
              </p>
            </div>

            <div className="v2-exit-options">
              {options.map((opt) => {
                const selected = selectedReason === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`v2-exit-option ${selected ? "selected" : ""}`}
                    onClick={() => setSelectedReason(opt.id)}
                  >
                    <span className={`v2-exit-radio ${selected ? "selected" : ""}`}>
                      {selected && <Check size={10} strokeWidth={3} />}
                    </span>
                    <span className="v2-exit-option-label">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {isCloseTrigger && (
              <textarea
                className="v2-exit-textarea"
                placeholder="Tell us more (optional)"
                maxLength={280}
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            )}

            <div className="v2-exit-actions">
              <button
                type="button"
                className="v2-exit-send-btn"
                disabled={!selectedReason || submitting}
                onClick={() => void handleSend()}
              >
                {submitting ? "Sending…" : "Send"}
              </button>
              <button
                type="button"
                className="v2-exit-skip-btn"
                disabled={submitting}
                onClick={handleSkip}
              >
                Skip
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
