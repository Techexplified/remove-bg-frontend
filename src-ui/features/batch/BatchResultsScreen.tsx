import { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  Zap,
  Check,
  AlertCircle,
  Loader2,
  ChevronRight,
  Download,
  X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { setSection, setPreviewReturnSection, addToast, openExitFeedback } from "../../app/slices/uiSlice";
import {
  setOriginalUrl,
  setPreviewUrl,
  setUploadedImage,
  updateBatchResultItemStatus,
  type BatchResultItem,
} from "../../app/slices/figmaSlice";
import { runFeature } from "../../shared/api/client";
import { removeBackgroundLocal } from "../../shared/utils/fallbackRemoval";
import { refundCredits, loadPlanStatus } from "../../app/slices/statusSlice";
import { usePluginBridgeContext } from "../../shared/context/PluginBridgeContext";
import { useWhatNextController, type WhatNextCutoutTarget } from "../../shared/hooks/useWhatNextController";
import { WhatNextSheet } from "../preview/components/WhatNextSheet";
import { exportBatchAsZip } from "./utils/zipExporter";
import { generateThumbnailDataUrl } from "../../shared/utils/thumbnailHelper";
import type { HistoryMetaItem } from "../../shared/types/messages";
import "../../shared/styles/v2/batch_results.css";
import "../../shared/styles/v2/exit-whatnext.css";

export function BatchResultsScreen() {
  const dispatch = useAppDispatch();
  const bridge = usePluginBridgeContext();

  const status = useAppSelector((s) => s.status.data);
  const { batchResultItems } = useAppSelector((s) => s.figma);

  const [isApplyingAll, setIsApplyingAll] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const whatNext = useWhatNextController();

  // Spendable credits calculation
  const plan = status?.plan ?? "free";
  const spendable = !status
    ? 0
    : status.credits + (plan === "pro" ? status.topupCreditsPro : status.topupCreditsStarter);

  // ── Concurrent Processing Worker Queue (Max 2 Parallel) ──
  const processingInitiatedRef = useRef(false);
  const isMountedRef = useRef(true);
  const statusRef = useRef(status);
  statusRef.current = status;
  const batchItemsRef = useRef(batchResultItems);
  batchItemsRef.current = batchResultItems;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (processingInitiatedRef.current) return;
    const itemsToProcess = batchResultItems.filter((i) => i.status === "waiting");
    if (itemsToProcess.length === 0) return;
    processingInitiatedRef.current = true;

    const CONCURRENCY = 2;
    let nextIndex = 0;

    async function processItem(item: BatchResultItem) {
      if (!isMountedRef.current) return;

      dispatch(
        updateBatchResultItemStatus({
          id: item.id,
          status: "processing",
        })
      );

      try {
        let inputBytes = item.bytes;
        if (!inputBytes || inputBytes.length === 0) {
          const resp = await fetch(item.previewUrl);
          inputBytes = new Uint8Array(await resp.arrayBuffer());
        }

        let cutoutBytes: Uint8Array;
        const currentStatus = statusRef.current;
        if (currentStatus?.credits && currentStatus.credits < 1 && currentStatus.plan === "pro") {
          cutoutBytes = await removeBackgroundLocal(inputBytes);
        } else {
          cutoutBytes = await runFeature("remove_bg_basic", inputBytes);
        }

        if (!isMountedRef.current) return;

        const blob = new Blob([cutoutBytes as unknown as BlobPart], { type: "image/png" });
        const resultUrl = URL.createObjectURL(blob);

        // Save batch cutout to history immediately
        const thumbnailDataUrl = await generateThumbnailDataUrl(cutoutBytes);
        const histItem: HistoryMetaItem = {
          id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: item.name || "Cutout",
          timestamp: Date.now(),
          width: item.width,
          height: item.height,
          format: "PNG",
          source: item.source || "upload",
          nodeId: item.nodeId,
          thumbnailDataUrl,
        };
        bridge.saveHistoryItem(histItem, cutoutBytes);

        dispatch(
          updateBatchResultItemStatus({
            id: item.id,
            status: "done",
            resultUrl,
            resultBytes: cutoutBytes,
          })
        );
      } catch (err) {
        if (!isMountedRef.current) return;
        const errMsg = err instanceof Error ? err.message : "Processing failed";
        console.error(`Error processing batch item ${item.name}:`, err);
        // Refund credit for this failed item
        dispatch(refundCredits(1));
        dispatch(
          updateBatchResultItemStatus({
            id: item.id,
            status: "error",
            errorMessage: errMsg,
          })
        );
      }
    }

    async function worker() {
      while (nextIndex < itemsToProcess.length && isMountedRef.current) {
        const item = itemsToProcess[nextIndex++];
        if (item) {
          await processItem(item);
        }
      }
    }

    const workers = Array.from(
      { length: Math.min(CONCURRENCY, itemsToProcess.length) },
      () => worker()
    );

    Promise.all(workers).then(() => {
      if (isMountedRef.current) {
        dispatch(loadPlanStatus());
      }
    });
  }, [dispatch]);

  const totalCount = batchResultItems.length;
  const isAllComplete =
    totalCount > 0 &&
    batchResultItems.every((item) => item.status === "done" || item.status === "error");
  const doneCount = batchResultItems.filter((i) => i.status === "done").length;

  const hasSyncedCompleteRef = useRef(false);
  useEffect(() => {
    if (isAllComplete && !hasSyncedCompleteRef.current) {
      hasSyncedCompleteRef.current = true;
      dispatch(loadPlanStatus());
    }
  }, [isAllComplete, dispatch]);

  // ── Navigation: Back to Home ──
  const handleBackToHome = () => {
    dispatch(loadPlanStatus());
    dispatch(setSection("features"));
  };

  // ── Navigation: Drill-down to Individual Image Preview ──
  const handleInspectItem = (item: BatchResultItem) => {
    // Generate fresh dedicated object URLs from bytes to guarantee validity across navigations
    let previewBlobUrl = item.resultUrl || item.previewUrl;
    let originalBlobUrl = item.previewUrl;

    if (item.resultBytes && item.resultBytes.length > 0) {
      previewBlobUrl = URL.createObjectURL(
        new Blob([item.resultBytes as unknown as BlobPart], { type: "image/png" })
      );
    } else if (item.bytes && item.bytes.length > 0) {
      previewBlobUrl = URL.createObjectURL(
        new Blob([item.bytes as unknown as BlobPart], { type: "image/png" })
      );
    }

    if (item.bytes && item.bytes.length > 0) {
      originalBlobUrl = URL.createObjectURL(
        new Blob([item.bytes as unknown as BlobPart], { type: "image/png" })
      );
    }

    dispatch(setOriginalUrl(originalBlobUrl));
    dispatch(setPreviewUrl(previewBlobUrl));
    dispatch(
      setUploadedImage({
        name: item.name,
        previewUrl: previewBlobUrl,
        bytes: item.resultBytes || item.bytes,
        width: item.width,
        height: item.height,
        originalPreviewUrl: originalBlobUrl,
        originalBytes: item.bytes,
        source: item.source,
        nodeId: item.nodeId,
      })
    );
    dispatch(setPreviewReturnSection("batch_results"));
    dispatch(setSection("preview"));
  };

  // ── Download All Processed Images as ZIP ──
  const handleDownloadZip = async () => {
    if (!isAllComplete || isDownloading) return;
    setIsDownloading(true);

    try {
      const itemsToZip = batchResultItems
        .filter((item) => item.status === "done" && (item.resultBytes || item.bytes))
        .map((item) => ({
          name: item.name,
          bytes: (item.resultBytes || item.bytes) as Uint8Array,
          format: "png",
        }));

      if (itemsToZip.length === 0) {
        throw new Error("No processed images available to download");
      }

      await exportBatchAsZip(itemsToZip);

      dispatch(
        addToast({
          id: `toast_zip_${Date.now()}`,
          kind: "success",
          title: "ZIP downloaded",
          message: `Exported ${itemsToZip.length} cutouts as a zip file.`,
        })
      );
    } catch (err) {
      console.warn("Failed to generate zip", err);
      dispatch(
        addToast({
          id: `toast_zip_err_${Date.now()}`,
          kind: "error",
          title: "Download failed",
          message: "Failed to download batch cutouts as ZIP.",
        })
      );
    } finally {
      setIsDownloading(false);
    }
  };

  // ── Apply All Processed Images onto Figma Canvas ──
  const handleApplyAll = async () => {
    if (!isAllComplete || isApplyingAll) return;
    setIsApplyingAll(true);

    try {
      const doneItems = batchResultItems.filter(
        (item) => item.status === "done" && (item.resultBytes || item.bytes)
      );
      const validItems = doneItems.map((item) => ({
        name: item.name,
        bytes: (item.resultBytes || item.bytes) as Uint8Array,
      }));

      if (validItems.length === 0) {
        throw new Error("No processed cutouts to place on canvas");
      }

      bridge.insertBatchResultImages(validItems);

      const excludeNodeIds = doneItems
        .map((item) => item.nodeId)
        .filter((id): id is string => Boolean(id));
      whatNext.openAfterApply(undefined, excludeNodeIds);

      dispatch(
        addToast({
          id: `toast_batch_apply_${Date.now()}`,
          kind: "success",
          title: "Added to Figma",
          message: `Placed ${validItems.length} cutouts on your canvas.`,
        })
      );
    } catch (err) {
      console.warn("Failed to insert batch images", err);
      dispatch(
        addToast({
          id: `toast_batch_err_${Date.now()}`,
          kind: "error",
          title: "Failed to apply",
          message: "Could not apply batch images to Figma canvas.",
        })
      );
    } finally {
      setIsApplyingAll(false);
    }
  };

  return (
    <div className="v2-batch-screen">
      {/* ── Top Header ── */}
      <header className="v2-batch-header">
        <div className="v2-batch-header-left">
          <button
            type="button"
            className="v2-back-icon-btn"
            onClick={handleBackToHome}
            title="Back to home"
          >
            <ChevronLeft size={16} strokeWidth={2.4} />
          </button>
          <h1 className="v2-batch-title">{totalCount} images</h1>
        </div>

        <div className="v2-header-actions-group">
          <div className="v2-batch-credits-pill" title={`${spendable} credits available`}>
            <Zap size={13} className="v2-batch-credits-icon" />
            <span>{spendable}</span>
          </div>
          <button
            type="button"
            className="v2-header-close-btn"
            title="Close plugin"
            aria-label="Close plugin"
            onClick={() => dispatch(openExitFeedback({ trigger: "close_button" }))}
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      {/* ── Subtitle ── */}
      <div className="v2-batch-subtitle-wrap">
        <p className="v2-batch-subtitle">
          You selected {totalCount} {totalCount === 1 ? "layer" : "layers"}. Each one gets its own preview.
        </p>
      </div>

      {/* ── Main List of Batch Cards ── */}
      <main className="v2-batch-card-list">
        {batchResultItems.map((item) => {
          const isDone = item.status === "done";
          const isWorking = item.status === "processing";
          const isWaiting = item.status === "waiting";
          const isError = item.status === "error";

          return (
            <div
              key={item.id}
              className={`v2-batch-card ${isDone ? "is-clickable" : ""}`}
              onClick={() => isDone && handleInspectItem(item)}
              role={isDone ? "button" : undefined}
              tabIndex={isDone ? 0 : undefined}
              onKeyDown={(e) => {
                if (isDone && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  handleInspectItem(item);
                }
              }}
            >
              {/* Thumbnail Display */}
              <div className="v2-batch-thumb-wrap">
                <img
                  src={item.resultUrl || item.previewUrl}
                  alt={item.name}
                  className={`v2-batch-thumb-img ${isWorking ? "is-scanning" : ""}`}
                />
              </div>

              {/* Name Info */}
              <div className="v2-batch-info-wrap">
                <span className="v2-batch-item-name" title={item.name}>
                  {item.name}
                </span>
                {item.width && item.height && (
                  <span className="v2-batch-item-dims">
                    {item.width} × {item.height}
                  </span>
                )}
                {isError && item.errorMessage && (
                  <span className="v2-batch-item-error" style={{ fontSize: 10.5, color: "#ef4444", marginTop: 2 }} title={item.errorMessage}>
                    {item.errorMessage}
                  </span>
                )}
              </div>

              {/* Status Badge & Arrow */}
              <div className="v2-batch-status-wrap">
                {isDone && (
                  <span className="v2-batch-badge badge-done">
                    <Check size={12} strokeWidth={2.8} />
                    <span>Done</span>
                  </span>
                )}

                {isWorking && (
                  <span className="v2-batch-badge badge-working">
                    <Loader2 size={12} className="v2-spin-icon" />
                    <span>Processing…</span>
                  </span>
                )}

                {isWaiting && (
                  <span className="v2-batch-badge badge-waiting">
                    <span>Waiting</span>
                  </span>
                )}

                {isError && (
                  <span className="v2-batch-badge badge-error">
                    <AlertCircle size={12} />
                    <span>Failed</span>
                  </span>
                )}

                {/* Individual Drill-down Arrow */}
                {isDone && (
                  <button
                    type="button"
                    className="v2-batch-arrow-btn"
                    title={`Inspect ${item.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleInspectItem(item);
                    }}
                  >
                    <ChevronRight size={16} strokeWidth={2.2} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </main>

      {/* ── Bottom Action Footer (50/50 Equal Widths) ── */}
      <footer className="v2-batch-footer">
        {/* Download ZIP button */}
        <button
          type="button"
          className="v2-batch-download-btn"
          disabled={!isAllComplete || isDownloading || doneCount === 0}
          title={
            !isAllComplete
              ? "Available once all images finish processing"
              : "Download all cutouts as a ZIP archive"
          }
          onClick={handleDownloadZip}
        >
          <Download size={15} />
          <span>{isDownloading ? "Zipping…" : "Download zip"}</span>
        </button>

        {/* Apply All CTA */}
        <button
          type="button"
          className="v2-batch-apply-all-btn"
          disabled={!isAllComplete || isApplyingAll || doneCount === 0}
          onClick={handleApplyAll}
        >
          <Check size={15} strokeWidth={2.4} />
          <span>{isApplyingAll ? "Applying…" : "Apply all"}</span>
        </button>
      </footer>

      {(() => {
        const firstDone = batchResultItems.find((i) => i.status === "done");
        const batchTarget: WhatNextCutoutTarget | null = firstDone
          ? {
              name: firstDone.name,
              previewUrl: firstDone.resultUrl || firstDone.previewUrl,
              bytes: firstDone.resultBytes || firstDone.bytes,
              width: firstDone.width,
              height: firstDone.height,
            }
          : null;

        return batchTarget ? (
          <WhatNextSheet
            isOpen={whatNext.showWhatNext}
            otherCount={whatNext.otherCount}
            isCountingOther={whatNext.isCountingOther}
            isFreePlan={whatNext.isFreePlan}
            isExportingMore={whatNext.isExportingMore}
            onRemoveMore={() => void whatNext.handleRemoveMore()}
            onAddBackground={() => whatNext.handleAddBackground(batchTarget)}
            onRefineEdges={() => void whatNext.openEditTab(batchTarget, "refine")}
            onApplyFilter={() => void whatNext.openEditTab(batchTarget, "filters")}
            onDone={whatNext.closeWhatNext}
          />
        ) : null;
      })()}
    </div>
  );
}
