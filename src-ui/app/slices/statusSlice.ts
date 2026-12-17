import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  fetchPlanStatus,
  initCheckout as apiInitCheckout,
  initTopUp as apiInitTopUp,
  ApiError,
} from "../../shared/api/client";
import type { PlanStatus, CheckoutResponse, PackId } from "../../shared/types/api";
import { PLAN_LIMITS } from "../../shared/types/featureData";

// Plain thunks — NOT RTK Query. Each one just calls the module-level apiFetch
// client directly. No cache, no tags, no header-building middleware that can
// race with when window.__figmaUserId / window.__sessionToken get set.

export const loadPlanStatus = createAsyncThunk<PlanStatus, void, { rejectValue: string }>(
  "status/load",
  async (_void, { rejectWithValue }) => {
    try {
      return await fetchPlanStatus();
    } catch (err) {
      return rejectWithValue(err instanceof ApiError ? err.message : "network error");
    }
  }
);

export const initCheckout = createAsyncThunk<CheckoutResponse, "starter" | "pro", { rejectValue: string }>(
  "status/initCheckout",
  async (planId, { rejectWithValue }) => {
    try {
      return await apiInitCheckout(planId);
    } catch (err) {
      return rejectWithValue(err instanceof ApiError ? err.message : "Checkout failed.");
    }
  }
);

export const initTopUp = createAsyncThunk<{ checkoutUrl: string; sessionId: string | null }, PackId, { rejectValue: string }>(
  "status/initTopUp",
  async (packId, { rejectWithValue }) => {
    try {
      return await apiInitTopUp(packId);
    } catch (err) {
      return rejectWithValue(err instanceof ApiError ? err.message : "Top-up failed.");
    }
  }
);

const CACHE_KEY = "removebg_cached_status";

function loadCachedPlanStatus(): PlanStatus | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.credits === "number" && parsed.plan) {
      return parsed as PlanStatus;
    }
  } catch {
    // Ignore parse or storage errors
  }
  return null;
}

function saveCachedPlanStatus(status: PlanStatus | null) {
  try {
    if (status) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(status));
      if (typeof parent !== "undefined" && parent.postMessage) {
        parent.postMessage({ pluginMessage: { type: "update-cached-plan-status", payload: status } }, "*");
      }
    }
  } catch {
    // Ignore storage quota errors
  }
}

interface StatusState {
  data: PlanStatus | null;
  loading: boolean;
  error: string | null;
  hasSyncedWithServer: boolean;
  topupDeductedCount: number;
}

const initialState: StatusState = {
  data: loadCachedPlanStatus(),
  loading: false,
  error: null,
  hasSyncedWithServer: false,
  topupDeductedCount: 0,
};

function topupPoolKey(plan: string | undefined): "topupCreditsPro" | "topupCreditsStarter" {
  return plan === "pro" ? "topupCreditsPro" : "topupCreditsStarter";
}

const statusSlice = createSlice({
  name: "status",
  initialState,
  reducers: {
    setPlanStatus: (s, a: PayloadAction<PlanStatus>) => {
      s.data = a.payload;
      saveCachedPlanStatus(a.payload);
    },
    deductCredits: (s, a: PayloadAction<number>) => {
      if (s.data) {
        const amount = a.payload;
        const poolKey = topupPoolKey(s.data.plan);
        if (s.data.credits >= amount) {
          s.data.credits -= amount;
        } else {
          const remaining = amount - s.data.credits;
          s.data.credits = 0;
          s.data[poolKey] = Math.max(0, s.data[poolKey] - remaining);
          s.topupDeductedCount = (s.topupDeductedCount || 0) + remaining;
        }
        s.data.creditsUsedTotal = (s.data.creditsUsedTotal ?? 0) + amount;
        saveCachedPlanStatus(s.data);
      }
    },
    refundCredits: (s, a: PayloadAction<number | { amount: number; pool?: "topup" | "monthly" }>) => {
      if (s.data) {
        const amount = typeof a.payload === "number" ? a.payload : a.payload.amount;
        const preferredPool = typeof a.payload === "object" ? a.payload.pool : undefined;
        const plan = s.data.plan;
        const poolKey = topupPoolKey(plan);
        const planMax = PLAN_LIMITS[plan] ?? 50;

        if (preferredPool === "topup") {
          s.data[poolKey] += amount;
        } else if (preferredPool === "monthly") {
          s.data.credits += amount;
        } else {
          // Intelligent refund: if recent deductions came from topup, restore to topup first
          const topupToRestore = Math.min(amount, s.topupDeductedCount || 0);
          const monthlyToRestore = amount - topupToRestore;

          if (topupToRestore > 0) {
            s.data[poolKey] += topupToRestore;
            s.topupDeductedCount = Math.max(0, (s.topupDeductedCount || 0) - topupToRestore);
          }

          if (monthlyToRestore > 0) {
            // If monthly credits would exceed the plan cap, put the overflow into topup
            const availableMonthlySpace = Math.max(0, planMax - s.data.credits);
            const toMonthly = Math.min(monthlyToRestore, availableMonthlySpace);
            const toTopup = monthlyToRestore - toMonthly;

            s.data.credits += toMonthly;
            if (toTopup > 0) {
              s.data[poolKey] += toTopup;
            }
          }
        }
        s.data.creditsUsedTotal = Math.max(0, (s.data.creditsUsedTotal ?? 0) - amount);
        saveCachedPlanStatus(s.data);
      }
    },
    markExitFeedbackShown: (s) => {
      if (s.data) {
        s.data.exitFeedbackShown = true;
        saveCachedPlanStatus(s.data);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPlanStatus.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(loadPlanStatus.fulfilled, (s, a) => {
        s.loading = false;
        s.hasSyncedWithServer = true;
        s.data = a.payload;
        s.topupDeductedCount = 0;
        saveCachedPlanStatus(a.payload);
      })
      .addCase(loadPlanStatus.rejected, (s, a) => {
        s.loading = false;
        s.hasSyncedWithServer = true;
        // SWR: Keep cached data if available; do not wipe out UI during temporary network issues
        if (!s.data) {
          s.data = null;
        }
        s.error = a.payload ?? "network error";
      })
      .addCase(initCheckout.fulfilled, (_s, a) => {
        // Server is the source of truth for credits/plan — we don't
        // optimistically mutate here. Callers re-run loadPlanStatus.
        void a;
      });
  },
});

export const { setPlanStatus, deductCredits, refundCredits, markExitFeedbackShown } = statusSlice.actions;
export default statusSlice.reducer;
