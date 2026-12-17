import { useState } from "react";
import { Zap, Clock, User, Lock, Snowflake, X } from "lucide-react";
import logoIcon from "../../../assets/icon-small-transparent.png";
import type { PlanStatus, TopUpPackItem } from "../../../shared/types/api";
import { TOPUP_PACKS } from "../../../shared/types/featureData";
import "../../../shared/styles/v2/exit-whatnext.css";

interface Props {
  creditsRemaining: number;
  status?: PlanStatus | null;
  onHistoryClick?: () => void;
  onProfileClick?: () => void;
  onCreditsClick?: () => void;
  onUpgradeClick?: () => void;
  onFrozenClick?: () => void;
  onPlaygroundClick?: () => void;
  onCloseClick?: () => void;
}

function fmtShortDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function summarizePacks(packs: TopUpPackItem[]): string {
  if (!packs || packs.length === 0) return "—";
  const counts: Record<string, number> = {};
  for (const p of packs) {
    const label = p.packId === "medium" ? "Medium" : "Small";
    counts[label] = (counts[label] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([k, v]) => `${k} × ${v}`)
    .join(", ");
}

export function HomeHeader({
  creditsRemaining,
  status,
  onHistoryClick,
  onProfileClick,
  onCreditsClick,
  onUpgradeClick,
  onFrozenClick,
  onCloseClick,
}: Props) {
  const [hoveredSide, setHoveredSide] = useState<"left" | "right" | null>(null);

  const plan = status?.plan ?? "free";
  const isStarter = plan === "starter";
  const monthlyCredits = status?.credits ?? creditsRemaining;
  const topupCredits = status?.topupCreditsStarter ?? 0;
  const isFrozen = !isStarter && (status?.topupFrozen || topupCredits > 0);
  const packs = status?.topupPacks ?? [];
  const soonestPack = packs[0];

  const handleMonthlyClick = () => {
    setHoveredSide(null);
    if (isStarter) {
      onCreditsClick?.();
    } else {
      onUpgradeClick?.();
    }
  };

  const handleRightClick = () => {
    setHoveredSide(null);
    if (isStarter) {
      onCreditsClick?.();
    } else if (isFrozen) {
      onFrozenClick?.();
    } else {
      onUpgradeClick?.();
    }
  };

  const handleTopupClick = () => {
    setHoveredSide(null);
    onCreditsClick?.();
  };

  const handleUpgradeClick = () => {
    setHoveredSide(null);
    onUpgradeClick?.();
  };

  return (
    <header className="home-v2-header">
      {/* Brand Logo */}
      <div className="home-v2-brand">
        <img src={logoIcon} alt="RemoveBG" className="home-v2-brand-icon" />
        <span className="home-v2-brand-name">RemoveBG</span>
      </div>

      {/* Right controls */}
      <div className="home-v2-header-actions">
        {/* Dual Credits Pill */}
        <div
          className="home-v2-dual-pill-wrap"
          data-tour="home-credits"
          onMouseLeave={() => setHoveredSide(null)}
        >
          <div className="home-v2-dual-pill">
            {/* Left segment: Monthly credits */}
            <button
              type="button"
              className={`home-v2-pill-seg home-v2-pill-left ${hoveredSide === "left" ? "active" : ""}`}
              onMouseEnter={() => setHoveredSide("left")}
              onClick={handleMonthlyClick}
            >
              <Zap size={12.5} className="home-v2-credits-icon" strokeWidth={2.4} fill="currentColor" />
              <span>{monthlyCredits}</span>
            </button>

            {/* Right segment: Top-up / Frozen / Locked */}
            <button
              type="button"
              className={`home-v2-pill-seg home-v2-pill-right ${isStarter ? (topupCredits > 0 ? "topup" : "no-topups") : isFrozen ? "frozen" : "no-topups"} ${hoveredSide === "right" ? "active" : ""}`}
              onMouseEnter={() => setHoveredSide("right")}
              onClick={handleRightClick}
            >
              {isStarter ? (
                <span>+ {topupCredits}</span>
              ) : isFrozen ? (
                <>
                  <Snowflake size={12} strokeWidth={2.3} />
                  <span>{topupCredits}</span>
                </>
              ) : (
                <Lock size={12} strokeWidth={2.3} />
              )}
            </button>
          </div>

          {/* Hover Popover */}
          {hoveredSide === "left" && (
            <div className="home-v2-popover">
              {isStarter ? (
                <>
                  <span className="home-v2-pop-badge starter">STARTER</span>
                  <div className="home-v2-pop-rows">
                    <div className="home-v2-pop-row">
                      <span>Credits left</span>
                      <strong>{monthlyCredits} of 50</strong>
                    </div>
                    <div className="home-v2-pop-row">
                      <span>Plan</span>
                      <strong>$5 / month</strong>
                    </div>
                    <div className="home-v2-pop-row">
                      <span>{status?.scheduledCancelAt ? "Ends on" : "Renews on"}</span>
                      <strong>{fmtShortDate(status?.scheduledCancelAt || status?.subscriptionEndsAt)}</strong>
                    </div>
                  </div>
                  <p className="home-v2-pop-note">50 new credits on every renewal.</p>
                </>
              ) : (
                <>
                  <span className="home-v2-pop-badge free">FREE</span>
                  <div className="home-v2-pop-rows">
                    <div className="home-v2-pop-row">
                      <span>Credits left</span>
                      <strong>{monthlyCredits} of 3</strong>
                    </div>
                    {status?.starterEndedAt ? (
                      <div className="home-v2-pop-row">
                        <span>Starter ended on</span>
                        <strong>{fmtShortDate(status.starterEndedAt)}</strong>
                      </div>
                    ) : (
                      <div className="home-v2-pop-row">
                        <span>Plan</span>
                        <strong>Free</strong>
                      </div>
                    )}
                  </div>
                  <p className="home-v2-pop-note">
                    {status?.starterEndedAt
                      ? "Upgrade to Starter for 50 credits every month."
                      : "Want more? Starter gives you 50 credits every month."}
                  </p>
                  {!status?.starterEndedAt && (
                    <button
                      type="button"
                      className="home-v2-pop-cta"
                      onClick={handleUpgradeClick}
                    >
                      Try Starter · $5/month
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {hoveredSide === "right" && (
            <div className="home-v2-popover">
              {isStarter && topupCredits > 0 ? (
                <>
                  <span className="home-v2-pop-badge topup">TOP-UP</span>
                  <div className="home-v2-pop-rows">
                    <div className="home-v2-pop-row">
                      <span>Credits left</span>
                      <strong>{topupCredits}</strong>
                    </div>
                    {packs.length > 0 && (
                      <div className="home-v2-pop-row">
                        <span>Packs</span>
                        <strong>{summarizePacks(packs)}</strong>
                      </div>
                    )}
                    {soonestPack?.purchasedAt && (
                      <div className="home-v2-pop-row">
                        <span>Purchased on</span>
                        <strong>{fmtShortDate(soonestPack.purchasedAt)}</strong>
                      </div>
                    )}
                    <div className="home-v2-pop-row">
                      <span>Valid till</span>
                      <strong>{fmtShortDate(soonestPack?.expiresAt || status?.topupExpiresAt)}</strong>
                    </div>
                  </div>
                  <p className="home-v2-pop-note">Valid for 60 days from purchase.</p>
                </>
              ) : isStarter ? (
                <>
                  <span className="home-v2-pop-badge free">NO TOP-UPS</span>
                  <div className="home-v2-pop-section-label">AVAILABLE PACKS</div>
                  <div className="home-v2-pop-rows">
                    {TOPUP_PACKS.map((tp) => (
                      <div className="home-v2-pop-row" key={tp.id}>
                        <span>
                          {tp.label} <em className="home-v2-pop-extra">{tp.badge.replace(" extra", "")}</em>
                        </span>
                        <strong>{tp.starterCredits} credits · {tp.starterPrice}</strong>
                      </div>
                    ))}
                  </div>
                  <p className="home-v2-pop-note">Extra credits on top of Starter, valid for 60 days.</p>
                  <button
                    type="button"
                    className="home-v2-pop-cta"
                    onClick={handleTopupClick}
                  >
                    Get a top-up
                  </button>
                </>
              ) : isFrozen ? (
                <>
                  <span className="home-v2-pop-badge frozen">FROZEN</span>
                  <div className="home-v2-pop-rows">
                    <div className="home-v2-pop-row">
                      <span>Credits frozen</span>
                      <strong>{topupCredits}</strong>
                    </div>
                    {packs.length > 0 && (
                      <div className="home-v2-pop-row">
                        <span>Packs</span>
                        <strong>{summarizePacks(packs)}</strong>
                      </div>
                    )}
                    {status?.starterEndedAt && (
                      <div className="home-v2-pop-row">
                        <span>Frozen since</span>
                        <strong>{fmtShortDate(status.starterEndedAt)}</strong>
                      </div>
                    )}
                  </div>
                  <p className="home-v2-pop-note">
                    Paused while you're on Free. Subscribe to Starter to unlock them.
                  </p>
                </>
              ) : (
                <>
                  <span className="home-v2-pop-badge free">TOP-UPS LOCKED</span>
                  <div className="home-v2-pop-section-label">AVAILABLE PACKS</div>
                  <div className="home-v2-pop-rows">
                    {TOPUP_PACKS.map((tp) => (
                      <div className="home-v2-pop-row" key={tp.id}>
                        <span>
                          {tp.label} <em className="home-v2-pop-extra">{tp.badge.replace(" extra", "")}</em>
                        </span>
                        <strong>{tp.starterCredits} credits · {tp.starterPrice}</strong>
                      </div>
                    ))}
                  </div>
                  <p className="home-v2-pop-note">
                    Top-ups work with a Starter plan. Get Starter first, then add extra credits anytime.
                  </p>
                  <button
                    type="button"
                    className="home-v2-pop-cta"
                    onClick={handleUpgradeClick}
                  >
                    Get Starter · $5/month
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* History Icon Button */}
        <button
          type="button"
          className="home-v2-icon-btn"
          data-tour="home-history"
          title="History"
          onClick={onHistoryClick}
        >
          <Clock size={16} />
        </button>

        {/* Account / Profile Icon Button */}
        <button
          type="button"
          className="home-v2-icon-btn"
          data-tour="home-account"
          title="Account & Settings"
          onClick={onProfileClick}
        >
          <User size={16} />
        </button>

        {/* Close Plugin Button */}
        {onCloseClick && (
          <button
            type="button"
            className="v2-header-close-btn"
            title="Close plugin"
            aria-label="Close plugin"
            onClick={onCloseClick}
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>
    </header>
  );
}
