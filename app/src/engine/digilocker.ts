import { API_BASE, post } from "./api";
import { get } from "./store";

// Opens DigiLocker in a separate window, waits until the applicant approves or
// denies sharing, and returns the server's summary. The window posts a
// message back when it's done; polling covers phones where the link between
// the two windows is lost.

export type LockerPurpose = "pan" | "address" | "dl" | "voter" | "passport";

export interface LockerSummary {
  purpose: LockerPurpose;
  panIssued: boolean;
  panLast4: string | null;
  /** For dl, voter or passport: whether that document is in the locker. */
  docIssued?: boolean;
  /** Last 4 digits of the Aadhaar, when the provider returns them (Setu). */
  aadhaarLast4?: string | null;
  nameMatch: boolean;
  pincode: string | null;
  state: string | null;
}

export type LockerResult =
  | { ok: true; summary: LockerSummary }
  | { ok: false; reason: "blocked" | "denied" | "error" | "timeout" | "closed" };

const WAIT_MS = 5 * 60_000;

/** Must be called straight from a click, so the browser allows the new window. */
export async function fetchFromDigiLocker(purpose: LockerPurpose, expectedName: string): Promise<LockerResult> {
  // A new window name each time, so an old DigiLocker tab (whose one-time link
  // is already used) is never reused or reloaded.
  const win = window.open("", "digilocker-" + Date.now(), "width=480,height=720");
  if (!win) return { ok: false, reason: "blocked" };
  try {
    win.document.title = "DigiLocker";
    win.document.body.style.font = "16px system-ui, sans-serif";
    win.document.body.textContent = "Opening DigiLocker…";
  } catch { /* cross-origin already: fine */ }

  let state: string;
  try {
    const r = await post<{ state: string; url: string }>("/api/digilocker/start", { purpose, expectedName });
    state = r.state;
    // The demo DigiLocker page follows the app's language (Hindi or English).
    win.location.href = r.url.startsWith("/") ? API_BASE + r.url + (get().pageLang === "hi" ? "&lang=hi" : "") : r.url;
  } catch {
    win.close();
    return { ok: false, reason: "error" };
  }

  return new Promise<LockerResult>((resolve) => {
    let done = false;
    const finish = (r: LockerResult) => {
      if (done) return;
      done = true;
      clearInterval(poll);
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(r);
    };
    const check = async () => {
      try {
        const r = await post<{ status: string; summary?: LockerSummary }>("/api/digilocker/result", { state });
        if (r.status === "done" && r.summary) finish({ ok: true, summary: r.summary });
        else if (r.status === "denied") finish({ ok: false, reason: "denied" });
        else if (r.status === "error" || r.status === "unknown") finish({ ok: false, reason: "error" });
      } catch { /* keep waiting */ }
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === "digilocker" && e.data.state === state) check();
    };
    window.addEventListener("message", onMessage);
    let closedSeen = 0;
    const poll = setInterval(() => {
      void check();
      // Closed without finishing: stop waiting so a new try gets a fresh link.
      // (Allow a few seconds: our callback page closes itself once it has reported.)
      if (win.closed && ++closedSeen >= 3) void check().then(() => finish({ ok: false, reason: "closed" }));
    }, 2000);
    const timer = setTimeout(() => finish({ ok: false, reason: "timeout" }), WAIT_MS);
  });
}
