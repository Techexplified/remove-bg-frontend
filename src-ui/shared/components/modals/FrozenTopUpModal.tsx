import { X, Snowflake } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { closeModal, openModal } from "../../../app/slices/uiSlice";

export function FrozenTopUpModal() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.status.data);

  const frozenCredits = status?.topupCreditsStarter ?? 0;
  const frozenPacks = (status?.topupPacks ?? []).filter((p) => p.frozen);
  const packCount = frozenPacks.length;

  return (
    <AnimatePresence>
      <motion.div
        className="topup-v2-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => dispatch(closeModal())}
      >
        <motion.div
          className="topup-v2-card"
          initial={{ scale: 0.94, y: 8, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.94, y: 8, opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="topup-v2-close"
            onClick={() => dispatch(closeModal())}
            aria-label="Close"
          >
            <X size={15} />
          </button>

          <div
            className="topup-v2-icon-circle"
            style={{ background: "#eff6ff", color: "#2563eb" }}
          >
            <Snowflake size={20} />
          </div>

          <h2 className="topup-v2-title">Your top-up credits are frozen</h2>
          <p className="topup-v2-subtitle">
            Your Starter plan has ended, so your top-up credits are paused. Subscribe to
            Starter to unlock them and keep removing backgrounds.
          </p>

          <div
            className="topup-v2-summary-row"
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: "2px",
            }}
          >
            <span style={{ color: "#1d4ed8", fontWeight: 700, fontSize: "13px" }}>
              {frozenCredits} credits frozen
            </span>
            <span style={{ color: "#64748b", fontSize: "11px", fontWeight: 500 }}>
              {packCount > 0 ? `${packCount} top-up ${packCount === 1 ? "pack" : "packs"} · ` : ""}
              days paused, not lost
            </span>
          </div>

          <button
            type="button"
            className="topup-v2-primary-btn"
            onClick={() => dispatch(openModal({ kind: "plan_picker", context: "upgrade" }))}
          >
            Subscribe to Starter · $5/month
          </button>

          <p className="topup-v2-helper-note">
            Get 50 credits every month + your {frozenCredits} top-up credits back
          </p>

          <button
            type="button"
            className="topup-v2-text-btn"
            onClick={() => dispatch(closeModal())}
          >
            Not now
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
