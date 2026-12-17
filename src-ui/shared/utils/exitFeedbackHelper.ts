import type { PlanStatus } from "../types/api";

/**
 * Determines whether the 1-in-3 exit feedback form should be displayed.
 * Checks optional QA override (`localStorage.removebg_debug_exit_feedback`):
 *  - "force": always show during UI testing (ignores 1-in-3 cohort, 1-credit check, and shown flag)
 *  - "eligible": bypasses only the 1-in-3 cohort check
 */
export function isExitFeedbackEligible(status: PlanStatus | null | undefined): boolean {
  if (!status) return false;

  let qaMode: string | null = null;
  try {
    qaMode = localStorage.getItem("removebg_debug_exit_feedback");
  } catch {
    // Ignore storage access errors inside sandboxed iframes
  }

  if (qaMode === "force") return true;
  if (!status.feedbackPromptsEnabled) return false;
  if (status.exitFeedbackShown) return false;
  if ((status.creditsUsedTotal ?? 0) !== 1) return false;
  if (qaMode === "eligible") return true;
  return status.exitFeedbackEligible === true;
}
