"use client";

import { useUser } from "@/demo/clerk";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InviteExpiredError } from "@/lib/account-status";
import { getErrorMessage, toError } from "@/lib/error-handler";
import { useUserStore } from "@/store/useUserStore";

const MIN_PASSWORD_LENGTH = 8;

function hasRequiredPasswordCharacters(value: string): boolean {
  let hasLowercase = false;
  let hasUppercase = false;
  let hasNumber = false;

  for (const character of value) {
    hasLowercase ||= character >= "a" && character <= "z";
    hasUppercase ||= character >= "A" && character <= "Z";
    hasNumber ||= character >= "0" && character <= "9";

    if (hasLowercase && hasUppercase && hasNumber) {
      return true;
    }
  }

  return false;
}

interface PasswordVisibilityButtonProps {
  readonly isVisible: boolean;
  readonly onToggle: () => void;
}

function PasswordVisibilityButton({
  isVisible,
  onToggle,
}: PasswordVisibilityButtonProps): React.JSX.Element {
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <button
      type="button"
      aria-label={isVisible ? "Hide password" : "Show password"}
      onClick={onToggle}
      className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground"
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

function validateNewPassword(value: string): string | null {
  if (value.length < MIN_PASSWORD_LENGTH) {
    return "Password must be at least 8 characters";
  }

  if (!hasRequiredPasswordCharacters(value)) {
    return "Password must contain at least one uppercase letter, one lowercase letter, and one number";
  }

  return null;
}

function validateConfirmPassword(
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (confirmPassword.length === 0) {
    return "Please confirm your password";
  }

  if (confirmPassword !== newPassword) {
    return "Passwords must match";
  }

  return null;
}

export default function PasswordForm(): React.JSX.Element {
  const router = useRouter();
  const { user } = useUser();
  const profileId = useUserStore((state) => state.profile.id);
  const isUpdatingPassword = useUserStore((state) => state.isUpdatingPassword);
  const updatePassword = useUserStore((state) => state.updatePassword);

  const userId = profileId ?? user?.id ?? null;

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<
    string | null
  >(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit(
    event: React.SyntheticEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setSubmitError(null);

    const nextNewError = validateNewPassword(newPassword);
    const nextConfirmError = validateConfirmPassword(
      newPassword,
      confirmPassword,
    );

    setNewPasswordError(nextNewError);
    setConfirmPasswordError(nextConfirmError);

    if (nextNewError !== null || nextConfirmError !== null) {
      return;
    }

    if (userId === null) {
      setSubmitError("Your session is not ready yet. Please try again.");
      return;
    }

    try {
      await updatePassword({
        id: userId,
        newPassword,
      });
      // Backend cleared mustUpdatePassword — refresh Clerk session before
      // hitting the dashboard layout guard again.
      await user?.reload();
      setNewPassword("");
      setConfirmPassword("");
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      if (
        error instanceof InviteExpiredError ||
        (error instanceof Error && error.name === "InviteExpiredError")
      ) {
        return;
      }

      const normalized = toError(error as Error, "Failed to update password");
      setSubmitError(
        getErrorMessage(normalized, "Failed to update password"),
      );
    }
  }

  return (
    <form
      className="flex flex-col"
      onSubmit={(event) => {
        handleSubmit(event).catch(() => undefined);
      }}
    >
      <Field
        className="gap-2.5"
        data-invalid={newPasswordError !== null || undefined}
      >
        <FieldLabel className="text-sm font-semibold" htmlFor="newPassword">
          New password
        </FieldLabel>
        <div className="relative">
          <Input
            id="newPassword"
            name="newPassword"
            type={showNewPassword ? "text" : "password"}
            autoComplete="new-password"
            value={newPassword}
            disabled={isUpdatingPassword}
            aria-invalid={newPasswordError !== null || undefined}
            placeholder="Enter your new password"
            className="h-11 bg-background px-3 pr-11"
            onChange={(event) => {
              setNewPassword(event.target.value);
              setNewPasswordError(null);
              setSubmitError(null);
            }}
          />
          <PasswordVisibilityButton
            isVisible={showNewPassword}
            onToggle={() => setShowNewPassword((visible) => !visible)}
          />
        </div>
        {newPasswordError === null ? null : (
          <FieldError>{newPasswordError}</FieldError>
        )}
      </Field>

      <Field
        className="mt-6 gap-2.5"
        data-invalid={confirmPasswordError !== null || undefined}
      >
        <FieldLabel className="text-sm font-semibold" htmlFor="confirmPassword">
          Confirm new password
        </FieldLabel>
        <div className="relative">
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            disabled={isUpdatingPassword}
            aria-invalid={confirmPasswordError !== null || undefined}
            placeholder="Re-enter your new password"
            className="h-11 bg-background px-3 pr-11"
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setConfirmPasswordError(null);
              setSubmitError(null);
            }}
          />
          <PasswordVisibilityButton
            isVisible={showConfirmPassword}
            onToggle={() => setShowConfirmPassword((visible) => !visible)}
          />
        </div>
        {confirmPasswordError === null ? null : (
          <FieldError>{confirmPasswordError}</FieldError>
        )}
      </Field>

      {submitError === null ? null : (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={isUpdatingPassword || userId === null}
        className="mt-6 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-fuze-teal px-4 text-sm font-semibold text-white shadow-sm outline-none transition-[box-shadow,filter,transform] hover:-translate-y-px hover:shadow-md hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-sm disabled:hover:brightness-100"
      >
        {isUpdatingPassword ? "Updating…" : "Set password"}
        {isUpdatingPassword ? null : (
          <ArrowRight aria-hidden className="size-4" />
        )}
      </button>

      <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
        <ShieldCheck aria-hidden className="size-4 text-teal-deep" />
        Your password is securely encrypted.
      </p>
    </form>
  );
}
