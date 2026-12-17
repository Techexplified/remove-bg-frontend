import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { SectionId, ModalKind, Toast, ProcessingState } from "../../shared/types/features";
import type { FeatureId, PackId, ExitFeedbackTrigger } from "../../shared/types/api";
import type { EditTab } from "../../features/edit-studio/types";

interface CheckoutOverlay {
  visible: boolean;
  type: "plan" | "topup";
  stage: "verifying" | "confirmed" | "failed";
  message?: string;
}

export type TopUpStage = "pick" | "waiting" | "success" | "failed";
export type TopUpFailureStatus = "failed" | "cancelled" | "expired" | "start_failed" | "timeout";

interface TopUpCheckoutState {
  stage: TopUpStage;
  packId: PackId;
  checkoutUrl: string | null;
  addedCredits: number;
  errorMessage?: string | null;
  failureStatus: TopUpFailureStatus | null;
  failureCode: string | null;
}

export type ModalContext = "out_of_credits" | "upgrade" | "apply_premium";

interface UIState {
  activeSection: SectionId;
  activeAIFeature: FeatureId | null;
  modal: { kind: ModalKind; featureId?: FeatureId; context?: ModalContext };
  processing: ProcessingState;
  toasts: Toast[];
  lastRunFeatureId: FeatureId | null;
  lastRunOptions: Record<string, string | undefined>;
  checkoutOverlay: CheckoutOverlay;
  topupCheckout: TopUpCheckoutState;
  sessionUseCount: number;  // tracks successful feature uses this session (for review prompt)
  showExitIntent: boolean;  // set true when paywall dismissed without upgrade
  previewReturnSection?: SectionId;
  editReturnSection?: SectionId;
  initialEditTab: EditTab | null;
  exitFeedbackPrompt: { trigger: ExitFeedbackTrigger; returnToSection?: SectionId } | null;
}

const initialState: UIState = {
  activeSection: "features",
  activeAIFeature: null,
  modal: { kind: "none" },
  processing: { stage: "idle" },
  toasts: [],
  lastRunFeatureId: null,
  lastRunOptions: {},
  checkoutOverlay: { visible: false, type: "topup", stage: "verifying" },
  topupCheckout: {
    stage: "pick",
    packId: "small",
    checkoutUrl: null,
    addedCredits: 55,
    errorMessage: null,
    failureStatus: null,
    failureCode: null,
  },
  sessionUseCount: 0,
  showExitIntent: false,
  previewReturnSection: "features",
  editReturnSection: "features",
  initialEditTab: null,
  exitFeedbackPrompt: null,
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setSection: (s, a: PayloadAction<SectionId>) => {
      if (a.payload === "edit_studio" && s.activeSection !== "edit_studio") {
        s.editReturnSection = s.activeSection;
      }
      s.activeSection = a.payload;
      s.modal = { kind: "none" };
    },
    setAIFeature: (s, a: PayloadAction<FeatureId | null>) => { s.activeAIFeature = a.payload; },
    openModal: (s, a: PayloadAction<{ kind: ModalKind; featureId?: FeatureId; context?: ModalContext }>) => {
      s.modal = a.payload;
      if (a.payload.kind === "topup") {
        s.topupCheckout = {
          stage: "pick",
          packId: "small",
          checkoutUrl: null,
          addedCredits: 55,
          errorMessage: null,
          failureStatus: null,
          failureCode: null,
        };
      }
    },
    closeModal: (s) => { s.modal = { kind: "none" }; },
    setProcessing: (s, a: PayloadAction<ProcessingState>) => { s.processing = a.payload; },
    addToast: (s, a: PayloadAction<Toast>) => { s.toasts.push(a.payload); },
    removeToast: (s, a: PayloadAction<string>) => { s.toasts = s.toasts.filter(t => t.id !== a.payload); },
    setLastRun: (s, a: PayloadAction<{ featureId: FeatureId; options: Record<string, string | undefined> }>) => {
      s.lastRunFeatureId = a.payload.featureId;
      s.lastRunOptions = a.payload.options;
    },
    setCheckoutOverlay: (s, a: PayloadAction<Partial<CheckoutOverlay> & { visible: boolean }>) => {
      s.checkoutOverlay = { ...s.checkoutOverlay, ...a.payload };
    },
    setTopupCheckout: (s, a: PayloadAction<Partial<TopUpCheckoutState>>) => {
      s.topupCheckout = { ...s.topupCheckout, ...a.payload };
    },
    incrementUseCount: (s) => { s.sessionUseCount += 1; },
    setShowExitIntent: (s, a: PayloadAction<boolean>) => { s.showExitIntent = a.payload; },
    setPreviewReturnSection: (s, a: PayloadAction<SectionId | undefined>) => {
      s.previewReturnSection = a.payload;
    },
    setInitialEditTab: (s, a: PayloadAction<EditTab | null>) => {
      s.initialEditTab = a.payload;
    },
    openExitFeedback: (
      s,
      a: PayloadAction<{ trigger: ExitFeedbackTrigger; returnToSection?: SectionId }>
    ) => {
      s.exitFeedbackPrompt = a.payload;
    },
    closeExitFeedback: (s) => {
      s.exitFeedbackPrompt = null;
    },
  },
});

export const {
  setSection,
  setAIFeature,
  openModal,
  closeModal,
  setProcessing,
  addToast,
  removeToast,
  setLastRun,
  setCheckoutOverlay,
  setTopupCheckout,
  incrementUseCount,
  setShowExitIntent,
  setPreviewReturnSection,
  setInitialEditTab,
  openExitFeedback,
  closeExitFeedback,
} = uiSlice.actions;
export default uiSlice.reducer;
