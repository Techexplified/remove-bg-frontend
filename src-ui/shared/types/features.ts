import type { Plan } from "./api";

export type FeatureId =
  | "remove_bg_basic"
  | "crop_resize"
  | "color_background_fill"
  | "ai_background"
  | "ai_shadows"
  | "ai_relighting"
  | "batch_process"
  | "resize_export"
  | "hd_export"
  | "ai_upscale"
  | "ai_image_gen"
  | "ai_logo_maker"
  | "background_studio";

export interface FeatureDef {
  id: FeatureId;
  label: string;
  description: string;
  icon: string;
  credits: number;
  needsInputImage: boolean;
  needsPrompt: boolean;
  minPlan: Plan;
  needsOutputSize?: boolean;
  needsColor?: boolean;
  maxInputPixels?: number;
  badge?: "New" | "Popular" | "Preview" | "Free";
  hasSubScreen?: boolean; // AI features with dedicated output screens
}

export type ProcessingStage = "idle" | "exporting" | "uploading" | "processing" | "success" | "error";

export interface ProcessingState {
  stage: ProcessingStage;
  featureLabel?: string;
  errorMessage?: string;
  refunded?: boolean;
  progress?: number; // 0-100 for upload
  originalSize?: string;
  originalSub?: string;
  targetSize?: string;
  targetSub?: string;
  extraBullets?: string[];
}

export type SectionId = "features" | "edit_studio" | "toolbox" | "account" | "help" | "legal" | "settings" | "batch" | "batch_results" | "resize_export" | "background_studio" | "preview" | "history" | "playground";

export type ModalKind = "none" | "topup" | "frozen_topup" | "plan_picker" | "prompt" | "options" | "coming_soon" | "feature_preview" | "bg_studio_gateway";

export interface Toast {
  id: string;
  kind: "error" | "info" | "success" | "warning";
  title: string;
  message?: string;
  cta?: { label: string; action: "topup" | "manage_plan" | "retry" };
}
