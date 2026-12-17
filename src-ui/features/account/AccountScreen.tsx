import { useState } from "react";
import { RefreshCw, Check, ChevronRight, ChevronLeft, ChevronDown, ChevronUp, HelpCircle, FileText, Snowflake, Lock, Compass, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { loadPlanStatus } from "../../app/slices/statusSlice";
import { openExitFeedback } from "../../app/slices/uiSlice";
import { PLAN_LIMITS } from "../../shared/types/featureData";
import "../../shared/styles/v2/exit-whatnext.css";

interface Props {
  onManagePlan: () => void;
  onTopUp: () => void;
  openExternal: (url: string) => void;
  watching: boolean;
  onStopWatching: () => void;
  onNavigateTab?: (tab: "help" | "legal" | "feedback") => void;
  onBackToHome?: () => void;
  onReplayWalkthrough?: () => void;
}

function fmtDate(v: string | null | undefined) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function SubRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="v2-sub-row">
      <span className="v2-sub-key">{label}</span>
      <span className="v2-sub-val">{value}</span>
    </div>
  );
}

export function AccountScreen({
  onManagePlan,
  onTopUp,
  openExternal: _openExternal,
  onNavigateTab,
  onBackToHome,
  onReplayWalkthrough,
}: Props) {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.status.data);
  const statusLoading = useAppSelector((s) => s.status.loading);
  const refetch = () => dispatch(loadPlanStatus());
  const displayName = useAppSelector((s) => s.figma.displayName);
  const userId = useAppSelector((s) => s.figma.userId);
  const [packsExpanded, setPacksExpanded] = useState(false);
  const [frozenExpanded, setFrozenExpanded] = useState(true);

  function handleManageBilling() {
    onManagePlan();
  }

  const plan = status?.plan ?? "free";
  const isFree = plan === "free";
  const monthlyCredits = status?.credits ?? 0;
  const limit = PLAN_LIMITS[plan] ?? 3;
  const spendableTopup = status?.topupCreditsStarter ?? 0;
  const remainingPct =
    limit > 0 ? Math.min(100, Math.max(0, Math.round((monthlyCredits / limit) * 100))) : 0;

  const isCancelling = !!status?.scheduledCancelAt;
  const isDowngradeScheduled = status?.scheduledPlanChange === "starter";
  const allPacks = status?.topupPacks ?? [];
  const activePacks = allPacks.filter((p) => !p.frozen);
  const frozenPacks = allPacks.filter((p) => p.frozen || isFree);
  const hasFrozen = isFree && (status?.topupFrozen || spendableTopup > 0);
  const cancelLabel = fmtDate(status?.scheduledCancelAt);
  const renewLabel = fmtDate(status?.subscriptionEndsAt);
  const initials = displayName
    ? displayName
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : userId?.slice(0, 2).toUpperCase() ?? "U";

  const dateRowLabel = isCancelling
    ? "Access until"
    : isDowngradeScheduled || !status?.isActive
    ? "Plan ends"
    : "Next Renewal";
  const dateRowValue = isCancelling ? cancelLabel : renewLabel;

  return (
    <div className="v2-settings-screen">
      {/* Top Header */}
      <header className="v2-settings-header">
        <div className="v2-settings-header-left">
          {onBackToHome && (
            <button
              type="button"
              className="v2-back-icon-btn"
              onClick={onBackToHome}
              title="Back to home"
            >
              <ChevronLeft size={16} strokeWidth={2.4} />
            </button>
          )}
          <h1 className="v2-settings-title">Account</h1>
        </div>
        <div className="v2-header-actions-group">
          <button
            type="button"
            className="v2-header-action-btn"
            onClick={() => refetch()}
            title="Refresh account status"
          >
            <RefreshCw size={14} strokeWidth={2} className={statusLoading ? "spin" : ""} />
          </button>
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

      {/* Main Body */}
      <div className="v2-settings-body">
        {/* Card 1: Combined Dark Navy Hero Card (#0f172a) */}
        <div className="v2-account-hero-card">
          <div className="v2-hero-identity-row">
            <div className="v2-hero-user-group">
              <div className="v2-hero-avatar">{initials}</div>
              <div className="v2-hero-user-info">
                <span className="v2-hero-user-name" title={displayName ?? "Explified"}>
                  {displayName ?? "Explified"}
                </span>
                <span className="v2-hero-user-id" title={userId ?? "Auto-Linked Figma"}>
                  {userId ?? "Auto-Linked Figma"}
                </span>
              </div>
            </div>
            <span className="v2-hero-auto-badge">AUTO-LINKED FIGMA</span>
          </div>

          <div className="v2-hero-divider" />

          <div className="v2-hero-plan-section">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <span className="v2-hero-plan-label">YOUR PLAN</span>
              {status?.lowBalance && !isFree && (
                <span className="v2-low-balance-chip">Low credits</span>
              )}
            </div>
            <div className="v2-hero-credits-title">
              {monthlyCredits} {monthlyCredits === 1 ? "credit" : "credits"} left
            </div>
            <div className="v2-hero-progress-track">
              <div
                className="v2-hero-progress-fill"
                style={{ width: `${remainingPct}%` }}
              />
            </div>
            <span className="v2-hero-plan-copy">
              {monthlyCredits} of {limit} images left. A credit is used only when you apply.
              {spendableTopup > 0 && ` (+${spendableTopup} top-up)`}
            </span>
          </div>
        </div>

        {/* Card 2: Conditional by Plan */}
        {isFree ? (
          <>
            {hasFrozen && (
              <div className="v2-frozen-card">
                <button
                  type="button"
                  className="v2-frozen-header"
                  onClick={() => setFrozenExpanded((v) => !v)}
                >
                  <div className="v2-frozen-header-left">
                    <div className="v2-frozen-icon-box">
                      <Snowflake size={16} />
                    </div>
                    <div className="v2-frozen-title-wrap">
                      <span className="v2-frozen-title">{spendableTopup} top-up credits frozen</span>
                      <span className="v2-frozen-sub">
                        {frozenPacks.length > 0
                          ? `${frozenPacks.length} ${frozenPacks.length === 1 ? "pack" : "packs"} · `
                          : ""}
                        paused until you subscribe
                      </span>
                    </div>
                  </div>
                  {frozenExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>

                {frozenExpanded && (
                  <div className="v2-frozen-body">
                    <p className="v2-frozen-desc">
                      {status?.starterEndedAt
                        ? `Your Starter plan ended on ${fmtDate(status.starterEndedAt)}. `
                        : ""}
                      Your top-up credits are kept safe and their days stop counting. Subscribe to
                      Starter to unlock them.
                    </p>
                    {frozenPacks.length > 0 && (
                      <div className="v2-frozen-pack-list">
                        {frozenPacks.map((pack) => (
                          <div className="v2-frozen-pack-row" key={pack.id}>
                            <div className="v2-frozen-pack-left">
                              <strong>
                                {pack.packId === "medium" ? "Medium" : "Small"} pack ·{" "}
                                {pack.totalCredits} credits
                              </strong>
                              <span>Purchased on {fmtDate(pack.purchasedAt)}</span>
                            </div>
                            <div className="v2-frozen-pack-right">
                              <strong>
                                <Lock size={11} /> {pack.remainingCredits} frozen
                              </strong>
                              <span>
                                {pack.daysKept != null ? `${pack.daysKept} days kept` : "Paused"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Free Plan: Wireframe Starter Pitch Card */}
            <div className="v2-starter-pitch-card">
              <div className="v2-starter-pitch-header">
                <span className="v2-starter-pitch-name">Starter</span>
                <div className="v2-starter-pitch-price">
                  $5 <span className="v2-starter-pitch-period">/ month</span>
                </div>
              </div>
              <div className="v2-starter-pitch-features">
                <div className="v2-starter-feature-item">
                  <Check size={14} strokeWidth={2.5} className="v2-starter-check-icon" />
                  <span>50 images every month</span>
                </div>
                <div className="v2-starter-feature-item">
                  <Check size={14} strokeWidth={2.5} className="v2-starter-check-icon" />
                  <span>Unlocks Background and Resize</span>
                </div>
                {hasFrozen && (
                  <div className="v2-starter-feature-item" style={{ color: "#1d4ed8", fontWeight: 600 }}>
                    <Lock size={13} strokeWidth={2.3} />
                    <span>Also unlocks your {spendableTopup} frozen top-up credits</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                className="v2-starter-upgrade-btn"
                onClick={onManagePlan}
              >
                Upgrade to Starter
              </button>
            </div>
          </>
        ) : (
          /* Starter Plan: Subscription Details Card (no pitch card to prevent scrolling) */
          <div className="v2-sub-details-card">
            <div className="v2-sub-details-header">Subscription Details</div>
            <SubRow
              label="Plan Type"
              value={<span className="v2-plan-tag-starter">STARTER</span>}
            />
            <SubRow
              label="Account Status"
              value={
                isCancelling ? (
                  <span className="v2-status-dot-cancelling">Cancelling</span>
                ) : status?.isActive ? (
                  <span className="v2-status-dot-active">Active</span>
                ) : (
                  <span style={{ color: "#ef4444", fontWeight: 600 }}>Inactive</span>
                )
              }
            />
            <SubRow label="Billing Cycle" value="Monthly" />
            <SubRow label={dateRowLabel} value={dateRowValue || "—"} />
            <SubRow
              label="Days Remaining"
              value={
                <span style={{ color: "#0f172a", fontWeight: 700 }}>
                  {status?.daysLeft != null
                    ? `${status.daysLeft} ${status.daysLeft === 1 ? "Day" : "Days"}`
                    : "—"}
                </span>
              }
            />
            <SubRow
              label="Top-Up Credits"
              value={
                <button
                  type="button"
                  className="v2-topup-expand-trigger"
                  onClick={() => activePacks.length > 0 && setPacksExpanded((v) => !v)}
                  style={{ cursor: activePacks.length > 0 ? "pointer" : "default" }}
                >
                  <span>
                    {spendableTopup} {spendableTopup === 1 ? "credit" : "credits"}
                  </span>
                  {activePacks.length > 0 &&
                    (packsExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                </button>
              }
            />

            {activePacks.length > 0 && packsExpanded && (
              <div className="v2-packs-box">
                <div className="v2-packs-box-head">
                  <span>
                    <strong>{activePacks.length}</strong>{" "}
                    {activePacks.length === 1 ? "pack" : "packs"} ·{" "}
                    <strong>{spendableTopup}</strong> credits left
                  </span>
                  <span className="v2-packs-sort-label">Soonest expiry first</span>
                </div>

                <div className="v2-packs-list">
                  {activePacks.map((pack) => {
                    const used = Math.max(0, pack.totalCredits - pack.remainingCredits);
                    const pct =
                      pack.totalCredits > 0
                        ? Math.min(100, Math.round((pack.remainingCredits / pack.totalCredits) * 100))
                        : 0;
                    const isSoon = pack.daysLeft != null && pack.daysLeft <= 7;
                    return (
                      <div
                        className={`v2-pack-card ${isSoon ? "expiring-soon" : ""}`}
                        key={pack.id}
                      >
                        <div className="v2-pack-card-top">
                          <span className="v2-pack-card-title">
                            {pack.packId === "medium" ? "Medium" : "Small"} pack ·{" "}
                            <span className="v2-pack-card-total">{pack.totalCredits} credits</span>
                          </span>
                          {pack.daysLeft != null && (
                            <span className={`v2-pack-days-pill ${isSoon ? "soon" : ""}`}>
                              {isSoon
                                ? `Expires in ${pack.daysLeft} ${pack.daysLeft === 1 ? "day" : "days"}`
                                : `${pack.daysLeft} days left`}
                            </span>
                          )}
                        </div>

                        <div className="v2-pack-progress-track">
                          <div className="v2-pack-progress-fill" style={{ width: `${pct}%` }} />
                        </div>

                        <div className="v2-pack-card-meta">
                          <span>
                            <strong>{pack.remainingCredits} left</strong> · {used} used
                          </span>
                          <span>
                            Valid till <strong>{fmtDate(pack.expiresAt)}</strong>
                          </span>
                        </div>
                        <div className="v2-pack-card-purchased">
                          Purchased on {fmtDate(pack.purchasedAt)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="v2-packs-footer-note">
                  Top-up credits last 60 days from purchase and work only while your Starter plan is
                  active.
                </div>
              </div>
            )}

            <div className="v2-sub-actions-row">
              <button
                type="button"
                className="v2-topup-btn"
                onClick={onTopUp}
                disabled={!status?.canBuyTopup || isCancelling}
                style={!status?.canBuyTopup || isCancelling ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
              >
                Top Up
              </button>
              <button
                type="button"
                className="v2-manage-billing-btn"
                onClick={handleManageBilling}
              >
                Manage Billing & Invoice
              </button>
            </div>
          </div>
        )}

        {/* Card 3: Grouped Menu Rows */}
        <div className="v2-menu-group-card">
          {onReplayWalkthrough && (
            <button
              type="button"
              className="v2-menu-row"
              onClick={onReplayWalkthrough}
            >
              <div className="v2-menu-row-left">
                <div className="v2-menu-row-icon">
                  <Compass size={16} strokeWidth={2} />
                </div>
                <span className="v2-menu-row-label">Replay walkthrough</span>
              </div>
              <ChevronRight size={15} strokeWidth={2.2} className="v2-menu-row-chevron" />
            </button>
          )}

          <button
            type="button"
            className="v2-menu-row"
            onClick={() => onNavigateTab?.("help")}
          >
            <div className="v2-menu-row-left">
              <div className="v2-menu-row-icon">
                <HelpCircle size={16} strokeWidth={2} />
              </div>
              <span className="v2-menu-row-label">Help & FAQ</span>
            </div>
            <ChevronRight size={15} strokeWidth={2.2} className="v2-menu-row-chevron" />
          </button>

          {/* <button
            type="button"
            className="v2-menu-row"
            onClick={() => onNavigateTab?.("feedback")}
          >
            <div className="v2-menu-row-left">
              <div className="v2-menu-row-icon">
                <Star size={16} strokeWidth={2} />
              </div>
              <span className="v2-menu-row-label">Feedback & Preferences</span>
            </div>
            <ChevronRight size={15} strokeWidth={2.2} className="v2-menu-row-chevron" />
          </button> */}

          <button
            type="button"
            className="v2-menu-row"
            onClick={() => onNavigateTab?.("legal")}
          >
            <div className="v2-menu-row-left">
              <div className="v2-menu-row-icon">
                <FileText size={16} strokeWidth={2} />
              </div>
              <span className="v2-menu-row-label">Legal & privacy</span>
            </div>
            <ChevronRight size={15} strokeWidth={2.2} className="v2-menu-row-chevron" />
          </button>
        </div>

        {/* Footer */}
        <div className="v2-trust-footer">
          Payments are handled by Dodo Payments.
        </div>
      </div>
    </div>
  );
}
