figma.showUI(__html__, { width: 400, height: 700, themeColors: false });

let cachedUserId: string | null = null;
let cachedDisplayName: string = "Figma User";
let cachedPlanStatus: unknown = null;

const HISTORY_STORAGE_KEY = "removebg_history_v2";
const WALKTHROUGH_STORAGE_KEY = "removebg_walkthrough_v1";
const MAX_HISTORY_ITEMS = 15;

async function getStoredHistory(): Promise<any[]> {
  try {
    const list = await figma.clientStorage.getAsync(HISTORY_STORAGE_KEY);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    console.warn("Failed to load history from clientStorage", e);
    return [];
  }
}

async function saveStoredHistory(list: any[]): Promise<void> {
  try {
    await figma.clientStorage.setAsync(HISTORY_STORAGE_KEY, list);
  } catch (e) {
    console.warn("Failed to save history to clientStorage", e);
  }
}

async function broadcastHistory() {
  const list = await getStoredHistory();
  figma.ui.postMessage({ type: "history-list-updated", payload: list });
}

// Initialize persistent status storage in background
void (async () => {
  try {
    cachedPlanStatus = await figma.clientStorage.getAsync("removebg_plan_status");
    if (cachedPlanStatus) {
      figma.ui.postMessage({ type: "cached-plan-status", payload: cachedPlanStatus });
    }
  } catch {}
})();

// Send user identity to UI immediately and on retry requests
async function sendUserIdentity() {
  if (cachedUserId) {
    figma.ui.postMessage({
      type: "figma-user-id",
      payload: cachedUserId,
      displayName: cachedDisplayName,
      cachedStatus: cachedPlanStatus
    });
    return;
  }

  let userId = figma.currentUser?.id ?? null;
  const displayName = figma.currentUser?.name ?? "Figma User";

  if (!userId) {
    try {
      userId = await figma.clientStorage.getAsync("removebg_user_id");
      if (!userId) {
        userId = `anon_${Math.random().toString(36).substring(2, 9)}_${Date.now().toString(36)}`;
        await figma.clientStorage.setAsync("removebg_user_id", userId);
      }
    } catch {
      userId = `anon_${Date.now().toString(36)}`;
    }
  }

  if (!cachedPlanStatus) {
    try {
      cachedPlanStatus = await figma.clientStorage.getAsync("removebg_plan_status");
    } catch {}
  }

  cachedUserId = userId;
  cachedDisplayName = displayName;

  figma.ui.postMessage({
    type: "figma-user-id",
    payload: userId,
    displayName,
    cachedStatus: cachedPlanStatus
  });
  void broadcastHistory();
}

void sendUserIdentity();

type SelectionInfo =
  | { hasSelection: false }
  | { hasSelection: true; id?: string; name: string; width: number; height: number; count: number; pixelCount: number };

function isExportable(node: SceneNode): node is SceneNode & ExportMixin & LayoutMixin {
  return "exportAsync" in node && "width" in node;
}

function getSelectionInfo(): SelectionInfo {
  const sel = figma.currentPage.selection.filter(isExportable);
  if (sel.length === 0) return { hasSelection: false };
  const first = sel[0];
  const w = Math.round(first.width), h = Math.round(first.height);
  return {
    hasSelection: true,
    id: first.id,
    name: sel.length === 1 ? first.name : `${sel.length} layers`,
    width: w,
    height: h,
    count: sel.length,
    pixelCount: w * h,
  };
}

let previewDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function broadcastSelection() {
  figma.ui.postMessage({ type: "selection-changed", payload: getSelectionInfo() });
  if (previewDebounceTimer !== null) {
    clearTimeout(previewDebounceTimer);
  }
  previewDebounceTimer = setTimeout(() => {
    previewDebounceTimer = null;
    void pushPreview();
  }, 80);
}

broadcastSelection();
figma.on("selectionchange", broadcastSelection);

async function pushPreview() {
  const sel = figma.currentPage.selection.filter(isExportable);
  if (sel.length === 0) { figma.ui.postMessage({ type: "preview-update", payload: null }); return; }
  try {
    const node = sel[0];
    const savedFgHash = "getPluginData" in node ? node.getPluginData("removebg_fg_hash") : "";
    if (savedFgHash) {
      const img = figma.getImageByHash(savedFgHash);
      if (img) {
        const bytes = await img.getBytesAsync();
        figma.ui.postMessage({ type: "preview-update", payload: bytes });
        return;
      }
    }
    if ("fills" in node && Array.isArray(node.fills)) {
      const fgFill = [...node.fills].reverse().find(f => f.type === "IMAGE") as ImagePaint | undefined;
      if (fgFill?.imageHash) {
        const img = figma.getImageByHash(fgFill.imageHash);
        if (img) {
          const bytes = await img.getBytesAsync();
          figma.ui.postMessage({ type: "preview-update", payload: bytes });
          return;
        }
      }
    }
    // Constrain preview to max 500px for snappy transfer and rendering
    const maxDim = Math.max(sel[0].width, sel[0].height);
    const scale = maxDim > 500 ? 500 / maxDim : 1;
    const bytes = await sel[0].exportAsync({ format: "PNG", constraint: { type: "SCALE", value: scale } });
    figma.ui.postMessage({ type: "preview-update", payload: bytes });
  } catch { figma.ui.postMessage({ type: "preview-update", payload: null }); }
}

figma.ui.onmessage = async (msg: { type: string;[k: string]: unknown }) => {
  switch (msg.type) {
    case "get-walkthrough-state": {
      const requestId = typeof msg.requestId === "string" ? msg.requestId : "";
      try {
        const payload = await figma.clientStorage.getAsync(WALKTHROUGH_STORAGE_KEY);
        figma.ui.postMessage({
          type: "walkthrough-storage-result",
          requestId,
          operation: "load",
          payload: payload ?? null,
        });
      } catch (error) {
        figma.ui.postMessage({
          type: "walkthrough-storage-result",
          requestId,
          operation: "load",
          error: error instanceof Error ? error.message : "Could not load walkthrough preferences.",
        });
      }
      break;
    }

    case "set-walkthrough-state": {
      const requestId = typeof msg.requestId === "string" ? msg.requestId : "";
      try {
        await figma.clientStorage.setAsync(WALKTHROUGH_STORAGE_KEY, msg.payload);
        figma.ui.postMessage({
          type: "walkthrough-storage-result",
          requestId,
          operation: "save",
        });
      } catch (error) {
        figma.ui.postMessage({
          type: "walkthrough-storage-result",
          requestId,
          operation: "save",
          error: error instanceof Error ? error.message : "Could not save walkthrough preferences.",
        });
      }
      break;
    }

    case "request-selection": broadcastSelection(); break;
    case "request-preview": void pushPreview(); break;
    case "request-user-id": void sendUserIdentity(); break;

    case "export-selected-image": {
      const sel = figma.currentPage.selection.filter(isExportable);
      if (sel.length !== 1) { figma.ui.postMessage({ type: "export-error", payload: "Select a single layer first." }); break; }
      try {
        const node = sel[0];
        if ("fills" in node && Array.isArray(node.fills)) {
          const fgFill = [...node.fills].reverse().find(f => f.type === "IMAGE") as ImagePaint | undefined;
          if (fgFill?.imageHash) {
            const img = figma.getImageByHash(fgFill.imageHash);
            if (img) {
              const bytes = await img.getBytesAsync();
              figma.ui.postMessage({ type: "export-success", payload: bytes });
              break;
            }
          }
        }
        const bytes = await (sel[0] as SceneNode & ExportMixin).exportAsync({ format: "PNG" });
        figma.ui.postMessage({ type: "export-success", payload: bytes });
      } catch (e) { figma.ui.postMessage({ type: "export-error", payload: e instanceof Error ? e.message : "Export failed." }); }
      break;
    }

    case "insert-result-image": {
      let bytes: Uint8Array;
      let mode: "new" | "replace" = "new";
      let nodeId: string | undefined;

      if (msg.payload instanceof Uint8Array) {
        bytes = msg.payload;
      } else {
        const data = msg.payload as { bytes: Uint8Array; mode?: "new" | "replace"; nodeId?: string };
        bytes = data.bytes;
        mode = data.mode || "new";
        nodeId = data.nodeId;
      }

      try {
        const img = figma.createImage(bytes);

        // If replace mode, replace the image fill on the target layer (by nodeId or active selection)
        if (mode === "replace") {
          let node: SceneNode | null = null;
          if (nodeId) {
            if ("getNodeByIdAsync" in figma) {
              node = (await (figma as any).getNodeByIdAsync(nodeId)) as SceneNode | null;
            } else {
              node = (figma as any).getNodeById(nodeId) as SceneNode | null;
            }
          }
          if (!node && figma.currentPage.selection.length > 0) {
            node = figma.currentPage.selection[0];
          }

          if (node && "fills" in node) {
            const fgFill: ImagePaint = { type: "IMAGE", imageHash: img.hash, scaleMode: "FILL" };
            node.fills = [fgFill];
            if ("setPluginData" in node) {
              node.setPluginData("removebg_fg_hash", img.hash);
            }
            figma.currentPage.selection = [node];
            figma.viewport.scrollAndZoomIntoView([node]);
            figma.notify("Replaced layer with background-removed result.");
            figma.ui.postMessage({ type: "insert-success", nodeId: node.id });
            void pushPreview();
            break;
          }
        }

        // Standard new layer placement
        const { width, height } = await img.getSizeAsync();
        const rect = figma.createRectangle();
        rect.resize(width, height);
        rect.fills = [{ type: "IMAGE", imageHash: img.hash, scaleMode: "FILL" }];
        rect.setPluginData("removebg_fg_hash", img.hash);
        rect.x = figma.viewport.center.x - width / 2;
        rect.y = figma.viewport.center.y - height / 2;
        rect.name = "RemoveBG result";
        figma.currentPage.appendChild(rect);
        figma.currentPage.selection = [rect];
        figma.viewport.scrollAndZoomIntoView([rect]);
        figma.notify("Added to canvas as new layer.");
        figma.ui.postMessage({ type: "insert-success", nodeId: rect.id });
        void pushPreview();
      } catch (e) { figma.notify(e instanceof Error ? e.message : "Couldn't place result."); }
      break;
    }

    case "resize-selection": {
      const { width, height } = msg as unknown as { width: number; height: number };
      const sel = figma.currentPage.selection.filter((n): n is SceneNode & LayoutMixin => "resize" in n);
      if (sel.length === 0) { figma.notify("Select a layer to resize."); break; }
      sel.forEach(n => n.resize(width, height));
      figma.notify(`Resized to ${width}×${height}.`);
      void pushPreview();
      break;
    }

    case "apply-image-adjustments": {
      const { brightness, contrast, saturation, opacity, backgroundPreset, imageFilterPreset, customBgBytes } = msg as unknown as {
        brightness: number; contrast: number; saturation: number;
        opacity?: number; backgroundPreset?: string; imageFilterPreset?: string;
        customBgBytes?: Uint8Array;
      };
      function getImageNodes(nodes: readonly SceneNode[]): (SceneNode & MinimalFillsMixin)[] {
        const result: (SceneNode & MinimalFillsMixin)[] = [];
        for (const n of nodes) {
          if ("fills" in n && Array.isArray(n.fills) && n.fills.some(f => f.type === "IMAGE")) {
            result.push(n as SceneNode & MinimalFillsMixin);
          } else if ("children" in n) {
            result.push(...getImageNodes((n as ChildrenMixin).children));
          } else if ("fills" in n) {
            result.push(n as SceneNode & MinimalFillsMixin);
          }
        }
        return result;
      }
      const sel = getImageNodes(figma.currentPage.selection);
      for (const node of sel) {
        if ("opacity" in node && typeof opacity === "number") {
          node.opacity = opacity / 100;
        }

        const fills = node.fills;
        if (fills === figma.mixed || !Array.isArray(fills)) continue;

        // Locate the foreground image fill (the cut-out subject)
        // Figma paints fills bottom-to-top, so the foreground subject is always on top.
        // We first check if the node has a stored 'removebg_fg_hash'.
        const savedFgHash = "getPluginData" in node ? node.getPluginData("removebg_fg_hash") : "";
        let fgFill: ImagePaint | undefined;
        if (savedFgHash) {
          fgFill = fills.find(f => f.type === "IMAGE" && (f as ImagePaint).imageHash === savedFgHash) as ImagePaint | undefined;
        }
        if (!fgFill) {
          // Fallback: topmost IMAGE fill in the fills array
          fgFill = [...fills].reverse().find(f => f.type === "IMAGE") as ImagePaint | undefined;
        }
        if (!fgFill) continue;

        // Save foreground image hash so we consistently identify the cutout subject
        if ("setPluginData" in node && fgFill.imageHash) {
          node.setPluginData("removebg_fg_hash", fgFill.imageHash);
        }

        // Base filters from sliders (0-100 → -1 to 1)
        const baseFilters = {
          exposure: (brightness - 50) / 50,
          contrast: (contrast - 50) / 50,
          saturation: (saturation - 50) / 50,
          temperature: 0,
          tint: 0,
          highlights: 0,
          shadows: 0,
        };

        // Named image filter overrides — applied on top of slider values
        const filterOverrides: Partial<typeof baseFilters> = {};
        if (imageFilterPreset && imageFilterPreset !== "normal") {
          switch (imageFilterPreset) {
            case "grayscale": filterOverrides.saturation = -1; break;
            case "sepia": filterOverrides.saturation = -0.5; filterOverrides.temperature = 0.4; filterOverrides.tint = 0.1; break;
            case "vivid": filterOverrides.saturation = 0.6; filterOverrides.contrast = 0.15; filterOverrides.highlights = 0.1; break;
            case "cool": filterOverrides.temperature = -0.5; filterOverrides.shadows = 0.1; break;
            case "warm": filterOverrides.temperature = 0.35; filterOverrides.tint = 0.1; break;
            case "fade": filterOverrides.saturation = -0.2; filterOverrides.contrast = -0.2; filterOverrides.exposure = 0.1; filterOverrides.highlights = 0.2; break;
            case "matte": filterOverrides.saturation = -0.2; filterOverrides.contrast = -0.15; filterOverrides.exposure = 0.05; filterOverrides.shadows = 0.15; break;
            case "dramatic": filterOverrides.contrast = 0.4; filterOverrides.saturation = 0.2; filterOverrides.exposure = -0.1; break;
            case "retro": filterOverrides.saturation = -0.3; filterOverrides.temperature = 0.2; filterOverrides.tint = 0.05; filterOverrides.contrast = 0.1; break;
          }
        }

        const updatedFgFill: ImagePaint = {
          ...fgFill,
          filters: { ...baseFilters, ...filterOverrides },
        };

        if (backgroundPreset) {
          // Clear any drop-shadow effect if switching away from the shadow preset
          if (backgroundPreset !== "shadow" && "effects" in node && Array.isArray((node as any).effects)) {
            (node as any).effects = [];
          }

          if (backgroundPreset === "transparent") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [updatedFgFill];
          } else if (backgroundPreset === "custom-image") {
            if (customBgBytes) {
              const bgImg = figma.createImage(customBgBytes);
              if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", bgImg.hash);
              const bgFill: ImagePaint = { type: "IMAGE", imageHash: bgImg.hash, scaleMode: "FILL" };
              node.fills = [bgFill, updatedFgFill];
            } else {
              // Preserve existing background image on the layer
              const savedBgHash = "getPluginData" in node ? node.getPluginData("removebg_bg_hash") : "";
              let existingBgFill: ImagePaint | undefined;
              if (savedBgHash) {
                existingBgFill = fills.find(f => f.type === "IMAGE" && (f as ImagePaint).imageHash === savedBgHash) as ImagePaint | undefined;
              }
              if (!existingBgFill) {
                existingBgFill = fills.find(f => f.type === "IMAGE" && f !== fgFill) as ImagePaint | undefined;
              }
              if (existingBgFill) {
                node.fills = [existingBgFill, updatedFgFill];
              } else {
                node.fills = [updatedFgFill];
              }
            }
          } else if (backgroundPreset === "white") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }, updatedFgFill];
          } else if (backgroundPreset === "black") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, updatedFgFill];
          } else if (backgroundPreset === "sand") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 245 / 255, g: 230 / 255, b: 211 / 255 } }, updatedFgFill];
          } else if (backgroundPreset === "gradient") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            // gradientTransform for 180deg (top → bottom): [[1,0,0],[0,1,0]]
            // This matches the CSS linear-gradient(180deg, …) used in the preview.
            node.fills = [
              {
                type: "GRADIENT_LINEAR",
                gradientTransform: [[1, 0, 0], [0, 1, 0]],
                gradientStops: [
                  { position: 0, color: { r: 108 / 255, g: 71 / 255, b: 255 / 255, a: 1 } },
                  { position: 1, color: { r: 236 / 255, g: 72 / 255, b: 153 / 255, a: 1 } }
                ]
              },
              updatedFgFill
            ];
          } else if (backgroundPreset === "steel") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 156 / 255, g: 163 / 255, b: 175 / 255 } }, updatedFgFill];
          } else if (backgroundPreset === "shadow") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [updatedFgFill];
            if ("effects" in node) {
              (node as any).effects = [
                {
                  type: "DROP_SHADOW",
                  color: { r: 0, g: 0, b: 0, a: 0.15 },
                  offset: { x: 0, y: 6 },
                  radius: 14,
                  visible: true,
                  blendMode: "NORMAL"
                }
              ];
            }
          } else if (backgroundPreset === "wood") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 139 / 255, g: 90 / 255, b: 43 / 255 } }, updatedFgFill];
          } else if (backgroundPreset === "sky") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 135 / 255, g: 206 / 255, b: 235 / 255 } }, updatedFgFill];
          } else if (backgroundPreset === "lavender") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 230 / 255, g: 230 / 255, b: 250 / 255 } }, updatedFgFill];
          } else if (backgroundPreset === "mint") {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            node.fills = [{ type: "SOLID", color: { r: 189 / 255, g: 252 / 255, b: 201 / 255 } }, updatedFgFill];
          } else if (backgroundPreset.startsWith("#")) {
            if ("setPluginData" in node) node.setPluginData("removebg_bg_hash", "");
            const r = parseInt(backgroundPreset.substring(1, 3), 16) / 255;
            const g = parseInt(backgroundPreset.substring(3, 5), 16) / 255;
            const b = parseInt(backgroundPreset.substring(5, 7), 16) / 255;
            node.fills = [{ type: "SOLID", color: { r, g, b } }, updatedFgFill];
          }
        } else {
          // If no backgroundPreset was specified, keep all existing non-foreground fills intact
          const bgFills = fills.filter(f => f !== fgFill);
          node.fills = [...bgFills, updatedFgFill];
        }
      }
      figma.notify("Adjustments applied.");
      void pushPreview();
      break;
    }

    case "list-selection": {
      const sel = figma.currentPage.selection.filter(isExportable);
      figma.ui.postMessage({ type: "list-selection-result", payload: sel.map(n => ({ id: n.id, name: n.name })) });
      break;
    }

    case "export-node-by-id": {
      const { requestId, nodeId } = msg as unknown as { requestId: string; nodeId: string };
      try {
        let node: SceneNode | null = null;
        node = (figma.currentPage.selection.find(n => n.id === nodeId) as SceneNode) || null;
        if (!node) {
          if ("getNodeByIdAsync" in figma) {
            node = (await (figma as any).getNodeByIdAsync(nodeId)) as SceneNode | null;
          } else {
            node = (figma as any).getNodeById(nodeId) as SceneNode | null;
          }
        }
        if (!node || !isExportable(node as SceneNode)) {
          figma.ui.postMessage({ type: "export-node-result", payload: { requestId, error: "Layer not found." } });
          break;
        }
        const bytes = await (node as SceneNode & ExportMixin).exportAsync({ format: "PNG" });
        figma.ui.postMessage({ type: "export-node-result", payload: { requestId, bytes } });
      } catch (e) {
        figma.ui.postMessage({ type: "export-node-result", payload: { requestId, error: e instanceof Error ? e.message : "Failed." } });
      }
      break;
    }

    case "export-selection-batch": {
      const sel = figma.currentPage.selection.filter(isExportable);
      if (sel.length === 0) {
        figma.ui.postMessage({ type: "export-selection-batch-result", payload: [] });
        break;
      }
      try {
        const results = await Promise.all(
          sel.map(async node => {
            const bytes = await (node as SceneNode & ExportMixin).exportAsync({ format: "PNG" });
            return {
              id: node.id,
              name: node.name,
              bytes,
              width: Math.round(node.width),
              height: Math.round(node.height),
            };
          })
        );
        figma.ui.postMessage({ type: "export-selection-batch-result", payload: results });
      } catch (e) {
        figma.notify("Failed to export canvas selection.");
        figma.ui.postMessage({ type: "export-selection-batch-result", payload: [] });
      }
      break;
    }

    case "insert-batch-result-images": {
      const { items } = msg as unknown as { items: Array<{ name: string; bytes: Uint8Array }> };
      if (!items || items.length === 0) break;
      try {
        const createdNodes: SceneNode[] = [];
        const startX = figma.viewport.center.x;
        const startY = figma.viewport.center.y;
        const cols = Math.min(4, Math.ceil(Math.sqrt(items.length)));
        const GAP = 32;

        let curX = startX;
        let curY = startY;
        let rowMaxH = 0;

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const img = figma.createImage(item.bytes);
          const { width, height } = await img.getSizeAsync();
          const rect = figma.createRectangle();
          rect.resize(width, height);
          rect.fills = [{ type: "IMAGE", imageHash: img.hash, scaleMode: "FILL" }];
          rect.setPluginData("removebg_fg_hash", img.hash);
          rect.name = item.name || `Batch Result ${i + 1}`;

          rect.x = curX;
          rect.y = curY;
          figma.currentPage.appendChild(rect);
          createdNodes.push(rect);

          rowMaxH = Math.max(rowMaxH, height);
          if ((i + 1) % cols === 0) {
            curX = startX;
            curY += rowMaxH + GAP;
            rowMaxH = 0;
          } else {
            curX += width + GAP;
          }
        }

        figma.currentPage.selection = createdNodes;
        figma.viewport.scrollAndZoomIntoView(createdNodes);
        figma.notify(`Placed ${createdNodes.length} batch images on canvas.`);
      } catch (e) {
        figma.notify(e instanceof Error ? e.message : "Couldn't place batch results.");
      }
      break;
    }

    case "persist-plan-status": {
      cachedPlanStatus = msg.payload;
      try {
        void figma.clientStorage.setAsync("removebg_plan_status", msg.payload);
      } catch {}
      break;
    }

    case "request-history-list": {
      void broadcastHistory();
      break;
    }

    case "save-history-item": {
      const item = msg.payload as any;
      const highResBytes = msg.highResBytes as Uint8Array | undefined;
      if (item && item.id) {
        try {
          const currentList = await getStoredHistory();
          const filtered = currentList.filter((i) => i.id !== item.id);
          const updated = [item, ...filtered].slice(0, MAX_HISTORY_ITEMS);
          await saveStoredHistory(updated);

          // Save high-res compressed bytes in separate clientStorage key
          if (highResBytes && highResBytes.length > 0) {
            void figma.clientStorage.setAsync("removebg_img_" + item.id, highResBytes);
          }

          // Clean up evicted items from storage
          const updatedIds = new Set(updated.map((i) => i.id));
          for (const oldItem of currentList) {
            if (!updatedIds.has(oldItem.id)) {
              try {
                void figma.clientStorage.deleteAsync("removebg_img_" + oldItem.id);
              } catch {}
            }
          }

          figma.ui.postMessage({ type: "history-list-updated", payload: updated });
        } catch (e) {
          console.warn("Error saving history item:", e);
        }
      }
      break;
    }

    case "request-history-image-bytes": {
      const { requestId, id } = msg as unknown as { requestId: string; id: string };
      try {
        const storedBytes = await figma.clientStorage.getAsync("removebg_img_" + id);
        figma.ui.postMessage({
          type: "history-image-bytes-result",
          requestId,
          id,
          bytes: storedBytes instanceof Uint8Array ? storedBytes : null,
        });
      } catch {
        figma.ui.postMessage({
          type: "history-image-bytes-result",
          requestId,
          id,
          bytes: null,
        });
      }
      break;
    }

    case "delete-history-item": {
      const { id } = msg.payload as { id: string };
      if (id) {
        try {
          const currentList = await getStoredHistory();
          const updated = currentList.filter((i) => i.id !== id);
          await saveStoredHistory(updated);
          try {
            void figma.clientStorage.deleteAsync("removebg_img_" + id);
          } catch {}
          figma.ui.postMessage({ type: "history-list-updated", payload: updated });
        } catch (e) {
          console.warn("Error deleting history item:", e);
        }
      }
      break;
    }

    case "clear-all-history": {
      try {
        const currentList = await getStoredHistory();
        for (const it of currentList) {
          try {
            void figma.clientStorage.deleteAsync("removebg_img_" + it.id);
          } catch {}
        }
        await saveStoredHistory([]);
        figma.ui.postMessage({ type: "history-list-updated", payload: [] });
      } catch (e) {
        console.warn("Error clearing history:", e);
      }
      break;
    }

    case "resize-window": {
      const { width, height } = msg as unknown as { width: number; height: number };
      if (typeof width === "number" && typeof height === "number") {
        figma.ui.resize(width, height);
      }
      break;
    }

    case "count-other-page-images": {
      const { requestId, excludeNodeId, excludeNodeIds } = msg as unknown as {
        requestId: string;
        excludeNodeId?: string;
        excludeNodeIds?: string[];
      };
      try {
        const excluded = new Set<string>(Array.isArray(excludeNodeIds) ? excludeNodeIds : []);
        if (excludeNodeId) excluded.add(excludeNodeId);

        const matches = figma.currentPage.findAll((n) => {
          if (excluded.has(n.id)) return false;
          if (!isExportable(n)) return false;
          if ("visible" in n && !n.visible) return false;
          if ("getPluginData" in n && n.getPluginData("removebg_fg_hash")) return false;
          return "fills" in n && Array.isArray(n.fills) && n.fills.some((f) => f.type === "IMAGE");
        });
        figma.ui.postMessage({
          type: "other-page-images-result",
          requestId,
          count: matches.length,
          items: matches.slice(0, 15).map((n) => ({
            id: n.id,
            name: n.name,
            width: Math.round((n as SceneNode & LayoutMixin).width),
            height: Math.round((n as SceneNode & LayoutMixin).height),
          })),
        });
      } catch {
        figma.ui.postMessage({
          type: "other-page-images-result",
          requestId,
          count: 0,
          items: [],
        });
      }
      break;
    }

    case "open-external": figma.openExternal(msg.payload as string); break;
    case "notify": figma.notify(msg.payload as string); break;
    case "close-plugin": figma.closePlugin(); break;
  }
};
