import { useState } from "react";
import { X, Zap, ChevronDown, ChevronUp, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { closeModal, setTopupCheckout } from "../../../app/slices/uiSlice";
import type { TopUpFailureStatus } from "../../../app/slices/uiSlice";
import { initTopUp } from "../../../app/slices/statusSlice";
import { TOPUP_PACKS } from "../../types/featureData";
import type { PackId } from "../../types/api";

interface Props {
  onCheckoutOpen: (url: string, type: "topup", sessionId?: string | null) => void;
  onReopenCheckout: (url: string) => void;
  onCancelWatch: () => void;
}

export function TopUpModal({ onCheckoutOpen, onReopenCheckout, onCancelWatch }: Props) {
  const dispatch = useAppDispatch();
  const planStatus = useAppSelector((s) => s.status.data);
  const modalContext = useAppSelector((s) => s.ui.modal.context);
  const topupCheckout = useAppSelector((s) => s.ui.topupCheckout);

  const [isLoading, setIsLoading] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const plan = planStatus?.plan ?? "free";
  const spendable =
    (planStatus?.credits ?? 0) +
    (plan === "pro" ? (planStatus?.topupCreditsPro ?? 0) : (planStatus?.topupCreditsStarter ?? 0));

  // Top-Up modals are strictly for Starter plan users
  if (plan !== "starter") {
    return null;
  }

  const isOutOfCredits = modalContext === "out_of_credits";
  const stage = topupCheckout.stage;

  const packs = TOPUP_PACKS.map((tp) => ({
    id: tp.id as PackId,
    label: tp.label,
    credits: tp.starterCredits,
    price: tp.starterPrice,
    badge: tp.badge,
  }));

  const selectedPack = packs.find((p) => p.id === topupCheckout.packId) || packs[0];
  const failureStatus = topupCheckout.failureStatus;

  const failureTitle: Record<TopUpFailureStatus, string> = {
    failed: "Payment didn't go through",
    cancelled: "Checkout canceled",
    expired: "Checkout expired",
    start_failed: "Couldn't start checkout",
    timeout: "Payment status not confirmed",
  };
  const failureDescription: Record<TopUpFailureStatus, string> = {
    failed: "The payment wasn't completed, so no credits were added. You can try again.",
    cancelled: "The checkout was canceled. No credits were added.",
    expired: "The checkout expired before payment was completed. No credits were added.",
    start_failed: "We couldn't start checkout right now. Please try again.",
    timeout: "We couldn't confirm your payment yet. Check your account before trying again.",
  };

  async function handleBuy(packId: PackId) {
    const pack = packs.find((p) => p.id === packId) || packs[0];
    setIsLoading(true);
    setIsDropdownOpen(false);
    dispatch(setTopupCheckout({
      packId,
      addedCredits: pack.credits,
      errorMessage: null,
      failureStatus: null,
      failureCode: null,
    }));

    try {
      const r = await dispatch(initTopUp(packId)).unwrap();
      dispatch(setTopupCheckout({
        stage: "waiting",
        checkoutUrl: r.checkoutUrl,
        errorMessage: null,
        failureStatus: null,
        failureCode: null,
      }));
      onCheckoutOpen(r.checkoutUrl, "topup", r.sessionId);
    } catch (err) {
      dispatch(
        setTopupCheckout({
          stage: "failed",
          errorMessage: typeof err === "string" ? err : "Could not start top-up checkout.",
          failureStatus: "start_failed",
          failureCode: null,
        })
      );
    } finally {
      setIsLoading(false);
    }
  }

  const handleClose = () => {
    if (stage === "waiting") {
      onCancelWatch();
    } else {
      dispatch(closeModal());
    }
  };

  const renderPackSelector = () => (
    <div className="topup-v2-pack-wrap">
      <button
        type="button"
        className={`topup-v2-pack-trigger ${isDropdownOpen ? "open" : ""}`}
        onClick={() => setIsDropdownOpen((v) => !v)}
        aria-expanded={isDropdownOpen}
      >
        <div className="topup-v2-pack-left">
          <Zap size={14} className="topup-v2-pack-bolt" fill="currentColor" />
          <div className="topup-v2-pack-info">
            <div className="topup-v2-pack-top">
              <span className="topup-v2-pack-credits">{selectedPack.credits} credits</span>
              {selectedPack.badge && (
                <span className="topup-v2-pack-badge">{selectedPack.badge}</span>
              )}
            </div>
            <span className="topup-v2-pack-name">{selectedPack.label}</span>
          </div>
        </div>
        <div className="topup-v2-pack-right">
          <span className="topup-v2-pack-price">{selectedPack.price}</span>
          {isDropdownOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </div>
      </button>

      {isDropdownOpen && (
        <div className="topup-v2-pack-list">
          {packs.map((p) => {
            const isSelected = p.id === selectedPack.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`topup-v2-pack-option ${isSelected ? "selected" : ""}`}
                onClick={() => {
                  dispatch(setTopupCheckout({ packId: p.id, addedCredits: p.credits }));
                  setIsDropdownOpen(false);
                }}
              >
                <div className="topup-v2-pack-left">
                  <Zap size={13} className="topup-v2-pack-bolt" fill="currentColor" />
                  <div className="topup-v2-pack-info">
                    <div className="topup-v2-pack-top">
                      <span className="topup-v2-pack-credits">{p.credits} credits</span>
                      {p.badge && <span className="topup-v2-pack-badge">{p.badge}</span>}
                    </div>
                    <span className="topup-v2-pack-name">{p.label}</span>
                  </div>
                </div>
                <div className="topup-v2-pack-right">
                  <span className="topup-v2-pack-price">{p.price}</span>
                  {isSelected && <Check size={14} className="topup-v2-pack-check" strokeWidth={2.5} />}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <AnimatePresence>
      <motion.div
        className="topup-v2-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
      >
        <motion.div
          className="topup-v2-card"
          initial={{ scale: 0.94, y: 8, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.94, y: 8, opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* ── 1. Pack Picker ── */}
          {stage === "pick" && (
            <>
              <button
                type="button"
                className="topup-v2-close"
                onClick={handleClose}
                aria-label="Close"
              >
                <X size={15} />
              </button>

              <div className="topup-v2-icon-circle topup-v2-icon-bolt">
                <Zap size={18} fill="currentColor" />
              </div>

              <h2 className="topup-v2-title">
                {isOutOfCredits ? "You're out of credits" : "Top up credits"}
              </h2>
              <p className="topup-v2-subtitle">
                {isOutOfCredits
                  ? "Pick a top-up pack to keep removing backgrounds. Your edits stay as they are."
                  : "Pick a top-up pack to add extra credits to your Starter plan."}
              </p>

              {renderPackSelector()}

              <p className="topup-v2-helper-note">
                Valid for 60 days from purchase · Used automatically after monthly credits.
              </p>

              <button
                type="button"
                className="topup-v2-primary-btn"
                disabled={isLoading}
                onClick={() => handleBuy(selectedPack.id)}
              >
                {isLoading
                  ? "Starting checkout..."
                  : `Buy ${selectedPack.credits} credits · ${selectedPack.price}`}
              </button>

              <button type="button" className="topup-v2-text-btn" onClick={handleClose}>
                Not now
              </button>
            </>
          )}

          {/* ── 2. Waiting for payment ── */}
          {stage === "waiting" && (
            <>
              <div className="topup-v2-spinner" />

              <h2 className="topup-v2-title">Waiting for payment</h2>
              <p className="topup-v2-subtitle">
                Finish checkout in the browser tab that just opened. This updates by itself.
              </p>

              <div className="topup-v2-summary-row">
                <span>
                  {selectedPack.label} · {selectedPack.credits} credits
                </span>
                <span>{selectedPack.price}</span>
              </div>

              <button
                type="button"
                className="topup-v2-outline-btn"
                disabled={!topupCheckout.checkoutUrl}
                onClick={() => {
                  if (topupCheckout.checkoutUrl) {
                    onReopenCheckout(topupCheckout.checkoutUrl);
                  }
                }}
              >
                Reopen checkout
              </button>

              <button type="button" className="topup-v2-text-btn" onClick={onCancelWatch}>
                Cancel
              </button>
            </>
          )}

          {/* ── 3. Success ── */}
          {stage === "success" && (
            <>
              <div className="topup-v2-icon-circle topup-v2-icon-success">
                <Check size={20} strokeWidth={2.5} />
              </div>

              <h2 className="topup-v2-title">
                {topupCheckout.addedCredits || selectedPack.credits} credits added
              </h2>
              <p className="topup-v2-subtitle">
                You now have {spendable} credits. Pick up where you left off.
              </p>

              <button
                type="button"
                className="topup-v2-primary-btn"
                onClick={() => dispatch(closeModal())}
              >
                <span>Close</span>
              </button>
            </>
          )}

          {/* ── 4. Failure ── */}
          {stage === "failed" && (
            <>
              <button
                type="button"
                className="topup-v2-close"
                onClick={handleClose}
                aria-label="Close"
              >
                <X size={15} />
              </button>

              <div className="topup-v2-icon-circle topup-v2-icon-failed">
                <X size={18} strokeWidth={2.4} />
              </div>

              <h2 className="topup-v2-title">
                {failureStatus ? failureTitle[failureStatus] : "Payment status not confirmed"}
              </h2>
              <p className="topup-v2-subtitle">
                {topupCheckout.errorMessage ??
                  failureDescription[failureStatus ?? "timeout"]}
              </p>

              {renderPackSelector()}

              <button
                type="button"
                className="topup-v2-primary-btn"
                disabled={isLoading}
                onClick={() => handleBuy(selectedPack.id)}
              >
                {isLoading
                  ? "Starting checkout..."
                  : `Try again · ${selectedPack.price}`}
              </button>

              <button type="button" className="topup-v2-text-btn" onClick={handleClose}>
                Not now
              </button>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
