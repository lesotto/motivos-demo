export interface OutreachStatsEscalations {
  pending: number;
  oldestWaitingMinutes: number;
}

export interface OutreachStatsConversion {
  rate: number;
  hotLeads: number;
  totalRepairOrders: number;
}

export interface OutreachStatsOptOut {
  rate: number;
  optOutCount: number;
  sentCount: number;
}

export interface OutreachStatsResponse {
  scope: string;
  windowDays: number;
  generatedAt: string;
  escalations: OutreachStatsEscalations;
  conversion: OutreachStatsConversion;
  optOut: OutreachStatsOptOut;
  repairOrdersToday: number;
}
