export type OutreachSafeguardState = "active" | "alerted" | "paused";

/** GET /outreach/safeguards?rooftopId=… */
export interface OutreachSafeguard {
  rooftopId: string;
  state: OutreachSafeguardState;
  optOutRate: number;
  optOutCount: number;
  processedCount: number;
  alertThreshold: number;
  pauseThreshold: number;
  windowDays: number;
  lastCalculatedAt?: string;
  pausedAt?: string;
  resumedAt?: string;
  resumedBy?: string;
  resumedByEmail?: string;
}

/** PATCH /outreach/safeguards?rooftopId=… body — Resume or manual Stop. */
export interface OutreachSafeguardPatch {
  state: "active" | "paused";
}

/** PATCH response (Resume). */
export interface OutreachSafeguardResumeResult {
  rooftopId: string;
  state: OutreachSafeguardState;
  optOutRate: number;
  optOutCount: number;
  processedCount: number;
  resumedBy?: string;
  resumedByEmail?: string;
  resumedAt?: string;
  alreadyResumed: boolean;
}

/** PATCH response (manual Stop). */
export interface OutreachSafeguardPauseResult {
  rooftopId: string;
  state: OutreachSafeguardState;
  optOutRate: number;
  optOutCount: number;
  processedCount: number;
  pausedAt?: string;
  alreadyPaused: boolean;
}
