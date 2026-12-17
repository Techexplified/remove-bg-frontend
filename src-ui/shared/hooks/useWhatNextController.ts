import { useEffect, useRef, useState } from "react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { addToast, openModal, setInitialEditTab, setSection } from "../../app/slices/uiSlice";
import { setEditingImage, setQueuedHomeItems, type QueuedHomeItem } from "../../app/slices/figmaSlice";
import { usePluginBridgeContext, type PageImageCandidate } from "../context/PluginBridgeContext";
import type { EditTab } from "../../features/edit-studio/types";

export interface WhatNextCutoutTarget {
  name: string;
  previewUrl: string;
  bytes?: Uint8Array;
  width?: number;
  height?: number;
}

/**
 * Shared controller for the Option 4 "What next?" post-apply sheet across
 * single Preview Apply and Batch Apply All flows.
 */
export function useWhatNextController() {
  const dispatch = useAppDispatch();
  const bridge = usePluginBridgeContext();
  const status = useAppSelector((s) => s.status.data);

  const plan = status?.plan ?? "free";
  const spendable = !status
    ? 0
    : status.credits + (plan === "pro" ? status.topupCreditsPro : status.topupCreditsStarter);

  const [showWhatNext, setShowWhatNext] = useState(false);
  const [otherPageImages, setOtherPageImages] = useState<{
    count: number;
    items: PageImageCandidate[];
  }>({ count: 0, items: [] });
  const [isCountingOther, setIsCountingOther] = useState(false);
  const [isExportingMore, setIsExportingMore] = useState(false);

  const isMountedRef = useRef(true);
  const countReqGenRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const openAfterApply = (excludeNodeId?: string, excludeNodeIds?: string[]) => {
    const gen = ++countReqGenRef.current;
    setOtherPageImages({ count: 0, items: [] });
    setIsCountingOther(true);
    setShowWhatNext(true);

    void bridge.countOtherPageImages(excludeNodeId, excludeNodeIds).then((pageImages) => {
      if (!isMountedRef.current || countReqGenRef.current !== gen) return;
      setOtherPageImages(pageImages);
      setIsCountingOther(false);
    });
  };

  const closeWhatNext = () => setShowWhatNext(false);

  const resolveBytes = async (target: WhatNextCutoutTarget): Promise<Uint8Array | undefined> => {
    if (target.bytes && target.bytes.length > 0) return target.bytes;
    if (!target.previewUrl) return undefined;
    const resp = await fetch(target.previewUrl);
    return new Uint8Array(await resp.arrayBuffer());
  };

  const openEditTab = async (target: WhatNextCutoutTarget, tab: EditTab) => {
    const bytes = await resolveBytes(target).catch(() => target.bytes);
    dispatch(
      setEditingImage({
        id: `edit_${Date.now()}`,
        name: target.name || "cutout",
        previewUrl: target.previewUrl,
        bytes,
        width: target.width || 800,
        height: target.height || 800,
      })
    );
    dispatch(setInitialEditTab(tab));
    setShowWhatNext(false);
    dispatch(setSection("edit_studio"));
  };

  const handleAddBackground = (target: WhatNextCutoutTarget) => {
    if (plan === "free") {
      setShowWhatNext(false);
      dispatch(openModal({ kind: "plan_picker", context: "upgrade" }));
      return;
    }
    void openEditTab(target, "background");
  };

  const handleRemoveMore = async () => {
    if (isExportingMore) return;
    if (spendable < 1) {
      setShowWhatNext(false);
      dispatch(
        openModal({
          kind: plan === "starter" ? "topup" : "plan_picker",
          context: "out_of_credits",
        })
      );
      return;
    }

    setIsExportingMore(true);
    try {
      const candidates = otherPageImages.items.slice(0, 15);
      const queued: QueuedHomeItem[] = [];
      for (const cand of candidates) {
        try {
          const bytes = await bridge.exportNode(cand.id);
          if (bytes && bytes.length > 0) {
            const url = URL.createObjectURL(
              new Blob([bytes as unknown as BlobPart], { type: "image/png" })
            );
            queued.push({
              id: `canvas_${cand.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              nodeId: cand.id,
              name: cand.name,
              previewUrl: url,
              source: "canvas",
              width: cand.width,
              height: cand.height,
              bytes,
            });
          }
        } catch {
          // Skip nodes deleted between counting and exporting
        }
      }

      if (queued.length === 0) {
        dispatch(
          addToast({
            id: `toast_no_more_${Date.now()}`,
            kind: "warning",
            title: "No remaining images loaded",
            message: "Could not export other images from the current page.",
          })
        );
        setShowWhatNext(false);
        return;
      }

      dispatch(setQueuedHomeItems(queued));
      setShowWhatNext(false);
      dispatch(setSection("features"));
    } finally {
      setIsExportingMore(false);
    }
  };

  return {
    isFreePlan: plan === "free",
    showWhatNext,
    otherCount: otherPageImages.count,
    isCountingOther,
    isExportingMore,
    openAfterApply,
    closeWhatNext,
    openEditTab,
    handleAddBackground,
    handleRemoveMore,
  };
}
