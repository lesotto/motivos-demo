"use client";

import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ChangeEvent,
  type InputEvent,
  type KeyboardEvent,
  type MouseEvent,
  type UIEvent,
} from "react";

import {
  clampSmsCaretOutsideVariable,
  expandSmsSelectionAcrossVariables,
  findSmsVariableContainingIndex,
  findSmsVariableRanges,
  parseSmsTemplateSegments,
  type SmsVariableRange,
} from "@/lib/sms-content";
import { cn } from "@/lib/utils";

/**
 * Highlight only — no padding/margin/font-weight. Any metric that differs from
 * the transparent textarea (especially font-medium) desyncs caret from chips.
 */
const VARIABLE_CHIP_CLASS_NAME =
  "rounded-sm bg-teal-tint font-normal text-teal-deep box-decoration-clone";

const INSERT_INPUT_TYPES = new Set([
  "insertText",
  "insertFromPaste",
  "insertFromDrop",
  "insertReplacementText",
]);

const DELETE_INPUT_TYPES = new Set([
  "deleteContentBackward",
  "deleteContentForward",
  "deleteByCut",
  "deleteByDrag",
]);

type ReplaceRangeFn = (start: number, end: number, insertion: string) => void;

export interface SmsTemplateBodyEditorHandle {
  insertVariable: (variable: string) => void;
}

interface SmsTemplateBodyEditorProps {
  id: string;
  value: string;
  variables: readonly string[];
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onFocus?: () => void;
}

function SmsTemplateHighlight({
  value,
  variables,
}: Readonly<{
  value: string;
  variables: readonly string[];
}>): React.JSX.Element | null {
  if (value.length === 0) {
    return null;
  }

  const segments = parseSmsTemplateSegments(value, variables);
  let offset = 0;
  const nodes: React.ReactNode[] = [];

  for (const segment of segments) {
    const key = `${segment.type}-${offset}`;
    if (segment.type === "variable") {
      nodes.push(
        <span key={key} className={VARIABLE_CHIP_CLASS_NAME}>
          {segment.value}
        </span>,
      );
    } else {
      nodes.push(<span key={key}>{segment.value}</span>);
    }
    offset += segment.value.length;
  }

  // Textareas keep a trailing newline visible; mirror that in the backdrop.
  if (value.endsWith("\n")) {
    nodes.push("\n");
  }

  return <>{nodes}</>;
}

/** Skip whole merge-variable tokens on left/right arrow (optional shift-extend). */
function tryJumpVariableOnArrow(
  event: KeyboardEvent<HTMLTextAreaElement>,
  ranges: readonly SmsVariableRange[],
  start: number,
  end: number,
): boolean {
  if (start !== end || event.altKey) {
    return false;
  }

  if (event.key === "ArrowRight") {
    const atStart = ranges.find((range) => range.start === start);
    if (atStart === undefined) {
      return false;
    }
    event.preventDefault();
    const next = atStart.end;
    event.currentTarget.setSelectionRange(
      event.shiftKey ? start : next,
      next,
    );
    return true;
  }

  if (event.key === "ArrowLeft") {
    const atEnd = ranges.find((range) => range.end === start);
    if (atEnd === undefined) {
      return false;
    }
    event.preventDefault();
    const next = atEnd.start;
    event.currentTarget.setSelectionRange(
      next,
      event.shiftKey ? end : next,
    );
    return true;
  }

  return false;
}

interface DeleteVariableOnKeyArgs {
  event: KeyboardEvent<HTMLTextAreaElement>;
  key: "Backspace" | "Delete";
  value: string;
  variables: readonly string[];
  ranges: readonly SmsVariableRange[];
  start: number;
  end: number;
  replaceRange: ReplaceRangeFn;
}

/**
 * Backspace/Delete treat merge variables as atoms — expand partial selection
 * or delete the whole token when the caret sits on an edge / interior.
 */
function tryDeleteVariableOnKey({
  event,
  key,
  value,
  variables,
  ranges,
  start,
  end,
  replaceRange,
}: DeleteVariableOnKeyArgs): boolean {
  if (event.key !== key) {
    return false;
  }

  if (start !== end) {
    const expanded = expandSmsSelectionAcrossVariables(
      value,
      variables,
      start,
      end,
    );
    if (expanded.start !== start || expanded.end !== end) {
      event.preventDefault();
      replaceRange(expanded.start, expanded.end, "");
    }
    return true;
  }

  const edgeRange =
    key === "Backspace"
      ? ranges.find((range) => range.end === start)
      : ranges.find((range) => range.start === start);

  if (edgeRange !== undefined) {
    event.preventDefault();
    replaceRange(edgeRange.start, edgeRange.end, "");
    return true;
  }

  const containing = findSmsVariableContainingIndex(value, variables, start);
  if (containing !== null) {
    event.preventDefault();
    replaceRange(containing.start, containing.end, "");
  }
  return true;
}

/** Snap/expand selection so inserts land against whole tokens. */
function snapSelectionForInsert(
  textarea: HTMLTextAreaElement,
  value: string,
  variables: readonly string[],
  start: number,
  end: number,
): void {
  if (start === end) {
    const clamped = clampSmsCaretOutsideVariable(value, variables, start);
    if (clamped !== start) {
      textarea.setSelectionRange(clamped, clamped);
    }
    return;
  }

  const expanded = expandSmsSelectionAcrossVariables(
    value,
    variables,
    start,
    end,
  );
  if (expanded.start !== start || expanded.end !== end) {
    textarea.setSelectionRange(expanded.start, expanded.end);
  }
}

/** beforeinput delete path — same atomic-token rules as keydown. */
function handleDeleteBeforeInput(
  event: InputEvent<HTMLTextAreaElement>,
  value: string,
  variables: readonly string[],
  start: number,
  end: number,
  inputType: string,
  replaceRange: ReplaceRangeFn,
): void {
  if (start !== end) {
    const expanded = expandSmsSelectionAcrossVariables(
      value,
      variables,
      start,
      end,
    );
    if (expanded.start !== start || expanded.end !== end) {
      event.preventDefault();
      replaceRange(expanded.start, expanded.end, "");
    }
    return;
  }

  const ranges = findSmsVariableRanges(value, variables);

  if (inputType === "deleteContentBackward") {
    const afterVariable = ranges.find((range) => range.end === start);
    if (afterVariable !== undefined) {
      event.preventDefault();
      replaceRange(afterVariable.start, afterVariable.end, "");
    }
    return;
  }

  if (inputType === "deleteContentForward") {
    const beforeVariable = ranges.find((range) => range.start === start);
    if (beforeVariable !== undefined) {
      event.preventDefault();
      replaceRange(beforeVariable.start, beforeVariable.end, "");
    }
  }
}

export const SmsTemplateBodyEditor = forwardRef<
  SmsTemplateBodyEditorHandle,
  SmsTemplateBodyEditorProps
>(function SmsTemplateBodyEditor(
  {
    id,
    value,
    variables,
    placeholder = "Write the SMS template copy…",
    className,
    "aria-label": ariaLabel,
    disabled = false,
    onChange,
    onFocus,
  },
  ref,
): React.JSX.Element {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const isEmpty = value.length === 0;

  useLayoutEffect(() => {
    const caret = pendingCaretRef.current;
    const textarea = textareaRef.current;
    if (caret === null || textarea === null) {
      return;
    }

    pendingCaretRef.current = null;
    textarea.focus();
    textarea.setSelectionRange(caret, caret);
  }, [value]);

  function applyEdit(nextValue: string, nextCaret: number): void {
    pendingCaretRef.current = nextCaret;
    onChange(nextValue);
  }

  function replaceRange(start: number, end: number, insertion: string): void {
    const nextValue = value.slice(0, start) + insertion + value.slice(end);
    applyEdit(nextValue, start + insertion.length);
  }

  /** Keep the caret/selection out of variable interiors; treat tokens as atoms. */
  function normalizeSelection(): void {
    const textarea = textareaRef.current;
    if (textarea === null || disabled) {
      return;
    }

    const { selectionStart, selectionEnd } = textarea;

    if (selectionStart === selectionEnd) {
      const clamped = clampSmsCaretOutsideVariable(
        value,
        variables,
        selectionStart,
      );
      if (clamped !== selectionStart) {
        textarea.setSelectionRange(clamped, clamped);
      }
      return;
    }

    const expanded = expandSmsSelectionAcrossVariables(
      value,
      variables,
      selectionStart,
      selectionEnd,
    );
    if (
      expanded.start !== selectionStart ||
      expanded.end !== selectionEnd
    ) {
      textarea.setSelectionRange(expanded.start, expanded.end);
    }
  }

  useImperativeHandle(
    ref,
    () => ({
      insertVariable(variable: string): void {
        if (disabled) {
          return;
        }

        const textarea = textareaRef.current;
        if (textarea === null) {
          return;
        }

        let start = textarea.selectionStart;
        let end = textarea.selectionEnd;

        if (start === end) {
          start = clampSmsCaretOutsideVariable(value, variables, start);
          end = start;
        } else {
          const expanded = expandSmsSelectionAcrossVariables(
            value,
            variables,
            start,
            end,
          );
          start = expanded.start;
          end = expanded.end;
        }

        const nextValue = value.slice(0, start) + variable + value.slice(end);
        pendingCaretRef.current = start + variable.length;
        onChange(nextValue);
      },
    }),
    [disabled, onChange, value, variables],
  );

  function syncBackdropScroll(event: UIEvent<HTMLTextAreaElement>): void {
    const backdrop = backdropRef.current;
    if (backdrop === null) {
      return;
    }

    backdrop.scrollTop = event.currentTarget.scrollTop;
    backdrop.scrollLeft = event.currentTarget.scrollLeft;
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>): void {
    onChange(event.target.value);
  }

  function handleSelect(): void {
    normalizeSelection();
  }

  function handleClick(event: MouseEvent<HTMLTextAreaElement>): void {
    if (disabled) {
      return;
    }
    // Click can land mid-token; snap after the browser places the caret.
    requestAnimationFrame(() => {
      if (event.currentTarget === textareaRef.current) {
        normalizeSelection();
      }
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (disabled) {
      return;
    }

    const textarea = event.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const ranges = findSmsVariableRanges(value, variables);

    if (tryJumpVariableOnArrow(event, ranges, start, end)) {
      return;
    }

    if (
      tryDeleteVariableOnKey({
        event,
        key: "Backspace",
        value,
        variables,
        ranges,
        start,
        end,
        replaceRange,
      })
    ) {
      return;
    }

    tryDeleteVariableOnKey({
      event,
      key: "Delete",
      value,
      variables,
      ranges,
      start,
      end,
      replaceRange,
    });
  }

  function handleBeforeInput(event: InputEvent<HTMLTextAreaElement>): void {
    if (disabled) {
      return;
    }

    const { inputType } = event.nativeEvent;
    const textarea = event.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    // Snap/expand selection so the browser inserts against whole tokens.
    // Do not preventDefault — paste data is often unavailable on InputEvent.
    if (INSERT_INPUT_TYPES.has(inputType)) {
      snapSelectionForInsert(textarea, value, variables, start, end);
      return;
    }

    if (DELETE_INPUT_TYPES.has(inputType)) {
      handleDeleteBeforeInput(
        event,
        value,
        variables,
        start,
        end,
        inputType,
        replaceRange,
      );
    }
  }

  function handleKeyUp(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      normalizeSelection();
    }
  }

  // Shared typography must match exactly — caret lives in the textarea, chips
  // in the backdrop. Div vs textarea defaults (line-height) otherwise drift.
  const surfaceClassName = cn(
    "min-h-36 w-full min-w-0 rounded-lg border border-input px-2.5 py-2 text-base leading-5 font-normal whitespace-pre-wrap break-words md:text-sm",
    "outline-none transition-colors",
    className,
  );

  return (
    <div className="relative w-full min-w-0">
      <div
        ref={backdropRef}
        aria-hidden="true"
        className={cn(
          surfaceClassName,
          "pointer-events-none absolute inset-0 z-0 overflow-auto text-foreground",
          "border-transparent bg-transparent shadow-none ring-0 focus-visible:ring-0 dark:bg-transparent",
        )}
      >
        <SmsTemplateHighlight value={value} variables={variables} />
      </div>

      <textarea
        ref={textareaRef}
        id={id}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        spellCheck={false}
        onChange={handleChange}
        onBeforeInput={handleBeforeInput}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onSelect={handleSelect}
        onClick={handleClick}
        onScroll={syncBackdropScroll}
        onFocus={() => {
          if (disabled) {
            return;
          }
          onFocus?.();
          normalizeSelection();
        }}
        className={cn(
          surfaceClassName,
          "relative z-10 resize-none overflow-auto bg-transparent caret-foreground selection:bg-fuze-teal/25 dark:bg-input/30",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          isEmpty ? "text-muted-foreground" : "text-transparent",
          disabled && "cursor-not-allowed",
        )}
      />
    </div>
  );
});
