import type { Plan } from "./api";

export const WALKTHROUGH_VERSION = 1;

export type WalkthroughChoice = "start" | "not_now";
export type WalkthroughStatus = "in_progress" | "completed" | "skipped";

export interface WalkthroughRecord {
  version: number;
  promptAnswered: boolean;
  choice: WalkthroughChoice | null;
  status: WalkthroughStatus | null;
}

export function parseWalkthroughRecord(value: unknown): WalkthroughRecord | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<WalkthroughRecord>;
  if (
    record.version !== WALKTHROUGH_VERSION ||
    typeof record.promptAnswered !== "boolean" ||
    (record.choice !== null && record.choice !== "start" && record.choice !== "not_now") ||
    (record.status !== null &&
      record.status !== "in_progress" &&
      record.status !== "completed" &&
      record.status !== "skipped")
  ) {
    return null;
  }
  return record as WalkthroughRecord;
}

export type WalkthroughStep = {
  id: string;
  target: string;
  section: "features" | "edit_studio";
  editTab?: "refine" | "magic_brush" | "filters" | "background" | "resize";
  title: string;
  description: (plan: Plan | null) => string;
};

export interface ActiveWalkthrough {
  step: WalkthroughStep;
  index: number;
  total: number;
  nextLabel: string;
  onNext: () => void;
  onPrevious: () => void;
  onSkip: () => void;
}
