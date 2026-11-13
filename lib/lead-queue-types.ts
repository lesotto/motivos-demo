export type LeadActionVariant = "success" | "warn" | "muted" | "danger";

export interface ConversationMessage {
  id: string;
  sender: "agent" | "customer";
  text: string;
  timestamp: string;
  date?: string;
  status?: "Delivered" | "Read" | "Sent";
  channel?: string;
  template?: string;
  classification?: {
    label: string;
    confidence: number;
  };
}

export interface LeadConversation {
  dealership?: string;
  messages: ConversationMessage[];
  footerNote?: string;
}

export interface LeadQueueRow {
  id: string;
  /**
   * Outreach rooftop slug when the API scoped the RO to a store. Required to
   * PATCH high-value review state (ids are unique per store).
   */
  rooftopId?: string;
  /** ISO timestamp — used to sort escalations by oldest first. */
  firstArrivalAt?: string;
  /**
   * Rendered exactly like the audit log's Status column: the API's own `status.label`
   * for text, coloured by `code` through `lib/timeline-state.ts`. One vocabulary and one
   * palette across both screens.
   */
  status: {
    /** API `status.code` — drives the colour. */
    code: string;
    /** API `status.label` — the displayed text, verbatim. */
    label: string;
  };
  client: {
    name: string;
    vehicle: string;
  };
  /** Price range when validated; omit to show — in the Range column. */
  range?: string;
  action: {
    label: string;
    variant: LeadActionVariant;
  };
  conversationHref: string;
  highlighted?: boolean;
  conversation?: LeadConversation;
}
