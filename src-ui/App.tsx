import React, { useEffect, useCallback, useRef } from "react";
import { fetchCheckoutStatus } from "./shared/api/client";
import { motion, AnimatePresence } from "framer-motion";
import { Provider } from "react-redux";
import { store } from "./app/store";
import { useAppDispatch, useAppSelector } from "./app/hooks";
import { setProcessing, addToast, setLastRun, setCheckoutOverlay, setTopupCheckout, incrementUseCount, setSection, openModal, closeModal } from "./app/slices/uiSlice";
import { CheckoutOverlay } from "./shared/components/CheckoutOverlay";
import { ProcessingOverlay } from "./shared/components/ProcessingOverlay";
import { ToastStack } from "./shared/components/toasts/ToastStack";
import { TopUpModal } from "./shared/components/modals/TopUpModal";
import { FrozenTopUpModal } from "./shared/components/modals/FrozenTopUpModal";
import { PlanPickerModal } from "./shared/components/modals/PlanPickerModal";
import { PromptModal } from "./shared/components/modals/PromptModal";
import { FeatureOptionsModal } from "./shared/components/modals/FeatureOptionsModal";
import { ComingSoonModal } from "./shared/components/modals/ComingSoonModal";
import { FeaturePreviewModal } from "./shared/components/modals/FeaturePreviewModal";
import { BgStudioGatewayModal } from "./shared/components/modals/BgStudioGatewayModal";
import { WalkthroughPrompt } from "./shared/components/WalkthroughPrompt";
import { HomeScreen } from "./features/home/HomeScreen";
// import { FeaturesScreen } from "./features/features-screen/FeaturesScreen";
import { PreviewScreen } from "./features/preview/PreviewScreen";
import { ToolboxScreen } from "./features/toolbox/ToolboxScreen";
import { SettingsScreen } from "./features/settings/SettingsScreen";
import { BatchProcessScreen } from "./features/batch/BatchProcessScreen";
import { BatchResultsScreen } from "./features/batch/BatchResultsScreen";
import { ResizeExportScreen } from "./features/resize-export/ResizeExportScreen";
import { BackgroundStudioScreen } from "./features/background-studio/BackgroundStudioScreen";
import { EditStudioScreen } from "./features/edit-studio/EditStudioScreen";
import { HistoryScreen } from "./features/history/HistoryScreen";
import { PlaygroundScreen } from "./features/playground/PlaygroundScreen";
import { ExitIntentQuestion } from "./shared/components/feedback/ExitIntentQuestion";
import { ReviewPrompt } from "./shared/components/feedback/ReviewPrompt";
import { ExitFeedbackModal } from "./shared/components/modals/ExitFeedbackModal";
import { PluginBridgeProvider, usePluginBridgeContext } from "./shared/context/PluginBridgeContext";
import { useCheckoutWatcher } from "./shared/hooks/useCheckoutWatcher";
import { loadPlanStatus, deductCredits } from "./app/slices/statusSlice";
import { setOriginalUrl, setPreviewUrl, setUploadedImage, setUserIdentity } from "./app/slices/figmaSlice";
import { runFeature, resetSession, ApiError } from "./shared/api/client";
import { removeBackgroundLocal } from "./shared/utils/fallbackRemoval";
import { ALL_FEATURES, PRIMARY_FEATURE } from "./shared/types/featureData";
import type { FeatureDef, SectionId } from "./shared/types/features";
import type { FeatureId } from "./shared/types/api";
import {
  WALKTHROUGH_VERSION,
  type ActiveWalkthrough,
  type WalkthroughRecord,
  type WalkthroughStatus,
} from "./shared/types/walkthrough";
import { WALKTHROUGH_STEPS } from "./shared/components/walkthroughSteps";

// ── Loading screen shown while waiting for figma bridge to send user identity ──
function LoadingScreen() {
  return (
    <div style={{
      flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: 16, background: "var(--surface-1)", padding: 32
    }}>
      <div style={{ width: 40, height: 40, border: "3px solid var(--brand-border)", borderTopColor: "var(--brand)", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <div style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center" }}>
        Connecting to Figma…
      </div>
    </div>
  );
}

// ── Error screen shown if connection fails after timeout ──
function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div style={{
      flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: 14, background: "var(--surface-1)", padding: 32, textAlign: "center"
    }}>
      <div style={{ fontSize: 24 }}>⚠️</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>Couldn't connect</div>
      <div style={{ fontSize: 11, color: "var(--text-3)", lineHeight: 1.5 }}>
        The plugin couldn't verify your Figma account.<br />
        Try reloading the plugin.
      </div>
      <button className="btn btn-primary" onClick={onRetry} style={{ padding: "9px 20px" }}>
        ↻ Retry
      </button>
    </div>
  );
}

// ── Main app — only rendered after user identity is confirmed ──
function AppReady() {
  const dispatch = useAppDispatch();
  const activeSection = useAppSelector(s => s.ui.activeSection);
  const modal = useAppSelector(s => s.ui.modal);
  const uiProcessing = useAppSelector(s => s.ui.processing);
  const lastRunOptions = useAppSelector(s => s.ui.lastRunOptions);
  const { selection, uploadedImage, activeImageSource } = useAppSelector(s => s.figma);

  // AppReady is only mounted once hasReceivedUserId=true, so window.__figmaUserId
  // is already set by the time any of this fires.
  const status = useAppSelector(s => s.status.data);
  const hasSyncedWithServer = useAppSelector(s => s.status.hasSyncedWithServer);
  const checkoutWatcher = useCheckoutWatcher();
  const checkoutOverlay = useAppSelector(s => s.ui.checkoutOverlay);
  const topupStage = useAppSelector(s => s.ui.topupCheckout.stage);

  useEffect(() => {
    const isTopupWaiting = modal.kind === "topup" && topupStage === "waiting";
    if (!checkoutOverlay.visible && !isTopupWaiting && checkoutWatcher.isWatching) {
      checkoutWatcher.stop();
    }
  }, [checkoutOverlay.visible, modal.kind, topupStage, checkoutWatcher]);

  const bridge = usePluginBridgeContext();
  const [walkthroughRecord, setWalkthroughRecord] = React.useState<WalkthroughRecord | null>(null);
  const [walkthroughLoaded, setWalkthroughLoaded] = React.useState(false);
  const [welcomeOpen, setWelcomeOpen] = React.useState(false);
  const [savingWalkthroughChoice, setSavingWalkthroughChoice] = React.useState(false);
  const [walkthroughIndex, setWalkthroughIndex] = React.useState<number | null>(null);
  const lastFeatureRef = useRef<FeatureDef | null>(null);
  const lastInputBytesRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    let active = true;
    bridge.loadWalkthroughState()
      .then((record) => {
        if (!active) return;
        setWalkthroughRecord(record);
        setWalkthroughLoaded(true);
        setWelcomeOpen(!record?.promptAnswered);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setWalkthroughLoaded(true);
        dispatch(addToast({
          id: `walkthrough_load_error_${Date.now()}`,
          kind: "error",
          title: "Couldn't load walkthrough preference",
          message: error instanceof Error ? error.message : "The tour preference could not be loaded.",
        }));
      });
    return () => {
      active = false;
    };
  }, [bridge.loadWalkthroughState, dispatch]);

  const persistWalkthroughRecord = useCallback(async (record: WalkthroughRecord) => {
    setWalkthroughRecord(record);
    try {
      await bridge.saveWalkthroughState(record);
    } catch (error) {
      dispatch(addToast({
        id: `walkthrough_save_error_${Date.now()}`,
        kind: "error",
        title: "Couldn't save walkthrough preference",
        message: error instanceof Error ? error.message : "The tour preference could not be saved.",
      }));
    }
  }, [bridge.saveWalkthroughState, dispatch]);

  const makeWalkthroughRecord = useCallback((
    choice: WalkthroughRecord["choice"],
    tourStatus: WalkthroughStatus
  ): WalkthroughRecord => ({
    version: WALKTHROUGH_VERSION,
    promptAnswered: true,
    choice,
    status: tourStatus,
  }), []);

  const handleStartWalkthrough = useCallback(async () => {
    setSavingWalkthroughChoice(true);
    await persistWalkthroughRecord(makeWalkthroughRecord("start", "in_progress"));
    setWelcomeOpen(false);
    setWalkthroughIndex(0);
    dispatch(setSection("features"));
    setSavingWalkthroughChoice(false);
  }, [dispatch, makeWalkthroughRecord, persistWalkthroughRecord]);

  const handleNotNowWalkthrough = useCallback(async () => {
    setSavingWalkthroughChoice(true);
    await persistWalkthroughRecord(makeWalkthroughRecord("not_now", "skipped"));
    setWelcomeOpen(false);
    setSavingWalkthroughChoice(false);
  }, [makeWalkthroughRecord, persistWalkthroughRecord]);

  const handleReplayWalkthrough = useCallback(() => {
    void persistWalkthroughRecord(makeWalkthroughRecord("start", "in_progress"));
    setWelcomeOpen(false);
    setWalkthroughIndex(0);
    dispatch(setSection("features"));
  }, [dispatch, makeWalkthroughRecord, persistWalkthroughRecord]);

  const handleWalkthroughSkip = useCallback(() => {
    if (walkthroughIndex === null) return;
    setWalkthroughIndex(null);
    void persistWalkthroughRecord(
      makeWalkthroughRecord(walkthroughRecord?.choice ?? "start", "skipped")
    );
  }, [makeWalkthroughRecord, persistWalkthroughRecord, walkthroughIndex, walkthroughRecord?.choice]);

  const handleWalkthroughNext = useCallback(() => {
    if (walkthroughIndex === null) return;
    if (walkthroughIndex >= WALKTHROUGH_STEPS.length - 1) {
      setWalkthroughIndex(null);
      void persistWalkthroughRecord(
        makeWalkthroughRecord(walkthroughRecord?.choice ?? "start", "completed")
      );
      return;
    }
    const currentStep = WALKTHROUGH_STEPS[walkthroughIndex];
    const nextIndex = walkthroughIndex + 1;
    const nextStep = WALKTHROUGH_STEPS[nextIndex];
    if (currentStep.section !== nextStep.section) {
      dispatch(setSection(nextStep.section));
    }
    setWalkthroughIndex(nextIndex);
  }, [dispatch, makeWalkthroughRecord, persistWalkthroughRecord, walkthroughIndex, walkthroughRecord?.choice]);

  const handleWalkthroughPrevious = useCallback(() => {
    if (walkthroughIndex === null || walkthroughIndex === 0) return;
    const previousStep = WALKTHROUGH_STEPS[walkthroughIndex - 1];
    const currentStep = WALKTHROUGH_STEPS[walkthroughIndex];
    if (currentStep.section !== previousStep.section) {
      dispatch(setSection(previousStep.section));
    }
    setWalkthroughIndex(walkthroughIndex - 1);
  }, [dispatch, walkthroughIndex]);

  const currentWalkthroughStep =
    walkthroughIndex === null ? null : WALKTHROUGH_STEPS[walkthroughIndex];
  const activeWalkthrough: ActiveWalkthrough | null =
    currentWalkthroughStep && walkthroughIndex !== null
      ? {
          step: currentWalkthroughStep,
          index: walkthroughIndex,
          total: WALKTHROUGH_STEPS.length,
          nextLabel:
            currentWalkthroughStep.id === "home-edit"
              ? "Continue to Edit Studio"
              : walkthroughIndex === WALKTHROUGH_STEPS.length - 1
                ? "Finish"
                : "Next",
          onNext: handleWalkthroughNext,
          onPrevious: handleWalkthroughPrevious,
          onSkip: handleWalkthroughSkip,
        }
      : null;

  const spendable = !status ? 0
    : status.credits + (status.plan === "pro" ? status.topupCreditsPro : status.topupCreditsStarter);

  // Auto-open Out of Credits modal on plugin launch ONLY AFTER server confirms 0 credits
  const hasAutoOpenedModalRef = useRef(false);
  useEffect(() => {
    if (!status || !hasSyncedWithServer) return;
    if (!hasAutoOpenedModalRef.current) {
      if (status.plan === "free" && spendable === 0) {
        hasAutoOpenedModalRef.current = true;
        dispatch(openModal({ kind: "plan_picker", context: "out_of_credits" }));
      } else if (status.plan === "starter" && spendable === 0) {
        hasAutoOpenedModalRef.current = true;
        dispatch(openModal({ kind: "topup", context: "out_of_credits" }));
      }
    }
  }, [status, hasSyncedWithServer, spendable, dispatch]);

  // If user gained credits while out_of_credits modal is open, auto-close it
  useEffect(() => {
    if (modal.kind === "plan_picker" && modal.context === "out_of_credits" && spendable > 0) {
      dispatch(closeModal());
    }
  }, [modal.kind, modal.context, spendable, dispatch]);

  const toast = useCallback((
    kind: "error" | "info" | "success" | "warning",
    title: string,
    message?: string,
    cta?: { label: string; action: "topup" | "manage_plan" | "retry" }
  ) => {
    dispatch(addToast({ id: `toast_${Date.now()}_${Math.random()}`, kind, title, message, cta }));
  }, [dispatch]);

  const executeFeature = useCallback(async (
    feature: FeatureDef,
    opts: Record<string, string | undefined> = {},
    localBytes?: Uint8Array,
    targetSection?: SectionId
  ) => {
    if (!status) return;
    lastFeatureRef.current = feature;
    dispatch(setLastRun({ featureId: feature.id as FeatureId, options: opts }));

    try {
      let imageBytes: Uint8Array | null = null;
      if (feature.needsInputImage) {
        if (localBytes) {
          imageBytes = localBytes;
        } else {
          dispatch(setProcessing({ stage: "exporting" }));
          imageBytes = await bridge.exportSelectedImage();
        }
        if (imageBytes) {
          lastInputBytesRef.current = imageBytes;
          const blob = new Blob([imageBytes as unknown as BlobPart], { type: "image/png" });
          const blobUrl = URL.createObjectURL(blob);
          if (!localBytes) {
            dispatch(setOriginalUrl(blobUrl));
          }
        }
      }
      let result: Uint8Array;
      if (feature.id === "remove_bg_basic" && status.credits < 1 && imageBytes && status.plan === "pro") {
        dispatch(setProcessing({ stage: "processing", featureLabel: feature.label + " (Local Fallback)" }));
        result = await removeBackgroundLocal(imageBytes);
      } else {
        dispatch(setProcessing({ stage: "processing", featureLabel: feature.label }));
        result = await runFeature(feature.id as FeatureId, imageBytes, opts);
      }

      let originalSize: string | undefined;
      let originalSub: string | undefined;
      let targetSize: string | undefined;
      let targetSub: string | undefined;
      let extraBullets: string[] | undefined;

      if (feature.id === "crop_resize") {
        const inputW = selection.hasSelection ? selection.width : 3000;
        const inputH = selection.hasSelection ? selection.height : 4000;
        originalSize = `${Math.round(inputW)}×${Math.round(inputH)}`;
        originalSub = "(messy framing)";
        
        let targetW = 1080;
        let targetH = 1080;
        if (opts.outputSize) {
          const parts = opts.outputSize.split("x");
          if (parts.length === 2) {
            targetW = parseInt(parts[0], 10) || 1080;
            targetH = parseInt(parts[1], 10) || 1080;
          }
        }
        targetSize = `${targetW}×${targetH}`;
        targetSub = "(subject centered)";
        extraBullets = ["Subject auto-centered", "Smart padding applied"];
      } else if (feature.id === "hd_export") {
        const inputW = selection.hasSelection ? selection.width : 1200;
        const inputH = selection.hasSelection ? selection.height : 1200;
        const inputMP = (inputW * inputH) / 1000000;
        originalSize = `${Math.round(inputW)}×${Math.round(inputH)}`;
        originalSub = `${inputMP.toFixed(1)} MP`;

        const targetMP = opts.outputSize === "full" ? 36 : 16;
        const scale = Math.sqrt((targetMP * 1000000) / (inputW * inputH));
        const targetW = Math.round(inputW * scale);
        const targetH = Math.round(inputH * scale);

        targetSize = `${targetW}×${targetH}`;
        targetSub = `${targetMP} MP`;
        
        const pixelGain = Math.round(targetMP / inputMP);
        extraBullets = [
          `${pixelGain}× more pixels`,
          "Print-ready at 300 DPI"
        ];
      }

      bridge.insertResultImage(result);
      const resultBlob = new Blob([result as unknown as BlobPart], { type: "image/png" });
      const resultUrl = URL.createObjectURL(resultBlob);
      dispatch(setPreviewUrl(resultUrl));

      if (uploadedImage && localBytes) {
        dispatch(setUploadedImage({
          ...uploadedImage,
          previewUrl: resultUrl,
          bytes: result,
          originalPreviewUrl: uploadedImage.originalPreviewUrl || uploadedImage.previewUrl,
          originalBytes: uploadedImage.originalBytes || uploadedImage.bytes,
        }));
      }

      if (targetSection) {
        dispatch(setProcessing({ stage: "idle" }));
        dispatch(setSection(targetSection));
      } else {
        dispatch(setProcessing({
          stage: "success",
          featureLabel: feature.label,
          originalSize,
          originalSub,
          targetSize,
          targetSub,
          extraBullets,
        }));
      }

      // Increment successful feature use count (for 3rd-use review prompt)
      dispatch(incrementUseCount());

      if (spendable >= feature.credits && feature.credits > 0) {
        dispatch(deductCredits(feature.credits));
      }

    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "Something went wrong.";
      const code = err instanceof ApiError ? err.code : "";
      const status_code = err instanceof ApiError ? err.status : 0;
      
      const refunded = err instanceof ApiError && err.code === "feature_provider_error";
      dispatch(setProcessing({ stage: "error", errorMessage: msg, refunded }));

      // 1. Network Connection Issue
      const isNetworkError = err instanceof TypeError || (err instanceof Error && (err.message.includes("Failed to fetch") || err.message.includes("network error") || err.message.includes("Figma user id not available")));
      
      // 2. Unsupported format
      const isUnsupportedFormat = msg.toLowerCase().includes("format") || code === "unsupported_image_format";

      // 3. Image Too Large
      const isImageTooLarge = msg.toLowerCase().includes("too large") || code === "image_too_large" || code === "image_too_large_for_upscale";

      // 4. Credit / AI Service Down
      const isCreditServiceDown = code === "credit_service_unavailable";
      const isAiDown = !isCreditServiceDown && (code === "feature_provider_error" || code === "pro_features_locked" || status_code === 503 || status_code === 504);

      // 5. Frozen top-up credits require active plan
      const isTopupFrozen = code === "topup_frozen_plan_required";

      // 6. Out of credits
      const isOutOfCredits =
        !isTopupFrozen &&
        (code === "insufficient_credits" ||
          msg.toLowerCase().includes("out of credits") ||
          msg.toLowerCase().includes("not enough credits") ||
          msg.toLowerCase().includes("run out"));

      // 7. Subscription Inactive
      const isSubInactive =
        code === "subscription_inactive" ||
        code === "plan_required" ||
        msg.toLowerCase().includes("inactive") ||
        (status && !status.isActive && status.plan !== "free");

      if (isNetworkError) {
        toast("error", "No internet connection", "Check your connection and try again.");
      } else if (isUnsupportedFormat) {
        toast("error", "Format not supported", "Please use JPEG, PNG, or WebP files.");
      } else if (isImageTooLarge) {
        toast("error", "Image is too large", "Maximum size is 25 MB. Please compress and retry.");
      } else if (isCreditServiceDown) {
        toast("error", "Credit service unavailable", "Could not verify your credits right now. No credits were deducted — please retry.", {
          label: "Retry",
          action: "retry",
        });
      } else if (isAiDown) {
        toast("error", "AI service is down", "Our AI provider is temporarily unavailable. Credits preserved.");
      } else if (isTopupFrozen) {
        toast("warning", "Top-up credits are frozen", "Resubscribe to Starter or Pro to unfreeze and use your saved top-up credits.", {
          label: "Manage Plan",
          action: "manage_plan",
        });
      } else if (isOutOfCredits) {
        toast("warning", "You're out of credits", "Top up to continue processing images.", {
          label: "+ Top Up Credits",
          action: status.plan === "free" ? "manage_plan" : "topup"
        });
      } else if (isSubInactive) {
        toast("warning", "Subscription inactive", "Your plan is not active. Manage your subscription to continue.", {
          label: "Manage Plan",
          action: "manage_plan"
        });
      } else {
        toast("error", "Something went wrong", "An unexpected error occurred. Your credits are safe — please retry.", {
          label: "Retry",
          action: "retry"
        });
      }
    }
  // BUG-06 fix: `runFeature` is a plain module-level import — it never changes,
  // so it must not be in the dep array (causes spurious hook re-creations).
  }, [status, dispatch, bridge, toast]);

  /*
  function handleRunFeature(feature: FeatureDef, localBytes?: Uint8Array) {
    if (!status) return;
    if (!isFeatureUnlocked(feature, status.plan)) {
      dispatch(openModal({ kind: "plan_picker" }));
      return;
    }
    const effectiveBytes = localBytes ?? ((activeImageSource === "upload" && uploadedImage) ? uploadedImage.bytes : undefined);
    // If using locally uploaded image, skip canvas selection checks
    if (!effectiveBytes) {
      const selCount = selection.hasSelection ? selection.count : 0;
      if (feature.needsInputImage && (!selection.hasSelection || selCount > 1)) {
        toast("error", selCount > 1 ? "Multiple layers selected" : "No layer selected",
          selCount > 1 ? "Select a single layer, or use Batch mode in Design System." : "Select an image on the canvas first.");
        return;
      }
      if (feature.maxInputPixels && selection.hasSelection && selection.count === 1
        && selection.pixelCount > feature.maxInputPixels) {
        toast("error", "Image is too large",
          `AI Upscale works on images up to ~1000×1000px. Your selection is ${Math.round(selection.pixelCount / 1e4) / 100}MP.`);
        return;
      }
    }
    if (spendable < feature.credits) {
      if (feature.id === "remove_bg_basic" || feature.id === "color_background_fill" || feature.id === "crop_resize") {
        dispatch(openModal({ kind: "plan_picker" }));
        toast("warning", "0 credits left", "You've used all 10 free credits. Get Pro to continue using Remove Background, Color Background, and Crop & Resize.", {
          label: "Get Pro",
          action: "manage_plan",
        });
        return;
      }
      toast("warning", "You're out of credits",
        `This feature costs ${feature.credits} credit${feature.credits > 1 ? "s" : ""}. You have ${spendable}.`, {
          label: status.plan === "free" ? "Upgrade Plan" : "+ Top Up Credits",
          action: status.plan === "free" ? "manage_plan" : "topup",
        });
      return;
    }
    void executeFeature(feature, {}, effectiveBytes);
  }
  */

  function handlePromptSubmit(featureId: FeatureId, prompt: string) {
    const f = ALL_FEATURES.find(f => f.id === featureId);
    if (f) void executeFeature(f, { prompt });
  }

  function handleOptionsSubmit(featureId: FeatureId, opts: Record<string, string | undefined>) {
    const f = ALL_FEATURES.find(f => f.id === featureId);
    if (f) void executeFeature(f, opts);
  }

  const topupSessionGenRef = useRef(0);

  function handleCheckoutOpen(url: string, type: "plan" | "topup", sessionId?: string | null) {
    if (!status) return;
    const baseline = status;
    bridge.openExternal(url);

    if (type === "topup") {
      dispatch(setTopupCheckout({
        stage: "waiting",
        checkoutUrl: url,
        errorMessage: null,
        failureStatus: null,
        failureCode: null,
      }));

      if (sessionId) {
        const myGen = ++topupSessionGenRef.current;
        void (async () => {
          for (let i = 0; i < 30; i++) {
            const delay = i === 0 ? 2000 : i < 6 ? 2500 : 4000;
            await new Promise((r) => setTimeout(r, delay));
            if (topupSessionGenRef.current !== myGen) return;

            try {
              const res = await fetchCheckoutStatus(sessionId);
              if (topupSessionGenRef.current !== myGen) return;

              if (res.status === "succeeded" && res.creditsSynced) {
                await dispatch(loadPlanStatus());
                dispatch(setTopupCheckout({
                  stage: "success",
                  errorMessage: null,
                  failureStatus: null,
                  failureCode: null,
                }));
                return;
              }
              if (res.status === "failed" || res.status === "cancelled" || res.status === "expired") {
                dispatch(
                  setTopupCheckout({
                    stage: "failed",
                    errorMessage: res.failureReason || null,
                    failureStatus: res.status,
                    failureCode: res.failureCode || null,
                  })
                );
                return;
              }
            } catch {
              // Ignore transient poll errors and keep polling
            }
          }
          if (topupSessionGenRef.current === myGen) {
            dispatch(setTopupCheckout({
              stage: "failed",
              errorMessage: null,
              failureStatus: "timeout",
              failureCode: null,
            }));
          }
        })();
        return;
      }

      checkoutWatcher.start(baseline, {
        // LEGACY CHECK PRESERVED FOR PRODUCTION REFERENCE:
        // isSatisfied: (_, after) => after.topupCreditsStarter > baseline.topupCreditsStarter,
        isSatisfied: (_, after) => {
          const prevSpendable =
            baseline.credits +
            (baseline.plan === "pro" ? baseline.topupCreditsPro : baseline.topupCreditsStarter);
          const nextSpendable =
            after.credits +
            (after.plan === "pro" ? after.topupCreditsPro : after.topupCreditsStarter);
          return nextSpendable > prevSpendable;
        },
        onSettled: (outcome) => {
          if (outcome === "confirmed") {
            dispatch(setTopupCheckout({
              stage: "success",
              errorMessage: null,
              failureStatus: null,
              failureCode: null,
            }));
          } else if (outcome === "timed_out") {
            dispatch(setTopupCheckout({
              stage: "failed",
              errorMessage: null,
              failureStatus: "timeout",
              failureCode: null,
            }));
          } else {
            dispatch(closeModal());
          }
        },
      });
      return;
    }

    // Show the full-screen checkout overlay immediately for plan subscriptions
    dispatch(setCheckoutOverlay({ visible: true, type, stage: "verifying" }));

    checkoutWatcher.start(baseline, {
      isSatisfied: (_, after) => after.plan !== baseline.plan && after.isActive,
      onSettled: outcome => {
        if (outcome === "confirmed") {
          dispatch(setCheckoutOverlay({ visible: true, type, stage: "confirmed" }));
        } else if (outcome === "timed_out") {
          // Hide overlay, show a toast so user isn't stuck
          dispatch(setCheckoutOverlay({ visible: false, type, stage: "verifying" }));
          toast("info", "Still processing", "Credits will appear shortly — check back in a moment.");
        } else {
          // stopped (user closed)
          dispatch(setCheckoutOverlay({ visible: false, type, stage: "verifying" }));
        }
      },
    });
  }

  const handleRetryLast = () => {
    if (lastFeatureRef.current) {
      void executeFeature(lastFeatureRef.current, lastRunOptions as Record<string, string>);
    }
  };

  const handleRemoveBgAndOpenStudio = useCallback(async () => {
    if (spendable < 1) {
      toast("warning", "Out of credits", "You need 1 credit to remove background.", {
        label: status?.plan === "free" ? "Upgrade Plan" : "+ Top Up Credits",
        action: status?.plan === "free" ? "manage_plan" : "topup",
      });
      return;
    }
    const bytes = (activeImageSource === "upload" && uploadedImage) ? uploadedImage.bytes : undefined;
    await executeFeature(PRIMARY_FEATURE, {}, bytes, "background_studio");
  }, [activeImageSource, uploadedImage, executeFeature, spendable, status, toast]);

  const handleQuickRemoveBg = useCallback(async (targetSection: SectionId = "toolbox"): Promise<boolean> => {
    if (spendable < 1) {
      toast("warning", "Out of credits", "You need 1 credit to remove background.", {
        label: status?.plan === "free" ? "Upgrade Plan" : "+ Top Up Credits",
        action: status?.plan === "free" ? "manage_plan" : "topup",
      });
      return false;
    }
    const bytes = (activeImageSource === "upload" && uploadedImage) ? uploadedImage.bytes : undefined;
    try {
      await executeFeature(PRIMARY_FEATURE, {}, bytes, targetSection);
      return true;
    } catch {
      return false;
    }
  }, [activeImageSource, uploadedImage, executeFeature, spendable, status, toast]);

  return (
    <>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSection}
          className="content-pane"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
        >
          {activeSection === "features" && (
            <HomeScreen walkthrough={activeWalkthrough} />
          )}
          {activeSection === "preview" && (
            <PreviewScreen />
          )}
          {activeSection === "edit_studio" && (
            <EditStudioScreen walkthrough={activeWalkthrough} />
          )}
          {activeSection === "toolbox" && (
            <ToolboxScreen
              onApplyAdjustments={bridge.applyAdjustments}
              onResize={bridge.resizeSelection}
              listSelection={bridge.listSelection}
              exportNode={bridge.exportNode}
              insertResultImage={bridge.insertResultImage}
              notify={bridge.notify}
              onRemoveBackground={handleQuickRemoveBg}
            />
          )}
          {(activeSection === "settings" || activeSection === "account") && (
            <SettingsScreen initialTab="account" onReplayWalkthrough={handleReplayWalkthrough} />
          )}
          {activeSection === "help" && <SettingsScreen initialTab="help" />}
          {activeSection === "legal" && <SettingsScreen initialTab="legal" />}
          {activeSection === "batch" && <BatchProcessScreen />}
          {activeSection === "batch_results" && <BatchResultsScreen />}
          {activeSection === "resize_export" && <ResizeExportScreen />}
          {activeSection === "background_studio" && (
            <BackgroundStudioScreen
              onRemoveBackground={() => handleQuickRemoveBg("background_studio")}
            />
          )}
          {activeSection === "history" && <HistoryScreen />}
          {activeSection === "playground" && <PlaygroundScreen />}
        </motion.div>
      </AnimatePresence>

      <ProcessingOverlay onRetry={handleRetryLast} originalBytes={lastInputBytesRef.current} />
      <ToastStack onRetry={handleRetryLast} />
      <CheckoutOverlay />

      <ExitIntentQuestion />
      <ExitFeedbackModal />
      <ReviewPrompt openExternal={bridge.openExternal} />

      {modal.kind === "frozen_topup" && <FrozenTopUpModal />}
      {modal.kind === "topup" && (
        <TopUpModal
          onCheckoutOpen={handleCheckoutOpen}
          onReopenCheckout={(url) => bridge.openExternal(url)}
          onCancelWatch={() => {
            topupSessionGenRef.current++;
            checkoutWatcher.stop();
            dispatch(closeModal());
          }}
        />
      )}
      {modal.kind === "plan_picker" && (
        <PlanPickerModal
          onCheckoutOpen={handleCheckoutOpen}
          onScheduled={msg => toast("success", "Plan updated!", msg)}
          openExternal={bridge.openExternal}
        />
      )}
      {modal.kind === "prompt" && <PromptModal onSubmit={handlePromptSubmit} />}
      {modal.kind === "options" && <FeatureOptionsModal onSubmit={handleOptionsSubmit} />}
      {modal.kind === "coming_soon" && <ComingSoonModal />}
      {modal.kind === "feature_preview" && <FeaturePreviewModal />}
      {modal.kind === "bg_studio_gateway" && (
        <BgStudioGatewayModal onConfirm={handleRemoveBgAndOpenStudio} />
      )}

      {walkthroughLoaded &&
        welcomeOpen &&
        modal.kind === "none" &&
        !checkoutOverlay.visible &&
        uiProcessing.stage === "idle" && (
          <WalkthroughPrompt
            saving={savingWalkthroughChoice}
            onStart={() => void handleStartWalkthrough()}
            onNotNow={() => void handleNotNowWalkthrough()}
          />
        )}
    </>
  );
}

// ── Root shell — handles startup, waits for Figma bridge ──
function AppShell() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector(s => s.figma.userId);
  const hasReceivedUserId = useAppSelector(s => s.figma.hasReceivedUserId);
  // BUG-07 fix: use the shared context bridge instead of creating a new hook instance.
  // Previously AppShell and AppReady each called usePluginBridge(), registering
  // a second window.message listener while AppReady was mounted.
  const bridge = usePluginBridgeContext();

  // On every plugin open: clear the stale session token so the first /status
  // call goes without a bearer token (first-call semantics per the handoff doc).
  // The fresh token comes back in the response and gets cached by client.ts.
  useEffect(() => {
    resetSession();
  }, []);

  // Proactive retry getting user ID at 250ms and 1500ms if handshake didn't arrive immediately
  useEffect(() => {
    if (hasReceivedUserId) return;
    const retry1 = setTimeout(() => bridge.requestUserIdRetry(), 250);
    const retry2 = setTimeout(() => bridge.requestUserIdRetry(), 1500);
    return () => {
      clearTimeout(retry1);
      clearTimeout(retry2);
    };
  }, [hasReceivedUserId, bridge]);

  // Revalidate status in background whenever userId is ready or changes to a different account
  const lastFetchedUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!hasReceivedUserId || !userId) return;
    if (lastFetchedUserIdRef.current === userId) return;
    lastFetchedUserIdRef.current = userId;
    resetSession();
    dispatch(loadPlanStatus());
  }, [hasReceivedUserId, userId, dispatch]);

  // Dev fallback: in standalone browser environment (e.g. Vite dev on localhost outside Figma),
  // automatically create a mock user after 1.2s so local development UI still renders.
  useEffect(() => {
    if (hasReceivedUserId) return;
    const isStandalone = typeof window !== "undefined" && window.parent === window;
    if (!isStandalone) return;

    const devFallbackTimer = setTimeout(() => {
      let uid = "";
      try {
        uid = localStorage.getItem("removebg_cached_user_id") || localStorage.getItem("removebg_anon_user_id") || "";
        if (!uid) {
          uid = `dev_anon_${Math.random().toString(36).substring(2, 9)}`;
          localStorage.setItem("removebg_anon_user_id", uid);
        }
      } catch {
        uid = `dev_anon_${Date.now().toString(36)}`;
      }
      dispatch(setUserIdentity({ userId: uid, displayName: "Dev User" }));
    }, 1200);

    return () => clearTimeout(devFallbackTimer);
  }, [hasReceivedUserId, dispatch]);

  // The UI is ready immediately once user identity is established.
  // We NEVER block the entire plugin behind a full-screen "Connecting..." spinner for slow network calls!
  // Credit balance syncs silently in the background.
  const isReady = hasReceivedUserId;
  const [timedOut, setTimedOut] = React.useState(false);

  useEffect(() => {
    if (isReady) {
      setTimedOut(false);
      return;
    }
    const t = setTimeout(() => setTimedOut(true), 6000);
    return () => clearTimeout(t);
  }, [isReady]);

  const handleRetry = useCallback(() => {
    setTimedOut(false);
    bridge.requestUserIdRetry();
    dispatch(loadPlanStatus());
  }, [bridge, dispatch]);

  return (
    <div className="app">
      {!isReady && !timedOut && <LoadingScreen />}
      {!isReady && timedOut && <ErrorScreen onRetry={handleRetry} />}
      {isReady && <AppReady />}
    </div>
  );
}

export function App() {
  return (
    <Provider store={store}>
      {/* BUG-05 fix: PluginBridgeProvider registers window.message handler exactly once
           at the root. All children use usePluginBridgeContext() to access the bridge. */}
      <PluginBridgeProvider>
        <AppShell />
      </PluginBridgeProvider>
    </Provider>
  );
}
