"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import axios from "axios";

import { api } from "@/lib/api";
import {
  getErrorMessage,
  handleApiError,
  handleApiSuccess,
  toError,
} from "@/lib/error-handler";
import {
  auditLogExportFilename,
  buildAuditLogCsv,
  downloadCsv,
  fetchAllRepairOrders,
} from "@/lib/audit-log-csv";
import { findRepairOrderById } from "@/lib/repair-orders";
import type { WorkflowRun, RepairOrderListResponse } from "@/types/workflow";

/** Static demo phone for mock inbound SMS — not shown in the UI. */
const DEMO_CUSTOMER_PHONE = "8325551234";

/** Matches the API default so the "Showing X to Y" range is right on first paint. */
const DEFAULT_PAGE_SIZE = 20;

/** Keystrokes are cheap; round-trips are not. */
const SEARCH_DEBOUNCE_MS = 350;

let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Guards against out-of-order responses. Debounced typing plus filter changes mean
 * several list requests can be in flight; without this a slow earlier response can land
 * last and overwrite the rows for the query the user is actually looking at.
 */
let latestRequestId = 0;

function getMockSmsReplyErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string" &&
      data.message.length > 0
    ) {
      return data.message;
    }
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Failed to send demo message";
}

interface OutreachState {
  // Data
  rows: WorkflowRun[];
  /** Outreach slug, or `null` for admin all-stores (omit query param). */
  rooftopId: string | null;
  /** False until profile / store switcher has applied a rooftop scope. */
  hasRooftopScope: boolean;
  page: number;
  limit: number;
  /** Count of the FILTERED set, straight from the API. Never computed client-side. */
  total: number;
  totalPages: number;
  /** Free-text customer search — sent as the API's `customer` param. */
  search: string;
  /** Selected status codes (OR). Empty = any (omit `status` from the query). */
  statusFilter: string[];
  /** `YYYY-MM-DD` as typed in the date inputs, or `null`. */
  dateFrom: string | null;
  dateTo: string | null;
  selectedRunId: string | null;
  selectedConversationRunId: string | null;
  selectedWorkflowPopupRunId: string | null;
  fetchError: string | null;

  // Loading states
  isLoading: boolean;
  isExporting: boolean;
  isSendingMockSmsReply: boolean;
  isInjectingDemoScenarios: boolean;
  /** Rooftop slugs that already ran demo-scenario inject this session. */
  demoScenariosInjectedByRooftop: Record<string, boolean>;
}

export interface SendMockSmsReplyPayload {
  rooftopId: string;
  repairOrderId: string;
  message: string;
}

interface OutreachActions {
  // Fetch
  getAllRepairOrders: () => Promise<void>;
  exportRepairOrdersCsv: () => Promise<void>;
  sendMockSmsReply: (payload: SendMockSmsReplyPayload) => Promise<void>;
  injectDemoScenarios: () => Promise<void>;

  // Utilities
  setRooftopId: (id: string | null) => void;
  setPage: (page: number) => void;
  setSearch: (search: string) => void;
  /** Replace the status selection. Empty omits `status` from the query. */
  setStatusFilter: (codes: string[]) => void;
  /** Toggle one status in the multi-select set. */
  toggleStatusFilter: (code: string) => void;
  setDateFrom: (day: string | null) => void;
  setDateTo: (day: string | null) => void;
  /** Clear every server-side filter (including search) and refetch page 1. */
  resetFilters: () => void;
  setSelectedRunId: (id: string | null) => void;
  setSelectedConversationRunId: (id: string | null) => void;
  setSelectedWorkflowPopupRunId: (id: string | null) => void;
  setRows: (rows: WorkflowRun[]) => void;
  clearRows: () => void;
}

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `YYYY-MM-DD` → an ISO instant at the given end of that day, in the BROWSER's zone
 * (the calendar the operator picked from). Returns `null` for a partial or invalid
 * value, so a half-typed date is simply not sent rather than rejected with a 400.
 *
 * Parsed field-by-field on purpose: `new Date("2026-08-04")` is UTC midnight, which
 * would shift the boundary by the local offset.
 */
function dayToIsoInstant(day: string, edge: "start" | "end"): string | null {
  const match = DAY_PATTERN.exec(day);
  if (match === null) {
    return null;
  }

  const at =
    edge === "start"
      ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0)
      : new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999);

  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

interface RepairOrderQuery {
  rooftopId: string | null;
  page: number;
  limit: number;
  search: string;
  statusFilter: readonly string[];
  dateFrom: string | null;
  dateTo: string | null;
}

/**
 * Every filter here is applied by the API, which narrows the page AND `total` together —
 * that is what makes the "of N" count trustworthy.
 *
 * API behaviours this must respect:
 *  - An EMPTY value is a 400 (`?status=`, `?dateFrom=`, `?dateTo=`), so a cleared
 *    filter has to omit the key entirely rather than send "".
 *  - Multiple statuses: repeated `status=` params (OR). Reset = omit `status`.
 *  - `dateTo` is an exact-instant `$lte` on the RO's `createdAt`, so a bare day would
 *    only match midnight. Both bounds are therefore widened to cover the whole day.
 */
function buildRepairOrdersEndpoint(query: RepairOrderQuery): string {
  const qs = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  });

  const append = (key: string, value: string | null | undefined): void => {
    const trimmed = value?.trim();
    if (trimmed !== undefined && trimmed.length > 0) {
      qs.set(key, trimmed);
    }
  };

  append("rooftopId", query.rooftopId);
  for (const status of query.statusFilter) {
    const trimmed = status.trim();
    if (trimmed.length > 0) {
      qs.append("status", trimmed);
    }
  }
  // Matches an exact customer id or a case-insensitive substring of the customer name.
  append("customer", query.search);

  if (query.dateFrom !== null) {
    append("dateFrom", dayToIsoInstant(query.dateFrom, "start"));
  }
  if (query.dateTo !== null) {
    append("dateTo", dayToIsoInstant(query.dateTo, "end"));
  }

  return `/outreach/repair-orders?${qs.toString()}`;
}

export const useOutreachStore = create<OutreachState & OutreachActions>()(
  immer((set, get) => ({
    rows: [],
    rooftopId: null,
    hasRooftopScope: false,
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
    total: 0,
    totalPages: 0,
    search: "",
    statusFilter: [],
    dateFrom: null,
    dateTo: null,
    selectedRunId: null,
    selectedConversationRunId: null,
    selectedWorkflowPopupRunId: null,
    fetchError: null,

    isLoading: false,
    isExporting: false,
    isSendingMockSmsReply: false,
    isInjectingDemoScenarios: false,
    demoScenariosInjectedByRooftop: {},

    getAllRepairOrders: async () => {
      if (!get().hasRooftopScope) {
        return;
      }

      const {
        rooftopId,
        page,
        limit,
        search,
        statusFilter,
        dateFrom,
        dateTo,
      } = get();

      const requestId = ++latestRequestId;
      set({ isLoading: true, fetchError: null });

      try {
        const data = await api.get<RepairOrderListResponse>(
          buildRepairOrdersEndpoint({
            rooftopId,
            page,
            limit,
            search,
            statusFilter,
            dateFrom,
            dateTo,
          }),
          { cache: "no-store" },
        );

        // A newer request has already been issued — its answer is the one that counts.
        if (requestId !== latestRequestId) {
          return;
        }

        set({
          rows: data.items,
          page: data.page,
          limit: data.limit,
          total: data.total,
          totalPages: data.totalPages,
          isLoading: false,
          fetchError: null,
        });
      } catch (error) {
        if (requestId !== latestRequestId) {
          return;
        }

        const err = toError(
          error instanceof Error ? error : "Failed to load repair orders",
          "Failed to load repair orders",
        );
        const message = getErrorMessage(err, "Failed to load repair orders");
        set({ isLoading: false, fetchError: message });
        handleApiError(err, message);
        throw err;
      }
    },

    exportRepairOrdersCsv: async () => {
      const { rooftopId, isExporting } = get();
      if (isExporting || !rooftopId) return;

      set({ isExporting: true });

      try {
        const runs = await fetchAllRepairOrders(rooftopId);
        const csv = buildAuditLogCsv(runs);
        downloadCsv(auditLogExportFilename(rooftopId), csv);
        handleApiSuccess(
          runs.length === 1
            ? "Exported 1 repair order"
            : `Exported ${runs.length} repair orders`,
        );
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to export repair orders",
          "Failed to export repair orders",
        );
        handleApiError(err, getErrorMessage(err, "Failed to export repair orders"));
        throw err;
      } finally {
        set({ isExporting: false });
      }
    },

    sendMockSmsReply: async ({ rooftopId, repairOrderId, message }) => {
      const trimmedMessage = message.trim();
      if (trimmedMessage.length === 0 || get().isSendingMockSmsReply) {
        return;
      }

      set({ isSendingMockSmsReply: true });

      try {
        await api.post(`/outreach/mock/sms/reply`, {
          rooftopId,
          repairOrderId,
          phone: DEMO_CUSTOMER_PHONE,
          message: trimmedMessage,
        });
        handleApiSuccess("Demo customer message sent");
        await get().getAllRepairOrders();
      } catch (error) {
        const message = getMockSmsReplyErrorMessage(error);
        const err = toError(message, "Failed to send demo message");
        handleApiError(err, getErrorMessage(err, "Failed to send demo message"));
        throw err;
      } finally {
        set({ isSendingMockSmsReply: false });
      }
    },

    injectDemoScenarios: async () => {
      const { rooftopId, isInjectingDemoScenarios, demoScenariosInjectedByRooftop } =
        get();

      if (!rooftopId || isInjectingDemoScenarios) {
        return;
      }

      const alreadyInjected = demoScenariosInjectedByRooftop[rooftopId] === true;

      set({ isInjectingDemoScenarios: true });

      try {
        await api.post(
          `/outreach/mock/tekion/demo-scenarios?${new URLSearchParams({
            rooftopId,
          }).toString()}`,
          undefined,
          {
            headers: {
              "x-admin-token": process.env.MOCK_ADMIN_TOKEN ?? "",
            },
          },
        );

        set((state) => {
          state.isInjectingDemoScenarios = false;
          state.demoScenariosInjectedByRooftop[rooftopId] = true;
        });
        handleApiSuccess(
          alreadyInjected
            ? "These demo repair orders already exist. No new messages or workflows were started."
            : "Demo scenarios injected",
        );
        await get().getAllRepairOrders();
      } catch (error) {
        const err = toError(
          error instanceof Error ? error : "Failed to inject demo scenarios",
          "Failed to inject demo scenarios",
        );
        set({ isInjectingDemoScenarios: false });
        handleApiError(err, "Failed to inject demo scenarios");
        throw err;
      }
    },

    setRooftopId: (rooftopId) => {
      set({ rooftopId, page: 1, hasRooftopScope: true });
      get().getAllRepairOrders().catch(() => {});
    },

    setPage: (page) => {
      set({ page });
      get().getAllRepairOrders().catch(() => {});
    },

    // Applied server-side as `customer`, so the input stays responsive while only the
    // settled value costs a request.
    setSearch: (search) => {
      set({ search, page: 1 });

      if (searchDebounceTimer !== null) {
        clearTimeout(searchDebounceTimer);
      }
      searchDebounceTimer = setTimeout(() => {
        searchDebounceTimer = null;
        get().getAllRepairOrders().catch(() => {});
      }, SEARCH_DEBOUNCE_MS);
    },

    setStatusFilter: (statusFilter) => {
      set({ statusFilter, page: 1 });
      get().getAllRepairOrders().catch(() => {});
    },

    toggleStatusFilter: (code) => {
      const current = get().statusFilter;
      const next = current.includes(code)
        ? current.filter((value) => value !== code)
        : [...current, code];
      set({ statusFilter: next, page: 1 });
      get().getAllRepairOrders().catch(() => {});
    },

    setDateFrom: (dateFrom) => {
      set({ dateFrom, page: 1 });
      get().getAllRepairOrders().catch(() => {});
    },

    setDateTo: (dateTo) => {
      set({ dateTo, page: 1 });
      get().getAllRepairOrders().catch(() => {});
    },

    resetFilters: () => {
      if (searchDebounceTimer !== null) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }

      set({
        search: "",
        statusFilter: [],
        dateFrom: null,
        dateTo: null,
        page: 1,
      });
    },

    setSelectedRunId: (selectedRunId) => {
      set({ selectedRunId });
    },

    setSelectedConversationRunId: (selectedConversationRunId) => {
      set({ selectedConversationRunId });
    },

    setSelectedWorkflowPopupRunId: (selectedWorkflowPopupRunId) => {
      set({ selectedWorkflowPopupRunId });
    },

    setRows: (rows) => set({ rows }),
    clearRows: () => set({ rows: [] }),
  })),
);

export function useSelectedRun(): WorkflowRun | null {
  const rows = useOutreachStore((s) => s.rows);
  const selectedRunId = useOutreachStore((s) => s.selectedRunId);
  return findRepairOrderById(rows, selectedRunId);
}

export function useConversationRun(): WorkflowRun | null {
  const rows = useOutreachStore((s) => s.rows);
  const selectedConversationRunId = useOutreachStore(
    (s) => s.selectedConversationRunId,
  );
  return findRepairOrderById(rows, selectedConversationRunId);
}

export function useWorkflowPopupRun(): WorkflowRun | null {
  const rows = useOutreachStore((s) => s.rows);
  const selectedWorkflowPopupRunId = useOutreachStore(
    (s) => s.selectedWorkflowPopupRunId,
  );
  return findRepairOrderById(rows, selectedWorkflowPopupRunId);
}
