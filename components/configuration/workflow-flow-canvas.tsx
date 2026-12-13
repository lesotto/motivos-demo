"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Ban,
  Calculator,
  ClipboardCheck,
  Eye,
  Filter,
  Flame,
  GitMerge,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Settings,
  TriangleAlert,
  UserRound,
  XCircle,
  Zap,
  type LucideIcon,
  DatabaseZap,
  ShieldAlert,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type {
  FlowEdgePathStatus,
  FlowNodeEventDetail,
  FlowNodeRunStatus,
} from "@/lib/map-run-to-flow-status";
import {
  FLOW_NODE_STATUS_LABEL,
  mapRunToFlowEdgeStatuses,
  summarizeGatingHover,
} from "@/lib/map-run-to-flow-status";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  FLOW_CANVAS_HEIGHT,
  FLOW_CANVAS_WIDTH,
  FLOW_EDGE_LABEL_CLASS,
  FLOW_EDGE_SEQUENTIAL,
  FLOW_EDGE_STROKE,
  FLOW_EDGES,
  FLOW_GROUPS,
  FLOW_ICON_ACCENT_CLASS,
  FLOW_NODE_HEIGHT,
  FLOW_NODE_TONE_CLASS,
  FLOW_NODE_WIDTH,
  FLOW_NODES,
  getEdgeLabelPosition,
  getNodeBottomCenter,
  getNodeLeftCenter,
  getNodeRightCenter,
  getNodeTopCenter,
  resolveNodeHeight,
  type FlowCanvasNode,
  type FlowEdge,
  type FlowNodeHeights,
  type FlowNodeId,
  type FlowTone,
} from "@/components/configuration/workflow-flow-data";

const ARROW_SIZE = 5;
/** Shorten the final segment so the tip sits cleanly against the node. */
const ARROW_INSET = 6;

type ArrowDirection = "right" | "down" | "up";

function getEdgeStrokeColor(tone: FlowTone | undefined): string {
  if (tone === undefined) {
    return FLOW_EDGE_SEQUENTIAL;
  }

  return FLOW_EDGE_STROKE[tone];
}

const PATH_EDGE_COLOR: Record<
  Exclude<FlowEdgePathStatus, "idle">,
  string
> = {
  active: "var(--color-fuze-teal, #0d9488)",
  pending: "var(--color-status-amber, #d97706)",
  failed: "var(--color-status-red, #ef4444)",
};

function resolvePathEdgeColor(
  pathStatus: FlowEdgePathStatus | undefined,
  tone: FlowTone | undefined,
): string {
  if (pathStatus === "active" || pathStatus === "pending" || pathStatus === "failed") {
    return PATH_EDGE_COLOR[pathStatus];
  }
  return getEdgeStrokeColor(tone);
}

/** Per-node run-status emphasis. A table rather than an if-chain so adding a status
 *  is a single entry and the node body stays readable. */
const FLOW_NODE_RUN_STATUS_CLASS: Record<FlowNodeRunStatus, string> = {
  completed: "border-fuze-teal ring-2 ring-fuze-teal/30",
  failed: "border-red-400 ring-2 ring-red-400/30",
  flagged: "border-dashed border-amber-500 ring-2 ring-amber-500/20",
  pending: "border-amber-400 ring-2 ring-amber-400/25",
  skipped: "opacity-40",
};

const FLOW_NODE_ICONS: Record<FlowNodeId, LucideIcon> = {
  trigger: Zap,
  scope: Filter,
  outOfScope: TriangleAlert,
  priorOutreach: GitMerge,
  hardStops: Lock,
  softStops: Eye,
  firstContact: Send,
  firstNo: XCircle,
  valuation: Calculator,
  escalation: UserRound,
  evaluation: ClipboardCheck,
  declined: Ban,
  qualifiedPull: DatabaseZap,
  titleFlag: ShieldAlert,
  hotLead: Flame,
};

/** Allow fitting wide canvases on narrow viewports; users zoom in for detail. */
const MIN_SCALE = 0.1;
const MAX_SCALE = 2;
const ZOOM_BUTTON_STEP = 0.1;
/** Per wheel tick; keep low so trackpad/mouse scroll stays controllable. */
const WHEEL_ZOOM_FACTOR = 1.04;
const VIEWPORT_HEIGHT = 460;
const FIT_PADDING = 28;
/** SSR / first-paint fallback before the viewport is measured. */
const FALLBACK_VIEWPORT_WIDTH = 960;

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

function hoverPrimaryLine(event: FlowNodeEventDetail): string {
  // Synthetic valuation summary: range / recalls are the glance value.
  if (event.id.startsWith("valuation-summary-")) {
    return event.detail;
  }
  return event.title;
}

function FlowNodeHoverTooltip({
  nodeId,
  nodeTitle,
  runStatus,
  events,
}: Readonly<{
  nodeId: FlowNodeId;
  nodeTitle: string;
  runStatus: FlowNodeRunStatus | null;
  events: readonly FlowNodeEventDetail[];
}>): React.JSX.Element {
  const statusLabel =
    runStatus === null ? null : FLOW_NODE_STATUS_LABEL[runStatus];
  const gatingSummary = summarizeGatingHover(nodeId, events);
  const latest = events.at(-1);
  const primaryLine =
    gatingSummary ?? (latest === undefined ? null : hoverPrimaryLine(latest));
  const extraCount =
    gatingSummary === null && events.length > 1 ? events.length - 1 : 0;

  return (
    <div className="flex w-[220px] flex-col gap-1.5 text-left text-white">
      <div>
        <p className="text-xs font-semibold">{nodeTitle}</p>
        {statusLabel === null ? null : (
          <p className="mt-0.5 text-[10px] text-white/70">{statusLabel}</p>
        )}
      </div>
      {primaryLine === null ? null : (
        <p className="text-[11px] leading-snug text-white/85">{primaryLine}</p>
      )}
      {extraCount > 0 ? (
        <p className="text-[10px] text-white/55">
          +{extraCount} more in details
        </p>
      ) : null}
    </div>
  );
}

function FlowNodeCard({
  node,
  nodeId,
  selected,
  runStatus,
  hoverEvents,
  showRunTooltips,
  onConfigurableSelect,
  onHeightChange,
}: Readonly<{
  node: FlowCanvasNode;
  nodeId: FlowNodeId;
  selected: boolean;
  runStatus: FlowNodeRunStatus | null;
  hoverEvents: readonly FlowNodeEventDetail[];
  showRunTooltips: boolean;
  onConfigurableSelect: ((nodeId: FlowNodeId) => void) | null;
  onHeightChange: (nodeId: FlowNodeId, height: number) => void;
}>): React.JSX.Element {
  const cardRef = useRef<HTMLElement | null>(null);
  const toneClass = FLOW_NODE_TONE_CLASS[node.tone];
  const Icon = FLOW_NODE_ICONS[nodeId];
  const isConfigurable =
    node.configurable === true && onConfigurableSelect !== null;

  useLayoutEffect(() => {
    const element = cardRef.current;
    if (element === null) {
      return;
    }

    const publishHeight = (): void => {
      // offsetHeight is pre-transform (canvas units); getBoundingClientRect follows zoom.
      const nextHeight = element.offsetHeight;
      if (nextHeight > 0) {
        onHeightChange(nodeId, nextHeight);
      }
    };

    publishHeight();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      publishHeight();
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [nodeId, onHeightChange, node.title, node.detail]);

  const setCardRef = (element: HTMLElement | null): void => {
    cardRef.current = element;
  };

  const content = (
    <>
      <div className="flex w-full min-w-0 items-center gap-2.5">
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-md text-white",
            FLOW_ICON_ACCENT_CLASS[node.iconAccent],
            node.iconAccent === "navy" && "dark:text-slate-900",
          )}
          aria-hidden="true"
        >
          <Icon className="size-3.5" strokeWidth={2.25} />
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 text-[11px] leading-[1.2] font-semibold tracking-[0.04em] break-words uppercase",
            toneClass.title,
          )}
        >
          {node.title}
        </span>
      </div>
      {node.detail ? (
        <span
          className={cn(
            "w-full text-[11px] leading-[1.35] break-words",
            toneClass.detail,
          )}
        >
          {node.detail}
        </span>
      ) : null}
      {isConfigurable ? (
        <Settings
          className={cn(
            "absolute top-2 right-2 size-3.5",
            selected ? "text-fuze-teal" : "text-fuze-teal/80",
          )}
          strokeWidth={2}
          aria-hidden="true"
        />
      ) : null}
    </>
  );

  const runStatusClass =
    runStatus === null ? null : (FLOW_NODE_RUN_STATUS_CLASS[runStatus] ?? null);

  const showConfigurableGlow =
    isConfigurable && !selected && runStatus === null;

  const sharedClassName = cn(
    "absolute rounded-[10px] border shadow-sm",
    toneClass.card,
    toneClass.border,
    isConfigurable && "pr-7 border-fuze-teal/50",
    showConfigurableGlow &&
      "animate-configurable-glow motion-reduce:animate-none",
    selected && "border-fuze-teal ring-2 ring-fuze-teal/25",
    runStatusClass,
  );

  const sharedStyle = {
    left: node.x,
    top: node.y,
    width: FLOW_NODE_WIDTH,
    minHeight: FLOW_NODE_HEIGHT,
  };

  const cardElement = isConfigurable ? (
    <button
      ref={setCardRef}
      type="button"
      className={cn(
        sharedClassName,
        "flex cursor-pointer flex-col items-stretch gap-1 py-2.5 pr-3 pl-3.5 text-left transition-shadow hover:shadow-md",
      )}
      style={sharedStyle}
      aria-pressed={selected}
      aria-label={`Configure ${node.title}`}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      onClick={() => {
        onConfigurableSelect(nodeId);
      }}
    >
      {content}
    </button>
  ) : (
    <div
      ref={setCardRef}
      className={cn(
        sharedClassName,
        "flex flex-col items-stretch gap-1 py-2.5 pr-3 pl-3.5",
      )}
      style={sharedStyle}
    >
      {content}
    </div>
  );

  if (!showRunTooltips || hoverEvents.length === 0) {
    return cardElement;
  }

  return (
    <Tooltip>
      <TooltipTrigger render={cardElement} />
      <TooltipContent
        side="top"
        sideOffset={8}
        className="max-w-none border border-white/10 bg-nav-panel px-3 py-2.5 text-white shadow-lg"
      >
        <FlowNodeHoverTooltip
          nodeId={nodeId}
          nodeTitle={node.title}
          runStatus={runStatus}
          events={hoverEvents}
        />
      </TooltipContent>
    </Tooltip>
  );
}

function ArrowHead({
  x,
  y,
  direction,
  color,
}: Readonly<{
  x: number;
  y: number;
  direction: ArrowDirection;
  color: string;
}>): React.JSX.Element {
  const size = ARROW_SIZE;

  if (direction === "right") {
    return (
      <div
        className="pointer-events-none absolute"
        style={{
          left: x - size - 1,
          top: y - size,
          width: 0,
          height: 0,
          borderTop: `${size}px solid transparent`,
          borderBottom: `${size}px solid transparent`,
          borderLeft: `${size + 1}px solid ${color}`,
        }}
      />
    );
  }

  if (direction === "down") {
    return (
      <div
        className="pointer-events-none absolute"
        style={{
          left: x - size,
          top: y - size - 1,
          width: 0,
          height: 0,
          borderLeft: `${size}px solid transparent`,
          borderRight: `${size}px solid transparent`,
          borderTop: `${size + 1}px solid ${color}`,
        }}
      />
    );
  }

  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: x - size,
        top: y,
        width: 0,
        height: 0,
        borderLeft: `${size}px solid transparent`,
        borderRight: `${size}px solid transparent`,
        borderBottom: `${size + 1}px solid ${color}`,
      }}
    />
  );
}

function HorizontalSegment({
  left,
  top,
  width,
  color,
  dashed = false,
  thickness = 2,
}: Readonly<{
  left: number;
  top: number;
  width: number;
  color: string;
  dashed?: boolean;
  thickness?: number;
}>): React.JSX.Element {
  if (dashed) {
    return (
      <div
        className="pointer-events-none absolute"
        style={{
          left,
          top: top - thickness / 2,
          width: Math.max(0, width),
          height: 0,
          borderTop: `${thickness}px dashed ${color}`,
        }}
      />
    );
  }

  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left,
        top: top - thickness / 2,
        width: Math.max(0, width),
        height: thickness,
        background: color,
      }}
    />
  );
}

function VerticalSegment({
  left,
  top,
  height,
  color,
  dashed = false,
  thickness = 2,
}: Readonly<{
  left: number;
  top: number;
  height: number;
  color: string;
  dashed?: boolean;
  thickness?: number;
}>): React.JSX.Element {
  if (dashed) {
    return (
      <div
        className="pointer-events-none absolute"
        style={{
          left: left - thickness / 2,
          top,
          width: 0,
          height: Math.max(0, height),
          borderLeft: `${thickness}px dashed ${color}`,
        }}
      />
    );
  }

  return (
    <div
      className="pointer-events-none absolute"
      style={{
        left: left - thickness / 2,
        top,
        width: thickness,
        height: Math.max(0, height),
        background: color,
      }}
    />
  );
}

interface ConnectorStyle {
  color: string;
  dashed: boolean;
  thickness: number;
  wrapperClass: string;
}

function resolveConnectorThickness(
  pathStatus: FlowEdgePathStatus | undefined,
): number {
  return pathStatus === "active" ||
    pathStatus === "failed" ||
    pathStatus === "pending"
    ? 3
    : 2;
}

function resolveConnectorWrapperClass(
  pathStatus: FlowEdgePathStatus | undefined,
): string {
  return pathStatus === "idle"
    ? "pointer-events-none z-0 opacity-25"
    : "pointer-events-none z-0";
}

function renderVerticalConnector(
  from: FlowCanvasNode,
  to: FlowCanvasNode,
  fromHeight: number,
  toHeight: number,
  style: ConnectorStyle,
): React.JSX.Element {
  const goingDown = to.y > from.y;
  const start = goingDown
    ? getNodeBottomCenter(from, fromHeight)
    : getNodeTopCenter(from);
  const end = goingDown
    ? getNodeTopCenter(to)
    : getNodeBottomCenter(to, toHeight);
  const direction: ArrowDirection = goingDown ? "down" : "up";
  const segmentTop = goingDown ? start.y : end.y + ARROW_INSET;
  const segmentHeight = Math.max(0, Math.abs(end.y - start.y) - ARROW_INSET);

  return (
    <div className={style.wrapperClass}>
      <VerticalSegment
        left={start.x}
        top={segmentTop}
        height={segmentHeight}
        color={style.color}
        dashed={style.dashed}
        thickness={style.thickness}
      />
      <ArrowHead x={end.x} y={end.y} direction={direction} color={style.color} />
    </div>
  );
}

/** Sequential edges stay on the layout spine even when measured card heights differ
 *  (e.g. longer detail copy wrapping on Prior outreach). */
function renderSequentialConnector(
  from: FlowCanvasNode,
  to: FlowCanvasNode,
  fromHeight: number,
  toHeight: number,
  style: ConnectorStyle,
): React.JSX.Element {
  const start = getNodeRightCenter(from, fromHeight);
  const end = getNodeLeftCenter(to, toHeight);
  const lineY = from.y + FLOW_NODE_HEIGHT / 2;

  return (
    <div className={style.wrapperClass}>
      <HorizontalSegment
        left={start.x}
        top={lineY}
        width={Math.max(0, end.x - start.x - ARROW_INSET)}
        color={style.color}
        dashed={style.dashed}
        thickness={style.thickness}
      />
      <ArrowHead x={end.x} y={lineY} direction="right" color={style.color} />
    </div>
  );
}

/** Fan branches exit top/bottom of the source — never a second horizontal stub on
 *  the main spine (that caused the opportunity / not-opportunity line overlap). */
function renderFanConnector(
  from: FlowCanvasNode,
  to: FlowCanvasNode,
  fromHeight: number,
  toHeight: number,
  style: ConnectorStyle,
): React.JSX.Element {
  const goingDown = to.y > from.y;
  const exit = goingDown
    ? getNodeBottomCenter(from, fromHeight)
    : getNodeTopCenter(from);
  const entry = getNodeLeftCenter(to, toHeight);
  const verticalTop = Math.min(exit.y, entry.y);
  const verticalHeight = Math.abs(entry.y - exit.y);

  return (
    <div className={style.wrapperClass}>
      <VerticalSegment
        left={exit.x}
        top={verticalTop}
        height={verticalHeight}
        color={style.color}
        dashed={style.dashed}
        thickness={style.thickness}
      />
      <HorizontalSegment
        left={exit.x}
        top={entry.y}
        width={Math.max(0, entry.x - exit.x - ARROW_INSET)}
        color={style.color}
        dashed={style.dashed}
        thickness={style.thickness}
      />
      <ArrowHead x={entry.x} y={entry.y} direction="right" color={style.color} />
    </div>
  );
}

/** Fallback L-shaped connector for anything that isn't v/h/fan-typed. */
function renderElbowConnector(
  from: FlowCanvasNode,
  to: FlowCanvasNode,
  fromHeight: number,
  toHeight: number,
  style: ConnectorStyle,
): React.JSX.Element {
  const start = getNodeRightCenter(from, fromHeight);
  const end = getNodeLeftCenter(to, toHeight);
  const tipX = end.x;

  if (start.y === end.y) {
    return (
      <div className={style.wrapperClass}>
        <HorizontalSegment
          left={start.x}
          top={start.y}
          width={Math.max(0, tipX - start.x - ARROW_INSET)}
          color={style.color}
          dashed={style.dashed}
          thickness={style.thickness}
        />
        <ArrowHead x={tipX} y={end.y} direction="right" color={style.color} />
      </div>
    );
  }

  const midX = start.x + (end.x - start.x) / 2;
  const verticalTop = Math.min(start.y, end.y);
  const verticalHeight = Math.abs(end.y - start.y);

  return (
    <div className={style.wrapperClass}>
      <HorizontalSegment
        left={start.x}
        top={start.y}
        width={midX - start.x}
        color={style.color}
        dashed={style.dashed}
        thickness={style.thickness}
      />
      <VerticalSegment
        left={midX}
        top={verticalTop}
        height={verticalHeight}
        color={style.color}
        dashed={style.dashed}
        thickness={style.thickness}
      />
      <HorizontalSegment
        left={midX}
        top={end.y}
        width={Math.max(0, tipX - midX - ARROW_INSET)}
        color={style.color}
        dashed={style.dashed}
        thickness={style.thickness}
      />
      <ArrowHead x={tipX} y={end.y} direction="right" color={style.color} />
    </div>
  );
}

function FlowConnector({
  edge,
  nodeHeights,
  pathStatus,
}: Readonly<{
  edge: FlowEdge;
  nodeHeights: FlowNodeHeights;
  pathStatus?: FlowEdgePathStatus;
}>): React.JSX.Element {
  const from = FLOW_NODES[edge.from];
  const to = FLOW_NODES[edge.to];
  const fromHeight = resolveNodeHeight(nodeHeights, edge.from);
  const toHeight = resolveNodeHeight(nodeHeights, edge.to);
  const style: ConnectorStyle = {
    color: resolvePathEdgeColor(pathStatus, edge.tone),
    dashed: edge.conditional === true,
    thickness: resolveConnectorThickness(pathStatus),
    wrapperClass: resolveConnectorWrapperClass(pathStatus),
  };

  if (edge.type === "v") {
    return renderVerticalConnector(from, to, fromHeight, toHeight, style);
  }
  if (edge.type === "h") {
    return renderSequentialConnector(from, to, fromHeight, toHeight, style);
  }
  if (edge.type === "fan") {
    return renderFanConnector(from, to, fromHeight, toHeight, style);
  }
  return renderElbowConnector(from, to, fromHeight, toHeight, style);
}

interface ViewportTransform {
  scale: number;
  x: number;
  y: number;
}

/** Fit the full workflow in the viewport (centered). Nodes may be small — zoom in for detail. */
function getFitTransform(
  viewportWidth: number,
  viewportHeight: number = VIEWPORT_HEIGHT,
): ViewportTransform {
  const availableWidth = Math.max(1, viewportWidth - FIT_PADDING * 2);
  const availableHeight = Math.max(1, viewportHeight - FIT_PADDING * 2);
  const scale = clampScale(
    Math.min(
      availableWidth / FLOW_CANVAS_WIDTH,
      availableHeight / FLOW_CANVAS_HEIGHT,
    ),
  );

  return {
    scale,
    x: (viewportWidth - FLOW_CANVAS_WIDTH * scale) / 2,
    y: (viewportHeight - FLOW_CANVAS_HEIGHT * scale) / 2,
  };
}

function elementCanScroll(el: Element): boolean {
  if (!(el instanceof HTMLElement)) {
    return false;
  }

  const { overflowY } = getComputedStyle(el);
  if (overflowY !== "auto" && overflowY !== "scroll" && overflowY !== "overlay") {
    return false;
  }

  return el.scrollHeight > el.clientHeight + 1;
}

/** True when wheel over the canvas would compete with a scrollable page/ancestor. */
function hasScrollableAncestor(el: HTMLElement | null): boolean {
  let node: HTMLElement | null = el?.parentElement ?? null;
  while (node !== null) {
    if (elementCanScroll(node)) {
      return true;
    }
    node = node.parentElement;
  }

  const scrollingElement = document.scrollingElement;
  if (scrollingElement !== null && elementCanScroll(scrollingElement)) {
    return true;
  }

  return false;
}

export interface WorkflowFlowCanvasProps {
  selectedNodeId?: FlowNodeId | null;
  onConfigurableNodeSelect?: (nodeId: FlowNodeId | null) => void;
  /**
   * When false, skip the click-to-activate gate (e.g. modal with page scroll locked).
   * When omitted, auto-detects scrollable ancestors.
   */
  requireClickToActivate?: boolean;
  /** Stretch to parent height instead of the fixed configuration viewport height. */
  fillContainer?: boolean;
  /** Optional run-status overlay for audit-log viewer (Configuration omits this). */
  nodeStatuses?: Partial<Record<FlowNodeId, FlowNodeRunStatus>>;
  /** Optional per-node timeline events for hover tooltips (audit-log viewer). */
  nodeEvents?: Partial<Record<FlowNodeId, FlowNodeEventDetail[]>>;
}

export function WorkflowFlowCanvas({
  selectedNodeId = null,
  onConfigurableNodeSelect,
  requireClickToActivate,
  fillContainer = false,
  nodeStatuses,
  nodeEvents,
}: Readonly<WorkflowFlowCanvasProps>): React.JSX.Element {
  const viewportRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ViewportTransform>(
    getFitTransform(FALLBACK_VIEWPORT_WIDTH, VIEWPORT_HEIGHT),
  );
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const [transform, setTransform] = useState<ViewportTransform>(() =>
    getFitTransform(FALLBACK_VIEWPORT_WIDTH, VIEWPORT_HEIGHT),
  );
  const [isPanning, setIsPanning] = useState(false);
  /** Wheel zoom is opt-in so page scroll isn't stolen when the cursor crosses the canvas. */
  const [zoomActive, setZoomActive] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [nodeHeights, setNodeHeights] = useState<FlowNodeHeights>({});
  /** True until measured — prefer gate over stealing page scroll on first paint. */
  const [scrollCompeting, setScrollCompeting] = useState(true);
  const zoomActiveRef = useRef(false);
  const needsClickToActivateRef = useRef(true);
  const isHoveredRef = useRef(false);
  /** Last pointer position — browsers suppress enter/leave while scrolling. */
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);

  const needsClickToActivate = requireClickToActivate ?? scrollCompeting;
  const showActivateOverlay =
    needsClickToActivate && !zoomActive && isHovered;

  const handleNodeHeightChange = (
    nodeId: FlowNodeId,
    height: number,
  ): void => {
    setNodeHeights((previous) => {
      if (previous[nodeId] === height) {
        return previous;
      }

      return { ...previous, [nodeId]: height };
    });
  };

  const updateTransform = (next: ViewportTransform): void => {
    transformRef.current = next;
    setTransform(next);
  };

  const readViewportHeight = (viewport: HTMLDivElement): number => {
    if (fillContainer) {
      return Math.max(1, viewport.clientHeight);
    }

    return VIEWPORT_HEIGHT;
  };

  const fitToViewport = (): void => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }

    updateTransform(
      getFitTransform(viewport.clientWidth, readViewportHeight(viewport)),
    );
  };

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }

    setScrollCompeting(hasScrollableAncestor(viewport));

    const applyFit = (): void => {
      const next = getFitTransform(
        viewport.clientWidth,
        fillContainer
          ? Math.max(1, viewport.clientHeight)
          : VIEWPORT_HEIGHT,
      );
      transformRef.current = next;
      setTransform(next);
    };

    applyFit();

    if (!fillContainer || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      applyFit();
    });
    observer.observe(viewport);

    return () => {
      observer.disconnect();
    };
  }, [fillContainer]);

  useEffect(() => {
    zoomActiveRef.current = zoomActive;
  }, [zoomActive]);

  useEffect(() => {
    needsClickToActivateRef.current = needsClickToActivate;
  }, [needsClickToActivate]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }

    const syncHoverFromPoint = (x: number, y: number): void => {
      const rect = viewport.getBoundingClientRect();
      const over =
        x >= rect.left &&
        x <= rect.right &&
        y >= rect.top &&
        y <= rect.bottom;

      if (over === isHoveredRef.current) {
        return;
      }

      isHoveredRef.current = over;
      setIsHovered(over);
    };

    const syncHoverFromStoredPointer = (): void => {
      const pos = pointerPosRef.current;
      if (pos === null) {
        return;
      }

      syncHoverFromPoint(pos.x, pos.y);
    };

    const onPointerMove = (event: PointerEvent): void => {
      pointerPosRef.current = { x: event.clientX, y: event.clientY };
      syncHoverFromPoint(event.clientX, event.clientY);
    };

    const onViewportWheel = (event: WheelEvent): void => {
      const canWheelZoom =
        !needsClickToActivateRef.current || zoomActiveRef.current;
      if (!canWheelZoom) {
        return;
      }

      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const originX = event.clientX - rect.left;
      const originY = event.clientY - rect.top;
      const previous = transformRef.current;
      const scale = clampScale(
        previous.scale *
          (event.deltaY < 0 ? WHEEL_ZOOM_FACTOR : 1 / WHEEL_ZOOM_FACTOR),
      );
      const worldX = (originX - previous.x) / previous.scale;
      const worldY = (originY - previous.y) / previous.scale;

      updateTransform({
        scale,
        x: originX - worldX * scale,
        y: originY - worldY * scale,
      });
    };

    const onDocumentWheel = (event: WheelEvent): void => {
      pointerPosRef.current = { x: event.clientX, y: event.clientY };

      if (needsClickToActivateRef.current && zoomActiveRef.current) {
        const target = event.target;
        if (!(target instanceof Node) || !viewport.contains(target)) {
          // Only deactivate when click-to-activate is required (page can scroll).
          if (needsClickToActivate) {
            setZoomActive(false);
          }
        }
      }

      // Hit-test after scroll layout — pointerenter does not fire mid-scroll.
      requestAnimationFrame(() => {
        syncHoverFromStoredPointer();
      });
    };

    const onScroll = (): void => {
      syncHoverFromStoredPointer();
    };

    viewport.addEventListener("wheel", onViewportWheel, { passive: false });
    document.addEventListener("wheel", onDocumentWheel, {
      passive: true,
      capture: true,
    });
    globalThis.addEventListener("pointermove", onPointerMove, { passive: true });
    globalThis.addEventListener("scroll", onScroll, { passive: true, capture: true });

    return () => {
      viewport.removeEventListener("wheel", onViewportWheel);
      document.removeEventListener("wheel", onDocumentWheel, { capture: true });
      globalThis.removeEventListener("pointermove", onPointerMove);
      globalThis.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [needsClickToActivate]);

  const zoomBy = (delta: number): void => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }

    const originX = viewport.clientWidth / 2;
    const originY = readViewportHeight(viewport) / 2;
    const previous = transformRef.current;
    const scale = clampScale(previous.scale + delta);
    const worldX = (originX - previous.x) / previous.scale;
    const worldY = (originY - previous.y) / previous.scale;

    updateTransform({
      scale,
      x: originX - worldX * scale,
      y: originY - worldY * scale,
    });
  };

  const zoomPercent = Math.round(transform.scale * 100);
  const canWheelZoom = !needsClickToActivate || zoomActive;
  const edgeStatuses =
    nodeStatuses === undefined
      ? undefined
      : mapRunToFlowEdgeStatuses(nodeStatuses);

  let cursorClass = "cursor-pointer";
  if (isPanning) {
    cursorClass = "cursor-grabbing";
  } else if (canWheelZoom) {
    cursorClass = "cursor-grab";
  }

  const showRunTooltips =
    nodeEvents !== undefined || nodeStatuses !== undefined;

  return (
    <TooltipProvider delay={250}>
    <div
      ref={viewportRef}
      style={fillContainer ? undefined : { height: VIEWPORT_HEIGHT }}
      className={cn(
        "relative w-full overflow-hidden bg-muted/40 touch-none select-none",
        fillContainer && "h-full min-h-0",
        cursorClass,
      )}
      role="application"
      aria-label={
        needsClickToActivate
          ? "Service to Sales workflow visualization. Click to enable scroll zoom, drag to pan."
          : "Service to Sales workflow visualization. Scroll to zoom, drag to pan."
      }
      onPointerDownCapture={() => {
        setZoomActive(true);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }

        const current = transformRef.current;
        dragRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          originX: current.x,
          originY: current.y,
        };
        setIsPanning(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (drag === null || drag.pointerId !== event.pointerId) {
          return;
        }

        updateTransform({
          ...transformRef.current,
          x: drag.originX + (event.clientX - drag.startX),
          y: drag.originY + (event.clientY - drag.startY),
        });
      }}
      onPointerUp={(event) => {
        if (dragRef.current?.pointerId !== event.pointerId) {
          return;
        }

        dragRef.current = null;
        setIsPanning(false);
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={(event) => {
        if (dragRef.current?.pointerId !== event.pointerId) {
          return;
        }

        dragRef.current = null;
        setIsPanning(false);
      }}
    >
      <svg
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="workflow-flow-dots"
            width="22"
            height="22"
            patternUnits="userSpaceOnUse"
          >
            <circle
              cx="1.5"
              cy="1.5"
              r="1.5"
              fill="color-mix(in srgb, var(--color-muted-foreground) 12%, transparent)"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#workflow-flow-dots)" />
      </svg>

      <div
        className="absolute top-0 left-0 origin-top-left will-change-transform"
        style={{
          width: FLOW_CANVAS_WIDTH,
          height: FLOW_CANVAS_HEIGHT,
          transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
        }}
      >
        {FLOW_GROUPS.map((group) => {
          const contentHeight = Math.max(
            resolveNodeHeight(nodeHeights, "hardStops"),
            resolveNodeHeight(nodeHeights, "softStops"),
          );

          return (
            <div
              key={group.id}
              className="pointer-events-none absolute rounded-2xl border border-dashed border-muted-foreground/55 bg-muted/30"
              style={{
                left: group.x,
                top: group.y,
                width: group.width,
                height: contentHeight + 44,
              }}
            >
              <span className="absolute top-2 left-3 font-mono text-[10px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                {group.label}
              </span>
            </div>
          );
        })}

        {FLOW_EDGES.map((edge) => (
          <FlowConnector
            key={edge.id}
            edge={edge}
            nodeHeights={nodeHeights}
            pathStatus={edgeStatuses?.[edge.id]}
          />
        ))}

        {FLOW_EDGES.filter((edge) => edge.label !== undefined).map((edge) => {
          const position = getEdgeLabelPosition(edge, nodeHeights);
          const tone = edge.tone ?? "standard";
          const pathStatus = edgeStatuses?.[edge.id];
          let pathLabelClass: string | null = null;
          if (pathStatus === "active") {
            pathLabelClass =
              "border-fuze-teal bg-card text-fuze-teal";
          } else if (pathStatus === "failed") {
            pathLabelClass =
              "border-red-300 bg-card text-red-600 dark:border-status-red/40";
          } else if (pathStatus === "pending") {
            pathLabelClass =
              "border-amber-300 bg-card text-amber-700 dark:border-status-amber";
          }

          return (
            <span
              key={`${edge.id}-label`}
              className={cn(
                "pointer-events-none absolute z-[1] -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-medium whitespace-nowrap",
                pathLabelClass ?? FLOW_EDGE_LABEL_CLASS[tone],
              )}
              style={{
                left: position.x,
                top: position.y,
              }}
            >
              {edge.label}
            </span>
          );
        })}

        {(Object.keys(FLOW_NODES) as FlowNodeId[]).map((id) => (
          <FlowNodeCard
            key={id}
            nodeId={id}
            node={FLOW_NODES[id]}
            selected={selectedNodeId === id}
            runStatus={nodeStatuses?.[id] ?? null}
            hoverEvents={nodeEvents?.[id] ?? []}
            showRunTooltips={showRunTooltips}
            onHeightChange={handleNodeHeightChange}
            onConfigurableSelect={
              onConfigurableNodeSelect === undefined
                ? null
                : (nodeId) => {
                    onConfigurableNodeSelect(
                      selectedNodeId === nodeId ? null : nodeId,
                    );
                  }
            }
          />
        ))}
      </div>

      {showActivateOverlay ? (
        <div
          className="pointer-events-none absolute inset-0 z-20 bg-foreground/15"
          aria-hidden="true"
        >
          <p className="absolute top-[22%] left-1/2 -translate-x-1/2 text-xs font-medium text-muted-foreground">
            Click to use canvas
          </p>
        </div>
      ) : null}

      <div
        className="absolute bottom-3 left-3 z-10 max-w-[240px] rounded-lg border border-border bg-card/95 px-2.5 py-2 shadow-sm backdrop-blur-sm"
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
      >
        <ul className="flex flex-col gap-1 text-[10px] leading-none text-muted-foreground">
          {nodeStatuses === undefined ? (
            <li className="flex items-center gap-1.5">
              <Settings
                className="size-3 shrink-0 text-foreground/55"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>Configurable step</span>
            </li>
          ) : (
            <>
              <li className="flex items-center gap-1.5">
                <span
                  className="size-3 shrink-0 rounded-[3px] border border-fuze-teal bg-card ring-2 ring-fuze-teal/30"
                  aria-hidden="true"
                />
                <span>Completed</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  className="size-3 shrink-0 rounded-[3px] border border-red-400 bg-card ring-2 ring-red-400/30"
                  aria-hidden="true"
                />
                <span>Failed / blocked</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  className="size-3 shrink-0 rounded-[3px] border border-dashed border-amber-500 bg-card ring-2 ring-amber-500/20"
                  aria-hidden="true"
                />
                <span>Flagged (soft stop)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  className="size-3 shrink-0 rounded-[3px] border border-amber-400 bg-card ring-2 ring-amber-400/25"
                  aria-hidden="true"
                />
                <span>Pending / next</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  className="size-3 shrink-0 rounded-[3px] border border-border bg-card opacity-40"
                  aria-hidden="true"
                />
                <span>Not reached</span>
              </li>
            </>
          )}
          <li className="flex items-center gap-1.5">
            <span
              className="h-0.5 w-3.5 shrink-0 rounded-full bg-border"
              aria-hidden="true"
            />
            <span>Next step</span>
          </li>
          <li className="flex items-center gap-1.5">
            <span
              className="h-0 w-3.5 shrink-0 border-t-2 border-dashed border-border"
              aria-hidden="true"
            />
            <span>Conditional path</span>
          </li>
          <li className="flex items-center gap-1.5">
                <span
                  className="h-0.5 w-3.5 shrink-0 rounded-full bg-fuze-teal"
                  aria-hidden="true"
                />
                <span>Path taken</span>
              </li>
          <li className="pt-0.5 text-[10px] text-muted-foreground/80">
            {canWheelZoom
              ? "Scroll to zoom · drag to pan"
              : "Click canvas to zoom · drag to pan"}
          </li>
              <li className="pt-0.5 text-[10px] text-muted-foreground/80">
                Hover nodes for details
              </li>
        </ul>
      </div>

      <div className="absolute right-3 bottom-3 z-10 flex items-center gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Zoom out"
          onClick={() => {
            zoomBy(-ZOOM_BUTTON_STEP);
          }}
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
        >
          <Minus className="size-4" strokeWidth={2} />
        </button>
        <span className="min-w-12 text-center font-mono text-[11px] text-muted-foreground tabular-nums">
          {zoomPercent}%
        </span>
        <button
          type="button"
          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Zoom in"
          onClick={() => {
            zoomBy(ZOOM_BUTTON_STEP);
          }}
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
        >
          <Plus className="size-4" strokeWidth={2} />
        </button>
        <button
          type="button"
          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Reset view to show entire workflow"
          onClick={fitToViewport}
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
        >
          <RotateCcw className="size-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
    </TooltipProvider>
  );
}
