import type {
  OutreachSmsAbTest,
  OutreachSmsAbVariantKey,
  OutreachSmsBodyTemplate,
  OutreachSmsContentPatch,
  OutreachSmsContentTemplates,
  OutreachSmsRecallDisclosure,
} from "@/types/outreach-config";

export type SmsContentTemplateKey = keyof OutreachSmsContentTemplates;

export type SmsContentAbVariant = OutreachSmsAbVariantKey;

/**
 * UI draft shape for SMS content. Keeps TCPA nested under standard opening for
 * the existing editor; wire GET uses top-level `tcpaOptOutLine` (read-only).
 */
export interface SmsContentConfig {
  insertVariables: string[];
  templates: {
    standardOpening: {
      abTest: OutreachSmsAbTest;
      tcpaDisclosure: { body: string };
      recallDisclosure: OutreachSmsRecallDisclosure;
    };
    loyalCustomer: OutreachSmsBodyTemplate;
    highDemand: OutreachSmsBodyTemplate;
    gracefulClose: OutreachSmsBodyTemplate;
    stopConfirmation: OutreachSmsBodyTemplate;
    outOfScope: OutreachSmsBodyTemplate;
  };
}

export interface SmsContentTemplateTab {
  id: SmsContentTemplateKey;
  label: string;
  description: string;
  /** Only Standard opening supports A/B variants. */
  hasAbVariants: boolean;
}

export const SMS_CONTENT_TEMPLATE_TABS: readonly SmsContentTemplateTab[] = [
  {
    id: "standardOpening",
    label: "Standard opening",
    description:
      "Fires on the first outbound message when an eligible RO opens, during the store send window.",
    hasAbVariants: true,
  },
  {
    id: "loyalCustomer",
    label: "Loyal customer",
    description:
      "Fires on the first outbound when the RO customer has a qualifying loyalty or service-history signal.",
    hasAbVariants: false,
  },
  {
    id: "highDemand",
    label: "High-demand",
    description:
      "Fires on the first outbound when the vehicle is in a high-demand category. Vehicle category required, offer elevated.",
    hasAbVariants: false,
  },
  {
    id: "gracefulClose",
    label: "Graceful close",
    description:
      "Fires when the customer declines in any form. A single close message, then silence. Customer stays eligible for future RO outreach.",
    hasAbVariants: false,
  },
  {
    id: "stopConfirmation",
    label: "STOP confirmation",
    description:
      "Fires on the STOP keyword. Opt-out written back to Tekion in real time. System template, wording constrained by TCPA.",
    hasAbVariants: false,
  },
];

export const DEFAULT_SMS_CONTENT_TEMPLATE_KEY: SmsContentTemplateKey =
  "standardOpening";

const EMPTY_AB_STATS = {
  sends: 0,
  yes1: 0,
  yes2: 0,
  optout: 0,
} as const;

/** Placeholder when no rooftop is selected / SMS group missing from GET. */
export const EMPTY_SMS_CONTENT: SmsContentConfig = {
  templates: {
    standardOpening: {
      abTest: {
        variantAPercent: 50,
        variants: {
          A: "",
          B: "",
        },
        stats: {
          A: { ...EMPTY_AB_STATS },
          B: { ...EMPTY_AB_STATS },
        },
      },
      tcpaDisclosure: {
        body: "",
      },
      recallDisclosure: {
        enabled: false,
        body: "",
      },
    },
    loyalCustomer: { body: "" },
    highDemand: { body: "" },
    gracefulClose: { body: "" },
    stopConfirmation: { body: "" },
    outOfScope: { body: "" },
  },
  insertVariables: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function mapAbVariantStats(raw: unknown): {
  sends: number;
  yes1: number;
  yes2: number;
  optout: number;
} {
  const stats = isRecord(raw) ? raw : {};
  return {
    sends: asNumber(stats.sends, 0),
    yes1: asNumber(stats.yes1, 0),
    yes2: asNumber(stats.yes2, 0),
    optout: asNumber(stats.optout, 0),
  };
}

/**
 * Maps GET `smsContent` into the UI draft shape.
 * `tcpaOptOutLine` → nested `tcpaDisclosure.body` for the existing editor.
 */
export function mapSmsContentFromApi(raw: unknown): SmsContentConfig {
  if (!isRecord(raw)) {
    return cloneSmsContent(EMPTY_SMS_CONTENT);
  }

  const templates = isRecord(raw.templates) ? raw.templates : {};
  const standardOpening = isRecord(templates.standardOpening)
    ? templates.standardOpening
    : {};
  const abTest = isRecord(standardOpening.abTest) ? standardOpening.abTest : {};
  const variants = isRecord(abTest.variants) ? abTest.variants : {};
  const stats = isRecord(abTest.stats) ? abTest.stats : {};
  const recallDisclosure = isRecord(standardOpening.recallDisclosure)
    ? standardOpening.recallDisclosure
    : {};

  const insertVariables = Array.isArray(raw.insertVariables)
    ? raw.insertVariables.filter(
        (entry): entry is string => typeof entry === "string",
      )
    : [];

  const bodyTemplate = (
    key: Exclude<SmsContentTemplateKey, "standardOpening">,
  ): OutreachSmsBodyTemplate => {
    const template = isRecord(templates[key]) ? templates[key] : {};
    return { body: asString(template.body, "") };
  };

  return {
    insertVariables,
    templates: {
      standardOpening: {
        abTest: {
          variantAPercent: asNumber(abTest.variantAPercent, 50),
          variants: {
            A: asString(variants.A, ""),
            B: asString(variants.B, ""),
          },
          stats: {
            A: mapAbVariantStats(stats.A),
            B: mapAbVariantStats(stats.B),
          },
        },
        tcpaDisclosure: {
          body: asString(raw.tcpaOptOutLine, ""),
        },
        recallDisclosure: {
          enabled: asBoolean(recallDisclosure.enabled, false),
          body: asString(recallDisclosure.body, ""),
        },
      },
      loyalCustomer: bodyTemplate("loyalCustomer"),
      highDemand: bodyTemplate("highDemand"),
      gracefulClose: bodyTemplate("gracefulClose"),
      stopConfirmation: bodyTemplate("stopConfirmation"),
      outOfScope: bodyTemplate("outOfScope"),
    },
  };
}

/**
 * Imaginary RO used only for SMS template Preview — substitutes merge tokens
 * with realistic sample values until live preview context exists.
 * Keys match `smsContent.insertVariables` from GET.
 */
export const MOCK_SMS_PREVIEW_RO: Readonly<Record<string, string>> = {
  "{first_name}": "Jordan",
  "{last_name}": "Lee",
  "{assistant_name}": "Maya",
  "{store_name}": "Summit Honda",
  "{vehicle_year}": "2021",
  "{vehicle_make}": "Honda",
  "{vehicle_model}": "CR-V",
  "{vehicle_category}": "SUV",
  "{service_years}": "4",
  "{advisor_name}": "Alex Rivera",
};

/** Brand fields from GET / draft that can replace mock tokens in Preview. */
export interface SmsTemplatePreviewBrandValues {
  assistantName?: string;
  storeName?: string;
}

/**
 * Mock RO values, with brand tokens overridden from config when present
 * (`{assistant_name}`, `{store_name}`).
 */
export function buildSmsTemplatePreviewValues(
  brand: SmsTemplatePreviewBrandValues = {},
): Record<string, string> {
  const values: Record<string, string> = { ...MOCK_SMS_PREVIEW_RO };
  const assistantName = brand.assistantName?.trim();
  if (assistantName !== undefined && assistantName.length > 0) {
    values["{assistant_name}"] = assistantName;
  }
  const storeName = brand.storeName?.trim();
  if (storeName !== undefined && storeName.length > 0) {
    values["{store_name}"] = storeName;
  }
  return values;
}

/** Replace merge variables with preview RO sample values. */
export function resolveSmsTemplatePreview(
  template: string,
  values: Readonly<Record<string, string>> = MOCK_SMS_PREVIEW_RO,
): string {
  const tokens = Object.keys(values).sort(
    (left, right) => right.length - left.length,
  );

  if (tokens.length === 0) {
    return template;
  }

  const pattern = new RegExp(tokens.map(escapeRegExp).join("|"), "g");
  return template.replace(pattern, (token) => values[token] ?? token);
}

export type SmsTemplateSegment =
  | { type: "text"; value: string }
  | { type: "variable"; value: string };

export function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

export interface SmsVariableRange {
  start: number;
  end: number;
  value: string;
}

function buildSmsVariablePattern(variables: readonly string[]): RegExp | null {
  if (variables.length === 0) {
    return null;
  }

  return new RegExp(
    [...variables]
      .sort((left, right) => right.length - left.length)
      .map(escapeRegExp)
      .join("|"),
    "g",
  );
}

/** Absolute ranges of known merge-variable tokens in template copy. */
export function findSmsVariableRanges(
  text: string,
  variables: readonly string[],
): SmsVariableRange[] {
  const pattern = buildSmsVariablePattern(variables);
  if (text.length === 0 || pattern === null) {
    return [];
  }

  const ranges: SmsVariableRange[] = [];
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    ranges.push({
      start,
      end: start + match[0].length,
      value: match[0],
    });
  }
  return ranges;
}

/** True when index sits strictly inside a variable (not on either edge). */
export function findSmsVariableContainingIndex(
  text: string,
  variables: readonly string[],
  index: number,
): SmsVariableRange | null {
  for (const range of findSmsVariableRanges(text, variables)) {
    if (index > range.start && index < range.end) {
      return range;
    }
  }
  return null;
}

/** Snap a caret out of a variable interior to the nearer edge. */
export function clampSmsCaretOutsideVariable(
  text: string,
  variables: readonly string[],
  caret: number,
): number {
  const range = findSmsVariableContainingIndex(text, variables, caret);
  if (range === null) {
    return caret;
  }

  const toStart = caret - range.start;
  const toEnd = range.end - caret;
  return toStart < toEnd ? range.start : range.end;
}

/**
 * Expand a selection so it never partially covers a variable — either the
 * whole token is selected or none of it is.
 */
export function expandSmsSelectionAcrossVariables(
  text: string,
  variables: readonly string[],
  start: number,
  end: number,
): { start: number; end: number } {
  let nextStart = Math.min(start, end);
  let nextEnd = Math.max(start, end);

  for (const range of findSmsVariableRanges(text, variables)) {
    const overlaps = nextStart < range.end && nextEnd > range.start;
    if (!overlaps) {
      continue;
    }

    if (nextStart > range.start) {
      nextStart = range.start;
    }
    if (nextEnd < range.end) {
      nextEnd = range.end;
    }
  }

  return { start: nextStart, end: nextEnd };
}

/** Split template copy into plain text and atomic merge-variable tokens. */
export function parseSmsTemplateSegments(
  text: string,
  variables: readonly string[],
): SmsTemplateSegment[] {
  if (text.length === 0) {
    return [];
  }

  const ranges = findSmsVariableRanges(text, variables);
  if (ranges.length === 0) {
    return [{ type: "text", value: text }];
  }

  const segments: SmsTemplateSegment[] = [];
  let lastIndex = 0;

  for (const range of ranges) {
    if (range.start > lastIndex) {
      segments.push({ type: "text", value: text.slice(lastIndex, range.start) });
    }
    segments.push({ type: "variable", value: range.value });
    lastIndex = range.end;
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", value: text.slice(lastIndex) });
  }

  return segments;
}

function cloneBodyTemplate(
  template: OutreachSmsBodyTemplate,
): OutreachSmsBodyTemplate {
  return { body: template.body };
}

export function cloneSmsContent(
  smsContent: SmsContentConfig,
): SmsContentConfig {
  const { standardOpening, ...bodyTemplates } = smsContent.templates;

  return {
    insertVariables: [...smsContent.insertVariables],
    templates: {
      standardOpening: {
        abTest: {
          variantAPercent: standardOpening.abTest.variantAPercent,
          variants: {
            A: standardOpening.abTest.variants.A,
            B: standardOpening.abTest.variants.B,
          },
          stats: {
            A: { ...standardOpening.abTest.stats.A },
            B: { ...standardOpening.abTest.stats.B },
          },
        },
        tcpaDisclosure: {
          body: standardOpening.tcpaDisclosure.body,
        },
        recallDisclosure: {
          enabled: standardOpening.recallDisclosure.enabled,
          body: standardOpening.recallDisclosure.body,
        },
      },
      loyalCustomer: cloneBodyTemplate(bodyTemplates.loyalCustomer),
      highDemand: cloneBodyTemplate(bodyTemplates.highDemand),
      gracefulClose: cloneBodyTemplate(bodyTemplates.gracefulClose),
      stopConfirmation: cloneBodyTemplate(bodyTemplates.stopConfirmation),
      outOfScope: cloneBodyTemplate(bodyTemplates.outOfScope),
    },
  };
}

export function getSmsTemplateBody(
  smsContent: SmsContentConfig,
  templateKey: SmsContentTemplateKey,
  abVariant: SmsContentAbVariant = "A",
): string {
  if (templateKey === "standardOpening") {
    return smsContent.templates.standardOpening.abTest.variants[abVariant];
  }

  return smsContent.templates[templateKey].body;
}

export function setSmsTemplateBody(
  smsContent: SmsContentConfig,
  templateKey: SmsContentTemplateKey,
  body: string,
  abVariant: SmsContentAbVariant = "A",
): SmsContentConfig {
  const next = cloneSmsContent(smsContent);

  if (templateKey === "standardOpening") {
    next.templates.standardOpening.abTest.variants[abVariant] = body;
    return next;
  }

  next.templates[templateKey].body = body;
  return next;
}

export function clampSmsVariantAPercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(100, Math.max(0, Math.round(value)));
}

export function formatSmsAbStatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

/** Higher YES 1 rate wins; ties → no leader. */
export function getSmsAbLeadingVariant(
  smsContent: SmsContentConfig,
): SmsContentAbVariant | null {
  const { A, B } = smsContent.templates.standardOpening.abTest.stats;
  const rateA = A.sends > 0 ? A.yes1 / A.sends : 0;
  const rateB = B.sends > 0 ? B.yes1 / B.sends : 0;

  if (rateA === rateB) {
    return null;
  }

  return rateA > rateB ? "A" : "B";
}

export function setSmsVariantAPercent(
  smsContent: SmsContentConfig,
  variantAPercent: number,
): SmsContentConfig {
  const next = cloneSmsContent(smsContent);
  next.templates.standardOpening.abTest.variantAPercent =
    clampSmsVariantAPercent(variantAPercent);
  return next;
}

export function setSmsRecallDisclosure(
  smsContent: SmsContentConfig,
  updates: { enabled?: boolean; body?: string },
): SmsContentConfig {
  const next = cloneSmsContent(smsContent);
  if (updates.enabled !== undefined) {
    next.templates.standardOpening.recallDisclosure.enabled = updates.enabled;
  }
  if (updates.body !== undefined) {
    next.templates.standardOpening.recallDisclosure.body = updates.body;
  }
  return next;
}

/**
 * PATCH payload — strips GET-only `tcpaOptOutLine`, `abTest.stats`, and
 * `insertVariables`. TCPA copy is server-owned (legal lock).
 */
export function toSmsContentPatch(
  smsContent: SmsContentConfig,
): OutreachSmsContentPatch {
  const { standardOpening, ...bodyTemplates } = smsContent.templates;

  return {
    templates: {
      standardOpening: {
        abTest: {
          variantAPercent: standardOpening.abTest.variantAPercent,
          variants: {
            A: standardOpening.abTest.variants.A,
            B: standardOpening.abTest.variants.B,
          },
        },
        recallDisclosure: {
          enabled: standardOpening.recallDisclosure.enabled,
          body: standardOpening.recallDisclosure.body,
        },
      },
      loyalCustomer: cloneBodyTemplate(bodyTemplates.loyalCustomer),
      highDemand: cloneBodyTemplate(bodyTemplates.highDemand),
      gracefulClose: cloneBodyTemplate(bodyTemplates.gracefulClose),
      stopConfirmation: cloneBodyTemplate(bodyTemplates.stopConfirmation),
      outOfScope: cloneBodyTemplate(bodyTemplates.outOfScope),
    },
  };
}
