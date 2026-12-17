import { useState } from "react";
import {
  ChevronLeft,
  Zap,
  ThumbsUp,
  ThumbsDown,
  SlidersHorizontal,
  Check,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  setSection,
  addToast,
  openExitFeedback,
} from "../../app/slices/uiSlice";
import { usePluginBridgeContext } from "../../shared/context/PluginBridgeContext";
import { useWhatNextController, type WhatNextCutoutTarget } from "../../shared/hooks/useWhatNextController";
import { isExitFeedbackEligible } from "../../shared/utils/exitFeedbackHelper";
import { CommunityReviewModal } from "./components/CommunityReviewModal";
import { WhatNextSheet } from "./components/WhatNextSheet";
import "../../shared/styles/v2/preview.css";
import "../../shared/styles/v2/exit-whatnext.css";

const FIGMA_COMMUNITY_REVIEW_URL =
  "https://www.figma.com/community/plugin/1643987146382893434/removebg-background-remover-and-ai-image-editor";

export function PreviewScreen() {
  const dispatch = useAppDispatch();
  const bridge = usePluginBridgeContext();

  const status = useAppSelector((s) => s.status.data);
  const { selection, previewUrl, originalUrl, uploadedImage } = useAppSelector(
    (s) => s.figma
  );

  // Spendable credits calculation
  const plan = status?.plan ?? "free";
  const spendable = !status
    ? 0
    : status.credits + (plan === "pro" ? status.topupCreditsPro : status.topupCreditsStarter);

  // Interactive View States
  const [viewMode, setViewMode] = useState<"after" | "before">("after");
  const [showCommunityModal, setShowCommunityModal] = useState(false);
  const [isInserting, setIsInserting] = useState(false);
  const [feedback, setFeedback] = useState<"like" | "dislike" | null>(null);
  const [hasAppliedInPreview, setHasAppliedInPreview] = useState(false);
  const whatNext = useWhatNextController();

  const handleToggleLike = () => {
    if (feedback === "like") {
      setFeedback(null);
    } else {
      setFeedback("like");
      setShowCommunityModal(true);
    }
  };

  const handleToggleDislike = () => {
    if (feedback === "dislike") {
      setFeedback(null);
    } else {
      setFeedback("dislike");
    }
  };

  // ── Lock Preview Item on Mount ──
  // Prevents canvas selection clicks in Figma from hijacking or replacing this preview
  const [lockedItem] = useState(() => {
    const cutout = uploadedImage?.previewUrl || previewUrl || "";
    const before =
      uploadedImage?.originalPreviewUrl ||
      originalUrl ||
      uploadedImage?.previewUrl ||
      previewUrl ||
      "";
    const isCanvas =
      uploadedImage?.source === "canvas" ||
      !!uploadedImage?.nodeId ||
      (uploadedImage?.source !== "upload" && selection.hasSelection);
    const nodeId =
      uploadedImage?.nodeId || (selection.hasSelection && selection.id ? selection.id : undefined);

    return {
      cutoutUrl: cutout,
      beforeUrl: before,
      isCanvasSelection: isCanvas,
      targetNodeId: nodeId,
      name: uploadedImage?.name || (selection.hasSelection ? selection.name : "cutout"),
      bytes: uploadedImage?.bytes,
      width: uploadedImage?.width || 800,
      height: uploadedImage?.height || 800,
    };
  });

  const isCanvasSelection = lockedItem.isCanvasSelection;
  const targetNodeId = lockedItem.targetNodeId;

  const [applyMode, setApplyMode] = useState<"new" | "replace">(
    isCanvasSelection ? "replace" : "new"
  );

  // Resolved URLs pinned from lockedItem
  const cutoutUrl = lockedItem.cutoutUrl;
  const beforeUrl = lockedItem.beforeUrl;
  const activeImageSrc = viewMode === "after" ? cutoutUrl : beforeUrl;

  const previewReturnSection = useAppSelector((s) => s.ui.previewReturnSection);

  const cutoutTarget: WhatNextCutoutTarget = {
    name: lockedItem.name || "cutout",
    previewUrl: cutoutUrl,
    bytes: lockedItem.bytes,
    width: lockedItem.width || 800,
    height: lockedItem.height || 800,
  };

  // ── Back to Home or Batch Results ──
  const handleBackToHome = () => {
    const target = previewReturnSection || "features";
    if (!hasAppliedInPreview && isExitFeedbackEligible(status)) {
      dispatch(openExitFeedback({ trigger: "leave_preview", returnToSection: target }));
      return;
    }
    dispatch(setSection(target));
  };

  const handleCloseClick = () => {
    dispatch(openExitFeedback({ trigger: "close_button" }));
  };

  // ── Open in Edit Studio ──
  const handleOpenEdit = () => {
    void whatNext.openEditTab(cutoutTarget, "refine");
  };

  // ── Add to Figma Canvas ──
  const handleAddToFigma = async () => {
    if (isInserting) return;
    setIsInserting(true);

    try {
      let bytesToInsert = lockedItem.bytes;
      if ((!bytesToInsert || bytesToInsert.length === 0) && cutoutUrl) {
        const resp = await fetch(cutoutUrl);
        bytesToInsert = new Uint8Array(await resp.arrayBuffer());
      }

      if (bytesToInsert && bytesToInsert.length > 0) {
        const placedNodeId = await bridge.insertResultImage({
          bytes: bytesToInsert,
          mode: applyMode,
          nodeId: targetNodeId,
        });

        setHasAppliedInPreview(true);
        whatNext.openAfterApply(placedNodeId || targetNodeId);

        dispatch(
          addToast({
            id: `toast_add_figma_${Date.now()}`,
            kind: "success",
            title: applyMode === "replace" ? "Layer replaced" : "Added to canvas",
            message:
              applyMode === "replace"
                ? "Replaced selected layer with background-removed result."
                : "Your cutout was placed on the Figma canvas.",
          })
        );
      } else {
        throw new Error("No image data available to insert");
      }
    } catch (err) {
      console.error("Failed to insert result image", err);
      dispatch(
        addToast({
          id: `toast_add_err_${Date.now()}`,
          kind: "error",
          title: "Couldn't place image",
          message: "An error occurred while inserting onto Figma canvas.",
        })
      );
    } finally {
      setIsInserting(false);
    }
  };

  return (
    <div className="v2-preview-screen">
      {/* ── Top Header ── */}
      <header className="v2-preview-header">
        <div className="v2-preview-header-left">
          <button
            type="button"
            className="v2-back-icon-btn"
            onClick={handleBackToHome}
            title="Back to home"
          >
            <ChevronLeft size={16} strokeWidth={2.4} />
          </button>
          <h1 className="v2-preview-title">Preview</h1>
        </div>

        <div className="v2-preview-header-right">
          <div className="v2-preview-credits-pill" title={`${spendable} credits available`}>
            <Zap size={13} className="v2-preview-credits-icon" />
            <span>{spendable}</span>
          </div>
          <button
            type="button"
            className="v2-header-close-btn"
            title="Close plugin"
            aria-label="Close plugin"
            onClick={handleCloseClick}
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      {/* ── Main Body ── */}
      <div className="v2-preview-body">
        {/* Canvas Display Card */}
        <div className="v2-preview-canvas-card">
          {/* Floating Before / After Pill Toggle */}
          <div className="v2-preview-toggle-wrap">
            <button
              type="button"
              className={`v2-preview-toggle-btn ${viewMode === "before" ? "active" : ""}`}
              onClick={() => setViewMode("before")}
            >
              Before
            </button>
            <button
              type="button"
              className={`v2-preview-toggle-btn ${viewMode === "after" ? "active" : ""}`}
              onClick={() => setViewMode("after")}
            >
              After
            </button>
          </div>

          {/* Render Active Image */}
          {activeImageSrc ? (
            <img
              src={activeImageSrc}
              alt={viewMode === "after" ? "Cutout preview" : "Original preview"}
              className="v2-preview-image"
            />
          ) : (
            <div style={{ color: "#94a3b8", fontSize: 12 }}>No preview available</div>
          )}
        </div>

        {/* Informative Notice Banner */}
        <div className="v2-preview-notice-banner">
          <Check size={14} className="v2-preview-notice-icon" />
          <span>Nothing changes on your canvas until you apply.</span>
        </div>
      </div>

      {/* ── Bottom Action Footer ── */}
      <footer className="v2-preview-action-footer">
        {/* Row 1: Like / Dislike Feedback (left) & [New layer | Replace] (right, flex-end) */}
        <div className="v2-preview-controls-row">
          <div className="v2-preview-feedback-group">
            <button
              type="button"
              className={`v2-preview-feedback-btn like-btn ${feedback === "like" ? "active" : ""}`}
              title="Good cutout"
              onClick={handleToggleLike}
            >
              <ThumbsUp size={15} fill={feedback === "like" ? "currentColor" : "none"} />
            </button>
            <button
              type="button"
              className={`v2-preview-feedback-btn dislike-btn ${
                feedback === "dislike" ? "active" : ""
              }`}
              title="Needs improvement"
              onClick={handleToggleDislike}
            >
              <ThumbsDown size={15} fill={feedback === "dislike" ? "currentColor" : "none"} />
            </button>
          </div>

          <div className="v2-preview-layer-mode-toggle">
            <button
              type="button"
              className={`v2-layer-mode-btn ${applyMode === "new" ? "active" : ""}`}
              onClick={() => setApplyMode("new")}
            >
              New layer
            </button>
            <button
              type="button"
              className={`v2-layer-mode-btn ${applyMode === "replace" ? "active" : ""}`}
              disabled={!isCanvasSelection}
              title={
                isCanvasSelection
                  ? "Replace original layer on canvas"
                  : "Replace is only available for layers selected from canvas"
              }
              onClick={() => isCanvasSelection && setApplyMode("replace")}
            >
              Replace
            </button>
          </div>
        </div>

        {/* Row 2: Edit Button (left) & Apply Button (right) */}
        <div className="v2-preview-buttons-row">
          <button
            type="button"
            className="v2-preview-edit-btn"
            onClick={handleOpenEdit}
          >
            <SlidersHorizontal size={14} />
            <span>Edit</span>
          </button>

          <button
            type="button"
            className="v2-preview-apply-btn"
            disabled={isInserting || !cutoutUrl}
            onClick={handleAddToFigma}
          >
            <Check size={15} strokeWidth={2.4} />
            <span>{isInserting ? "Applying…" : "Apply"}</span>
          </button>
        </div>
      </footer>

      {/* ── "What next?" Post-Apply Bottom Sheet (Option 4) ── */}
      <WhatNextSheet
        isOpen={whatNext.showWhatNext}
        otherCount={whatNext.otherCount}
        isCountingOther={whatNext.isCountingOther}
        isFreePlan={whatNext.isFreePlan}
        isExportingMore={whatNext.isExportingMore}
        onRemoveMore={() => void whatNext.handleRemoveMore()}
        onAddBackground={() => whatNext.handleAddBackground(cutoutTarget)}
        onRefineEdges={() => void whatNext.openEditTab(cutoutTarget, "refine")}
        onApplyFilter={() => void whatNext.openEditTab(cutoutTarget, "filters")}
        onDone={whatNext.closeWhatNext}
      />

      {/* ── Community Review Bottom Sheet Modal (RemoveBG-15b) ── */}
      <CommunityReviewModal
        isOpen={showCommunityModal}
        onClose={() => setShowCommunityModal(false)}
        onLikeOnFigma={() => {
          setShowCommunityModal(false);
          bridge.openExternal(FIGMA_COMMUNITY_REVIEW_URL);
        }}
      />
    </div>
  );
}
