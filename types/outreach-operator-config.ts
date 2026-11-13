export interface OutreachOperatorConfig {
  rooftopId: string;
  windowStart: number;
  windowEnd: number;
  alertThreshold: number;
  pauseThreshold: number;
}

/** Partial PATCH — only include fields the caller is allowed to change. */
export interface OutreachOperatorConfigPatch {
  windowStart?: number;
  windowEnd?: number;
  alertThreshold?: number;
  pauseThreshold?: number;
}
