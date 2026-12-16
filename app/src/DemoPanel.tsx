import { set, useAppState, PAN_NAME, type Fail, type State } from "./engine/store";
import { jumpToStep, resetPrototype } from "./engine/flow";
import { backend } from "./engine/api";

/** Test values for the form on screen, kept out of the applicant's view. Null when the screen has nothing to fill. */
function testFill(s: State): { label: string; patch: Partial<State> } | null {
  if (s.screen === "mobile" && s.mobStage === "enter") return { label: "mobile 9876543210", patch: { mobNum: "9876543210", mobErr: "" } };
  if (s.screen === "mobile" && (backend() === "local" || s.otpDemo)) { const c = s.otpDemo || "123456"; return { label: "OTP " + c, patch: { otp: c, otpErr: "" } }; }
  if (s.screen === "details") return { label: "email and PIN", patch: { dEmail: "arjun.patil@example.com", dPin: "400001", dErr: "" } };
  if (s.screen === "aadhaar" && s.aadStage === "enter") return { label: "Aadhaar 2345 6789 0124", patch: { aadNum: "234567890124", aadConsent: true, aadErr: "" } };
  if (s.screen === "aadhaar" && s.aadDemo) return { label: "Aadhaar OTP " + s.aadDemo, patch: { aadOtp: s.aadDemo, aadErr: "" } };
  return null;
}

// Left-hand prototype controls. Not part of the customer app.

export function DemoPanel() {
  const s = useAppState();
  const full = !s.mvp;
  const fill = testFill(s);
  return (
    <div className="demo">
      <div className="demo-eyebrow">PROTOTYPE · PRD v2</div>
      <div className="demo-title">Onboarding assistant<span className="tag">{s.mvp ? "MVP" : "FULL"}</span></div>
      <button className="ctl" onClick={() => set({ mvp: !s.mvp, ...(!s.mvp && ["otp", "video", "security"].includes(s.fail) ? { fail: "none" as Fail } : {}) })} aria-pressed={s.mvp}>
        Scope: <b>{s.mvp ? "MVP" : "Full"}</b> <span style={{ color: "#5f6b80" }}>· switch to {s.mvp ? "full" : "MVP"}</span>
      </button>
      {fill && <button className="ctl" onClick={() => set(fill.patch)}>Fill test details: <b>{fill.label}</b></button>}
      <label className="ctl-label">Jump to any step
        <select className="ctl-select" value="" onChange={(e) => { if (e.target.value) jumpToStep(Number(e.target.value)); }}>
          <option value="">Choose a step…</option>
          <option value="1">1 · Mobile number</option>
          <option value="2">2 · Personal details</option>
          <option value="3">3 · ID and address proof</option>
          <option value="4">4 · Video KYC</option>
          <option value="5">5 · Review and submit</option>
        </select>
      </label>
      {s.mvp && (
        <details className="demo-fold"><summary>What's in the MVP</summary><div className="demo-scope">
          <b>In the MVP</b><br />Verified status and next step<br />Plain-language help and "Why we ask"<br />Recovery for 2 frequent errors<br />DigiLocker fetch for PAN and address<br />Human handoff with reviewed summary<br />Secure forms, AI label, opt-out, offline fallback<br />Voice help in 10 Indian languages
          <b style={{ display: "block", marginTop: 6 }}>Deferred</b>Voice form entry, weak-network mode, proactive prompts, fee sheet, call-back and assisted centres
        </div></details>
      )}
      {backend() === "local" && (
        <div className="demo-scope" role="note" style={{ background: "oklch(0.95 0.03 60)", borderColor: "oklch(0.85 0.05 60)" }}>
          <b>Demo mode.</b> OTP and handoff are simulated in this copy.
        </div>
      )}
      <details className="demo-fold"><summary>Demo controls</summary><div className="demo-fold-body">
      <div className="demo-note">The flow is the system of record. Help is optional, reads verified state, and never approves anything.</div>
      <label className="ctl-label">Next failure to simulate
        <select className="ctl-select" value={s.fail} onChange={(e) => set({ fail: e.target.value as Fail })}>
          <option value="none">None (everything passes)</option>
          <option value="blur">PAN photo unreadable</option>
          <option value="name">Name mismatch, PAN vs Aadhaar</option>
          {full && <>
            <option value="otp">Aadhaar OTP can't be received</option>
            <option value="video">Video KYC fails</option>
            <option value="security">Extra security review</option>
          </>}
        </select>
      </label>
      <button className="ctl" onClick={() => set({ panCheck: !s.panCheck, dErr: "", reason: s.reason === "pan" ? "" : s.reason })}>PAN name check (PAN says {PAN_NAME}): <b>{s.panCheck ? "On" : "Off"}</b></button>
      {full && <button className="ctl" onClick={() => set({ weak: !s.weak })}>Simulate weak connection: <b>{s.weak ? "On" : "Off"}</b></button>}
      <label className="ctl-label">Status data from the system
        <select className="ctl-select" value={s.data} onChange={(e) => set({ data: e.target.value as State["data"] })}>
          <option value="fresh">Fresh</option>
          <option value="stale">Stale (20 minutes old)</option>
          <option value="down">Unavailable</option>
        </select>
      </label>
      <button className="ctl" onClick={() => set({ down: !s.down })}>Assistant service down: <b>{s.down ? "On" : "Off"}</b></button>
      </div></details>
      <button className="ctl ctl-ghost" onClick={resetPrototype}>Reset prototype</button>
    </div>
  );
}
