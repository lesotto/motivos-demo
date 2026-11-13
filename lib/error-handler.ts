import {
  InactiveUserError,
  InviteExpiredError,
  INVITE_EXPIRED_MESSAGE,
  USER_INACTIVE_MESSAGE,
} from "@/lib/account-status";
import { logger } from "@/lib/logger";
import { toast } from "@/store/useToastStore";

export function toError(error: Error | string, fallbackMessage: string): Error {
  if (typeof error === "string") {
    return new Error(error.length > 0 ? error : fallbackMessage);
  }

  return error.message.length > 0 ? error : new Error(fallbackMessage);
}

export function getErrorMessage(error: Error, fallbackMessage: string): string {
  return error.message.length > 0 ? error.message : fallbackMessage;
}

export function handleApiError(error: Error, fallbackMessage: string): void {
  if (
    error instanceof InactiveUserError ||
    error.name === "InactiveUserError" ||
    error instanceof InviteExpiredError ||
    error.name === "InviteExpiredError"
  ) {
    return;
  }

  const message = getErrorMessage(error, fallbackMessage);
  if (
    message === USER_INACTIVE_MESSAGE ||
    message === INVITE_EXPIRED_MESSAGE
  ) {
    return;
  }

  logger.error(message, { error });
  toast.error(message);
}

export function handleApiSuccess(message: string): void {
  logger.info(message);
  toast.success(message);
}
