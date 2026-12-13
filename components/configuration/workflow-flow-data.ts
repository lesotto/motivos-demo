export type FlowTone = "standard" | "mid" | "late" | "danger" | "success";

/** Colored icon chip on each node card (white icon on solid fill). */
export type FlowIconAccent = "teal" | "navy" | "slate" | "amber" | "rose" | "green";

export const FLOW_ICON_ACCENT_CLASS: Record<FlowIconAccent, string> = {
  teal: "bg-fuze-teal",
  navy: "bg-slate-800 dark:bg-slate-200",
  slate: "bg-slate-500",
  amber: "bg-amber-800",
  rose: "bg-status-red",
  green: "bg-status-green",
};

export const FLOW_NODE_TONE_CLASS: Record<
  FlowTone,
  {
    card: string;
    border: string;
    title: string;
    detail: string;
  }
> = {
  standard: {
    card: "bg-card",
    border: "border-border",
    title: "text-foreground",
    detail: "text-muted-foreground",
  },
  mid: {
    card: "bg-status-amber-bg",
    border: "border-dashed border-status-amber",
    title: "text-amber-900 dark:text-amber-100",
    detail: "text-amber-800/80 dark:text-amber-200/80",
  },
  late: {
    card: "bg-slate-100 dark:bg-slate-500/15",
    border: "border-slate-200 dark:border-slate-600",
    title: "text-slate-800 dark:text-slate-100",
    detail: "text-slate-600 dark:text-slate-300",
  },
  danger: {
    card: "bg-status-red-bg",
    border: "border-red-200 dark:border-status-red/40",
    title: "text-status-red-label",
    detail: "text-status-red/80",
  },
  success: {
    card: "bg-status-green-bg",
    border: "border-status-green-border",
    title: "text-teal-deep",
    detail: "text-status-green/80",
  },
};

/** Default sequential stroke; conditional mid/danger paths use accent strokes. */
export const FLOW_EDGE_SEQUENTIAL = "color-mix(in srgb, var(--color-muted-foreground) 45%, transparent)";

export const FLOW_EDGE_STROKE: Record<FlowTone, string> = {
  standard: FLOW_EDGE_SEQUENTIAL,
  late: FLOW_EDGE_SEQUENTIAL,
  /** Alternate / out-of-scope style — amber like the mock. */
  mid: "var(--color-status-amber)",
  danger: "var(--color-status-red)",
  /** Happy-path labels stay green; the line itself stays neutral grey. */
  success: FLOW_EDGE_SEQUENTIAL,
};

export const FLOW_EDGE_LABEL_CLASS: Record<FlowTone, string> = {
  standard:
    "border-border bg-card text-muted-foreground",
  late: "border-border bg-card text-muted-foreground",
  mid: "border-status-amber-border bg-status-amber-bg text-amber-900 dark:text-amber-100",
  danger:
    "border-red-200 bg-status-red-bg text-status-red-label dark:border-status-red/40",
  success:
    "border-status-green-border bg-status-green-bg text-teal-deep",
};

export type FlowNodeId =
  | "trigger"
  | "scope"
  | "outOfScope"
  | "priorOutreach"
  | "hardStops"
  | "softStops"
  | "firstContact"
  | "firstNo"
  | "valuation"
  | "escalation"
  | "evaluation"
  | "declined"
  | "qualifiedPull"
  | "titleFlag"
  | "hotLead";

export type FlowEdgeType = "h" | "v" | "fan";

export interface FlowCanvasNode {
  x: number;
  y: number;
  tone: FlowTone;
  /** Solid fill behind the node’s leading icon. */
  iconAccent: FlowIconAccent;
  title: string;
  detail?: string;
  configurable?: boolean;
}

export interface FlowEdge {
  id: string;
  from: FlowNodeId;
  to: FlowNodeId;
  type: FlowEdgeType;
  label?: string;
  /** When true, render as a dashed conditional path. */
  conditional?: boolean;
  tone?: FlowTone;
}

export interface FlowGroup {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlowPoint {
  x: number;
  y: number;
}

/**
 * Left-to-right layout: every branch exits to the right of its source.
 * Happy path stays on MAIN_Y; alternate outcomes sit on UPPER/LOWER in later columns.
 */
export const FLOW_CANVAS_WIDTH = 3000;
export const FLOW_CANVAS_HEIGHT = 460;
export const FLOW_NODE_WIDTH = 176;
export const FLOW_NODE_HEIGHT = 68;

const MAIN_Y = 196;
const UPPER_Y = 72;
const LOWER_Y = 340;
/** Room for horizontal edge pills (e.g. “opportunity”) between cards. */
const COL_GAP = 128;
const START_X = 32;

function colX(index: number): number {
  return START_X + index * (FLOW_NODE_WIDTH + COL_GAP);
}

export const FLOW_NODES: Record<FlowNodeId, FlowCanvasNode> = {
  trigger: {
    x: colX(0),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "teal",
    title: "Trigger",
    detail: "Inbound repair order",
  },
  scope: {
    x: colX(1),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "teal",
    title: "Opportunity detection",
    detail: "Customer-pay or warranty jobs",
  },
  outOfScope: {
    x: colX(2),
    y: LOWER_Y,
    tone: "mid",
    iconAccent: "amber",
    title: "Not an opportunity",
    detail: "Logged · no outreach",
  },
  priorOutreach: {
    x: colX(2),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "navy",
    title: "Prior outreach",
    detail: "Check and resolve active threads",
  },
  hardStops: {
    x: colX(3),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "navy",
    title: "Hard stops",
    detail: "Block outreach when met",
    configurable: true,
  },
  valuation: {
    x: colX(4),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "navy",
    title: "Preliminary estimate",
    detail: "Free sources · no paid calls",
  },
  softStops: {
    x: colX(5),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "slate",
    title: "Soft stops",
    detail: "Flagged only, when met",
    configurable: true,
  },
  escalation: {
    x: colX(5),
    y: UPPER_Y,
    tone: "mid",
    iconAccent: "amber",
    title: "Escalation",
    detail: "Hand off to human",
    configurable: true,
  },
  firstContact: {
    x: colX(6),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "teal",
    title: "First contact",
    detail: "Send initial outreach",
    configurable: true,
  },
  firstNo: {
    x: colX(7),
    y: LOWER_Y,
    tone: "danger",
    iconAccent: "rose",
    title: "First decline",
    detail: "Outreach ended",
  },
  qualifiedPull: {
    x: colX(7),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "teal",
    title: "Qualified data pull",
    detail: "KBB + Experian, only after yes",
  },
  titleFlag: {
    x: colX(8),
    y: UPPER_Y,
    tone: "mid",
    iconAccent: "amber",
    title: "Manager review",
    detail: "Title flagged · no value texted",
  },
  evaluation: {
    x: colX(8),
    y: MAIN_Y,
    tone: "standard",
    iconAccent: "navy",
    title: "Evaluation",
    detail: "Qualify lead readiness",
  },
  declined: {
    x: colX(9),
    y: LOWER_Y,
    tone: "danger",
    iconAccent: "rose",
    title: "Declined",
    detail: "Customer said no",
  },
  hotLead: {
    x: colX(9),
    y: MAIN_Y,
    tone: "success",
    iconAccent: "green",
    title: "Hot lead",
    detail: "Ready for sales",
  },
};

export const FLOW_GROUPS: readonly FlowGroup[] = [];

export const FLOW_EDGES: readonly FlowEdge[] = [
  { id: "e1", from: "trigger", to: "scope", type: "h" },
  {
    id: "e2",
    from: "scope",
    to: "outOfScope",
    type: "fan",
    label: "not opportunity",
    conditional: true,
    tone: "mid",
  },
  // Main path — solid, like valuation → soft stops; branch above is the split.
  {
    id: "e3",
    from: "scope",
    to: "priorOutreach",
    type: "h",
    label: "opportunity",
    tone: "success",
  },
  { id: "e4", from: "priorOutreach", to: "hardStops", type: "h" },
  { id: "e5", from: "hardStops", to: "valuation", type: "h" },
  { id: "e6", from: "valuation", to: "softStops", type: "h" },
  {
    id: "e7",
    from: "valuation",
    to: "escalation",
    type: "fan",
    label: "escalation cap exceeded",
    conditional: true,
    tone: "mid",
  },
  { id: "e8", from: "softStops", to: "firstContact", type: "h" },
  {
    id: "e9",
    from: "firstContact",
    to: "firstNo",
    type: "fan",
    label: "no",
    conditional: true,
    tone: "danger",
  },
  {
    id: "e10",
    from: "firstContact",
    to: "qualifiedPull",
    type: "h",
    label: "yes",
    conditional: true,
    tone: "success",
  },
  { id: "e10b", from: "qualifiedPull", to: "evaluation", type: "h", label: "clean", tone: "success" },
  {
    id: "e10c",
    from: "qualifiedPull",
    to: "titleFlag",
    type: "fan",
    label: "title flagged",
    conditional: true,
    tone: "mid",
  },
  {
    id: "e11",
    from: "evaluation",
    to: "declined",
    type: "fan",
    label: "no",
    conditional: true,
    tone: "danger",
  },
  {
    id: "e12",
    from: "evaluation",
    to: "hotLead",
    type: "h",
    label: "Yes 2",
    conditional: true,
    tone: "success",
  },
];

export type FlowNodeHeights = Partial<Record<FlowNodeId, number>>;

export function resolveNodeHeight(
  heights: FlowNodeHeights | undefined,
  id: FlowNodeId,
): number {
  return heights?.[id] ?? FLOW_NODE_HEIGHT;
}

export function getNodeRightCenter(
  node: FlowCanvasNode,
  height: number = FLOW_NODE_HEIGHT,
): FlowPoint {
  return { x: node.x + FLOW_NODE_WIDTH, y: node.y + height / 2 };
}

export function getNodeLeftCenter(
  node: FlowCanvasNode,
  height: number = FLOW_NODE_HEIGHT,
): FlowPoint {
  return { x: node.x, y: node.y + height / 2 };
}

export function getNodeBottomCenter(
  node: FlowCanvasNode,
  height: number = FLOW_NODE_HEIGHT,
): FlowPoint {
  return { x: node.x + FLOW_NODE_WIDTH / 2, y: node.y + height };
}

export function getNodeTopCenter(node: FlowCanvasNode): FlowPoint {
  return { x: node.x + FLOW_NODE_WIDTH / 2, y: node.y };
}

export function getEdgeLabelPosition(
  edge: FlowEdge,
  heights?: FlowNodeHeights,
): FlowPoint {
  const from = FLOW_NODES[edge.from];
  const to = FLOW_NODES[edge.to];
  const fromHeight = resolveNodeHeight(heights, edge.from);
  const toHeight = resolveNodeHeight(heights, edge.to);

  if (edge.type === "v") {
    const goingDown = to.y > from.y;
    const start = goingDown
      ? getNodeBottomCenter(from, fromHeight)
      : getNodeTopCenter(from);
    const end = goingDown
      ? getNodeTopCenter(to)
      : getNodeBottomCenter(to, toHeight);
    return { x: (start.x + end.x) / 2 + 20, y: (start.y + end.y) / 2 };
  }

  const start = getNodeRightCenter(from, fromHeight);
  const end = getNodeLeftCenter(to, toHeight);

  if (edge.type === "h") {
    const lineY = from.y + FLOW_NODE_HEIGHT / 2;
    return { x: (start.x + end.x) / 2, y: lineY - 4 };
  }

  if (edge.type === "fan" && start.y !== end.y) {
    const goingDown = to.y > from.y;
    const exit = goingDown
      ? getNodeBottomCenter(from, fromHeight)
      : getNodeTopCenter(from);
    const entry = getNodeLeftCenter(to, toHeight);
    return {
      x: exit.x + 20,
      y: (exit.y + entry.y) / 2,
    };
  }

  return { x: (start.x + end.x) / 2, y: start.y - 4 };
}
