type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  [key: string]: unknown;
}

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: LogContext;
  error?: Record<string, unknown>;
}

function serializeError(error: unknown): Record<string, unknown> | undefined {
  if (error === undefined || error === null) {
    return undefined;
  }

  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }

  return { value: error };
}

function writeLog(
  level: LogLevel,
  message: string,
  options?: { context?: LogContext; error?: unknown },
): void {
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  const entry: LogEntry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(options?.context ? { context: options.context } : {}),
    ...(options?.error === undefined
      ? {}
      : { error: serializeError(options.error) }),
  };

  const output = JSON.stringify(entry);

  if (level === "error" || level === "warn") {
    console.error(output);
  } else {
    console.log(output);
  }
}

export const logger = {
  debug: (
    message: string,
    options?: { context?: LogContext; error?: unknown },
  ): void => writeLog("debug", message, options),

  info: (
    message: string,
    options?: { context?: LogContext; error?: unknown },
  ): void => writeLog("info", message, options),

  warn: (
    message: string,
    options?: { context?: LogContext; error?: unknown },
  ): void => writeLog("warn", message, options),

  error: (
    message: string,
    options?: { context?: LogContext; error?: unknown },
  ): void => writeLog("error", message, options),
};
