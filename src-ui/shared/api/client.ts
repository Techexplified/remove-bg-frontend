import type { FeatureId, PlanStatus, ManagePlanUrls, CheckoutResponse, CheckoutStatusResponse, PackId, RunFeatureOptions, FeedbackPayload, PreferencesPayload } from "../types/api";

// Confirmed against the handoff doc — the single source of truth for the base URL.
// PRODUCTION WARNING: Restore this production URL (and remove the ngrok URL + ngrok header below) before publishing!
// const API_BASE_URL = "https://removebgapi-pf6diz22ka-uc.a.run.app";
const API_BASE_URL = "https://tutor-kissable-captivity.ngrok-free.dev/explified-app/us-central1/removeBgApi"; // TEMP LOCAL TEST MODE (ngrok) — DO NOT SHIP TO PRODUCTION

// Module-level token cache — NOT Redux state, NOT React state. This is the
// crux of the fix: RTK Query's fetchBaseQuery re-derives its prepareHeaders
// closure on every dispatch through the store/middleware pipeline, which
// introduced a race where the very first request(s) could fire before the
// figma-user-id / session token were actually readable at header-build time.
// A plain module-scoped variable, read synchronously inside apiFetch, has no
// such race: whatever the most recent successful /status call stored is what
// the next call sends, full stop.
let cachedSessionToken: string | null = null;
export function resetSession() {
  cachedSessionToken = null;
}
export function storeSessionToken(token: string) {
  cachedSessionToken = token;
}

function getFigmaUserId(): string {
  const stored = (window as unknown as { __figmaUserId?: string | null }).__figmaUserId;
  if (!stored) throw new Error("Figma user id not available yet");
  return stored;
}

// figma.currentUser.name is string | null in Figma's API. The backend
// handles empty strings identically to a missing header (converts to null
// before storing), so ?? "" is the correct guard.
function getFigmaDisplayName(): string {
  return (window as unknown as { __figmaDisplayName?: string }).__figmaDisplayName ?? "";
}

async function apiFetch(path: string, options: RequestInit = {}, isRetry = false): Promise<Response> {
  const headers = new Headers(options.headers);
  headers.set("x-figma-user-id", getFigmaUserId());
  headers.set("x-figma-display-name", getFigmaDisplayName()); // required by backend
  headers.set("ngrok-skip-browser-warning", "true"); // PRODUCTION WARNING: TEMP LOCAL NGROK HEADER — remove before publishing!
  if (cachedSessionToken) headers.set("Authorization", `Bearer ${cachedSessionToken}`);

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers, cache: "no-store" });

  // ── Section A3: Token Lifecycle 401 auto-retry ──
  if (response.status === 401 && !isRetry) {
    if (!path.includes("/api/subscription/status")) {
      try {
        // Clear stale session token so fetchPlanStatus() requests a fresh one cleanly
        resetSession();
        await fetchPlanStatus();
        const retryHeaders = new Headers(options.headers);
        retryHeaders.set("x-figma-user-id", getFigmaUserId());
        retryHeaders.set("x-figma-display-name", getFigmaDisplayName());
        retryHeaders.set("ngrok-skip-browser-warning", "true"); // PRODUCTION WARNING: TEMP LOCAL NGROK HEADER — remove before publishing!
        if (cachedSessionToken) retryHeaders.set("Authorization", `Bearer ${cachedSessionToken}`);
        return fetch(`${API_BASE_URL}${path}`, { ...options, headers: retryHeaders, cache: "no-store" });
      } catch {
        return response;
      }
    } else if (cachedSessionToken) {
      // /status itself failed with 401 while sending cachedSessionToken.
      // Clear the token and retry once without Bearer (first-call semantics).
      resetSession();
      const retryHeaders = new Headers(options.headers);
      retryHeaders.set("x-figma-user-id", getFigmaUserId());
      retryHeaders.set("x-figma-display-name", getFigmaDisplayName());
      retryHeaders.set("ngrok-skip-browser-warning", "true"); // PRODUCTION WARNING: TEMP LOCAL NGROK HEADER — remove before publishing!
      retryHeaders.delete("Authorization");
      return fetch(`${API_BASE_URL}${path}`, { ...options, headers: retryHeaders, cache: "no-store" });
    }
  }

  // ── Transient Rate-Limit (429) or Server Cold-Start (503) auto-retry ──
  if ((response.status === 429 || response.status === 503) && !isRetry) {
    let errCode: string | undefined;
    if (response.status === 503) {
      const errBody = await response.clone().json().catch(() => null);
      errCode = errBody?.error ?? errBody?.code;
    }
    if (errCode !== "topup_unavailable" && errCode !== "checkout_unavailable") {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return apiFetch(path, options, true);
    }
  }

  return response;
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

async function parseError(response: Response): Promise<{ message: string; code?: string }> {
  try {
    const body = await response.json();
    return { message: body.message ?? `Request failed (${response.status})`, code: body.error ?? body.code };
  } catch {
    return { message: `Request failed (${response.status})` };
  }
}

// ---- Status ----

export async function fetchPlanStatus(): Promise<PlanStatus> {
  const response = await apiFetch("/api/subscription/status");
  if (!response.ok) {
    const e = await parseError(response);
    throw new ApiError(e.message, response.status, e.code);
  }
  const d = await response.json();
  const status: PlanStatus = {
    plan: d.plan ?? "free",
    isActive: d.isActive ?? false,
    credits: d.credits ?? 0,
    topupCreditsStarter: d.topup_credits_starter ?? 0,
    topupCreditsPro: d.topup_credits_pro ?? 0,
    topupFrozen: d.topup_frozen === true,
    topupFrozenDaysLeft: d.topup_frozen_days_left ?? null,
    topupExpiresAt: d.topup_expires_at ?? null,
    topupPacks: Array.isArray(d.topupPacks) ? d.topupPacks : [],
    starterEndedAt: d.starterEndedAt ?? null,
    daysLeft: d.days_left ?? 0,
    subscriptionEndsAt: d.subscription_ends_at ?? null,
    canBuyTopup: d.can_buy_topup ?? false,
    scheduledPlanChange: d.scheduled_plan_change ?? null,
    scheduledCancelAt: d.scheduled_cancel_at ?? null,
    lowBalance: d.low_balance ?? false,
    overageCredits: d.overage_credits ?? 0,
    dodoLedgerEnabled: d.dodo_ledger_enabled ?? false,
    sessionToken: d.sessionToken ?? "",
    featuresLocked: d.features_locked === true,
    // AI Trial + Feedback fields
    aiTrialUsed: d.ai_trial_used ?? false,
    featureInterests: Array.isArray(d.feature_interests) ? d.feature_interests : [],
    feedbackPromptsEnabled: d.feedback_prompts_enabled ?? true,
    reviewPromptShown: d.review_prompt_shown ?? false,
  };

  // --- DEV OVERRIDE (Set to true to simulate Starter plan; false for real backend) ---
  const DEV_SIMULATE_STARTER = false;
  if (DEV_SIMULATE_STARTER) {
    status.plan = "starter";
    status.isActive = true;
    status.credits = 14;
    status.canBuyTopup = true;
    status.daysLeft = 24;
  }

  if (status.sessionToken) storeSessionToken(status.sessionToken);
  return status;
}

// ---- Manage Plan (Dodo Payments portal) ----

export async function fetchManagePlanUrls(): Promise<ManagePlanUrls> {
  const response = await apiFetch("/api/subscription/manage-plan");
  if (!response.ok) {
    const e = await parseError(response);
    throw new ApiError(e.message, response.status, e.code);
  }
  const d = await response.json();
  const portalUrl = d.portal_url || d.portalUrl || d.url || d.customer_portal_url || "";
  const cancelUrl = d.cancel_url || d.cancelUrl || "";
  const updatePaymentUrl = d.update_payment_url || d.updatePaymentUrl || "";
  return { portalUrl, cancelUrl, updatePaymentUrl };
}

// ---- Checkout ----

export async function initCheckout(planId: "starter" | "pro"): Promise<CheckoutResponse> {
  const response = await apiFetch("/api/checkout/init", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ planId }),
  });
  if (!response.ok) {
    const e = await parseError(response);
    if (e.code === "already_on_plan") throw new ApiError("You're already on this plan.", response.status, e.code);
    if (e.code === "checkout_unavailable") throw new ApiError(e.message || "Checkout is not available right now.", response.status, e.code);
    if (e.code === "token_required" || e.code === "invalid_token")
      throw new ApiError("Session expired — reopening plugin.", response.status, e.code);
    throw new ApiError(e.message, response.status, e.code);
  }
  const d = await response.json();
  if (d.checkoutUrl) return { kind: "redirect", checkoutUrl: d.checkoutUrl };
  if (d.changedInPlace) return { kind: "changed_in_place", message: d.message ?? "Plan updated." };
  if (d.scheduled) return { kind: "scheduled", message: d.message ?? "Change scheduled.", effectiveAt: d.effective_at_estimate ?? null };
  throw new ApiError("Unexpected checkout response.", 200);
}

export async function initTopUp(packId: PackId): Promise<{ checkoutUrl: string; sessionId: string | null }> {
  const response = await apiFetch("/api/checkout/topup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packId }),
  });
  if (!response.ok) {
    const e = await parseError(response);
    if (e.code === "plan_required") throw new ApiError("Upgrade to Starter or Pro to buy top-up credits.", response.status, e.code);
    if (e.code === "cancellation_scheduled") throw new ApiError("Your subscription is scheduled to cancel at cycle end. Reactivate first to buy top-ups.", response.status, e.code);
    if (e.code === "topup_unavailable") throw new ApiError("Top-up packs are temporarily unavailable right now.", response.status, e.code);
    throw new ApiError(e.message, response.status, e.code);
  }
  const d = await response.json();
  if (!d.checkoutUrl) throw new ApiError("Unexpected top-up response.", 200);
  return { checkoutUrl: d.checkoutUrl, sessionId: d.sessionId ?? null };
}

export async function fetchCheckoutStatus(sessionId: string): Promise<CheckoutStatusResponse> {
  const response = await apiFetch(`/api/checkout/status?sessionId=${encodeURIComponent(sessionId)}`);
  if (!response.ok) {
    const e = await parseError(response);
    throw new ApiError(e.message, response.status, e.code);
  }
  return await response.json();
}

// ---- Features ----

const FEATURE_PATHS: Record<FeatureId, string> = {
  remove_bg_basic: "/api/features/remove-bg-basic",
  crop_resize: "/api/features/crop-resize",
  color_background_fill: "/api/features/color-background-fill",
  ai_background: "/api/features/ai-background",
  ai_shadows: "/api/features/ai-shadows",
  ai_relighting: "/api/features/ai-relighting",
  batch_process: "/api/features/remove-bg-basic",
  resize_export: "/api/features/crop-resize",
  hd_export: "/api/features/hd-export",
  ai_upscale: "/api/features/ai-upscale",
  ai_image_gen: "/api/features/ai-image-gen",
  ai_logo_maker: "/api/features/ai-logo-maker",
  background_studio: "/api/features/color-background-fill",
};

const PROMPT_FEATURES: FeatureId[] = ["ai_image_gen", "ai_logo_maker"];

export async function runFeature(
  featureId: FeatureId,
  imageBytes: Uint8Array | null,
  options: RunFeatureOptions = {}
): Promise<Uint8Array> {
  const usesJson = PROMPT_FEATURES.includes(featureId);
  let path = FEATURE_PATHS[featureId];
  const qp = new URLSearchParams();
  if (options.outputSize) qp.set("outputSize", options.outputSize);
  if (options.color) qp.set("color", options.color);
  // AI Background: prompt goes in the query string (body is raw image bytes)
  if (options.prompt && !usesJson) qp.set("prompt", options.prompt);
  // AI Shadows
  if (options.shadowMode) qp.set("shadowMode", options.shadowMode);
  if (options.shadowDirection) qp.set("shadowDirection", options.shadowDirection);
  if (options.shadowIntensity) qp.set("shadowIntensity", options.shadowIntensity);
  if (options.shadowSpread) qp.set("shadowSpread", options.shadowSpread);
  // AI Relighting
  if (options.lightingMode && options.lightingMode !== "auto") qp.set("lightingMode", options.lightingMode);
  if ([...qp].length > 0) path += `?${qp.toString()}`;

  const response = usesJson
    ? await apiFetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: options.prompt ?? "" }),
      })
    : await apiFetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: new Blob([(imageBytes ?? new Uint8Array()) as unknown as BlobPart]),
      });

  if (!response.ok) {
    const e = await parseError(response);
    const ERROR_MAP: Record<string, string> = {
      image_too_large_for_upscale: "Image too large — try under 1000×1000px. Credits refunded.",
      unsupported_color_format: "Use a named color (red, blue, white…), not a hex code.",
      insufficient_credits: "Not enough credits.",
      pro_plan_required: "This feature needs the Pro plan.",
      plan_required: "Subscribe to Starter or Pro to continue using your plan features.",
      topup_frozen_plan_required: "Your top-up credits are frozen — resubscribe to unlock & use them.",
      feature_provider_error: "Processing failed — your credits were automatically refunded.",
      credit_service_unavailable: "Credit service temporarily unavailable — your credits weren't charged. Please retry.",
      topup_unavailable: "Top-up packs are temporarily unavailable right now.",
      checkout_unavailable: "Plan checkout is not available right now.",
      invalid_shadow_direction: "Invalid shadow direction value.",
      invalid_shadow_intensity: "Shadow intensity must be between 0 and 1.",
      invalid_shadow_spread: "Shadow spread must be small, medium, or large.",
      invalid_lighting_mode: "Invalid lighting mode selected.",
    };
    throw new ApiError(ERROR_MAP[e.code ?? ""] ?? e.message, response.status, e.code);
  }
  return new Uint8Array(await response.arrayBuffer());
}

export async function cancelSubscription(): Promise<{ scheduled: boolean; cancelsAt: string; message: string }> {
  const response = await apiFetch("/api/subscription/cancel", {
    method: "POST",
  });
  if (!response.ok) {
    const e = await parseError(response);
    throw new ApiError(e.message, response.status, e.code);
  }
  const d = await response.json();
  return {
    scheduled: d.scheduled ?? false,
    cancelsAt: d.cancels_at ?? "",
    message: d.message ?? "",
  };
}

export async function reactivateSubscription(): Promise<{ reactivated: boolean; message: string }> {
  const response = await apiFetch("/api/subscription/reactivate", {
    method: "POST",
  });
  if (!response.ok) {
    const e = await parseError(response);
    throw new ApiError(e.message, response.status, e.code);
  }
  const d = await response.json();
  return {
    reactivated: d.reactivated ?? false,
    message: d.message ?? "",
  };
}

// ---- AI Trial ----

export async function runAiTrial(imageBytes: Uint8Array): Promise<Uint8Array> {
  const response = await apiFetch("/api/features/ai-trial", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: new Blob([imageBytes as unknown as BlobPart]),
  });
  if (!response.ok) {
    const e = await parseError(response);
    if (e.code === "trial_already_used")
      throw new ApiError("You've already used your free AI trial.", response.status, e.code);
    throw new ApiError(e.message, response.status, e.code);
  }
  return new Uint8Array(await response.arrayBuffer());
}

// ---- Feedback ----

export async function submitFeedback(body: FeedbackPayload): Promise<void> {
  const response = await apiFetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const e = await parseError(response);
    throw new ApiError(e.message, response.status, e.code);
  }
}

export async function savePreferences(body: PreferencesPayload): Promise<void> {
  const response = await apiFetch("/api/feedback/preferences", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const e = await parseError(response);
    throw new ApiError(e.message, response.status, e.code);
  }
}

