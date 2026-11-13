const token = {
  teal: "var(--color-fuze-teal)",
  tealDeep: "var(--color-teal-deep)",
  ink: "var(--foreground)",
  body: "var(--muted-foreground)",
  muted: "var(--muted-foreground)",
  border: "var(--border)",
  canvas: "var(--secondary)",
  surface: "var(--card)",
  danger: "var(--destructive)",
  radius: "var(--radius)",
  radiusXl: "var(--radius-xl)",
  focusRing: "color-mix(in srgb, var(--color-fuze-teal) 15%, transparent)",
  cardShadow:
    "0 1px 2px color-mix(in srgb, var(--foreground) 4%, transparent), 0 1px 3px color-mix(in srgb, var(--foreground) 6%, transparent)",
} as const;

const inputFocus = {
  borderColor: token.teal,
  boxShadow: `0 0 0 2px ${token.focusRing}`,
};

export const clerkAppearance = {
  theme: "simple",
  variables: {
    colorPrimary: token.teal,
    colorPrimaryForeground: token.surface,
    colorDanger: token.danger,
    colorSuccess: "#16A34A",
    colorWarning: "#D97706",
    colorForeground: token.ink,
    colorMutedForeground: token.muted,
    colorMuted: token.canvas,
    colorBackground: token.surface,
    colorInput: token.surface,
    colorInputForeground: token.ink,
    colorBorder: token.border,
    colorNeutral: token.body,
    colorRing: token.focusRing,
    fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
    fontFamilyMono: "var(--font-geist-mono), ui-monospace, monospace",
    fontSize: "0.875rem",
    fontWeight: {
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    borderRadius: token.radius,
    spacing: "1rem",
  },
  options: {
    logoPlacement: "none",
    socialButtonsVariant: "blockButton",
  },
  elements: {
    cardBox: {
      boxShadow: "none",
    },
    card: {
      backgroundColor: token.surface,
      borderRadius: token.radiusXl,
      border: `1px solid ${token.border}`,
      boxShadow: token.cardShadow,
    },
    header: {
      gap: "0.375rem",
    },
    headerTitle: {
      fontSize: "1rem",
      fontWeight: 700,
      color: token.ink,
      letterSpacing: "-0.01em",
    },
    headerSubtitle: {
      fontSize: "0.875rem",
      fontWeight: 400,
      color: token.body,
    },
    socialButtonsBlockButton: {
      backgroundColor: token.surface,
      border: `1px solid ${token.border}`,
      borderRadius: token.radius,
      boxShadow: "none",
      color: token.ink,
      fontSize: "0.8125rem",
      fontWeight: 600,
      "&:hover": {
        backgroundColor: token.canvas,
        borderColor: token.border,
      },
    },
    socialButtonsBlockButtonText: {
      fontWeight: 600,
    },
    dividerRow: {
      marginBlock: "1.25rem",
    },
    dividerLine: {
      backgroundColor: token.border,
    },
    dividerText: {
      color: token.muted,
      fontSize: "0.8125rem",
      fontWeight: 500,
    },
    formFieldLabel: {
      color: token.body,
      fontSize: "0.8125rem",
      fontWeight: 600,
    },
    formFieldInput: {
      backgroundColor: token.surface,
      borderColor: token.border,
      borderRadius: token.radius,
      color: token.ink,
      fontSize: "0.875rem",
      "&:hover": {
        borderColor: token.muted,
      },
      "&:focus": inputFocus,
    },
    formFieldInputShowPasswordButton: {
      color: token.muted,
      "&:hover": {
        color: token.body,
      },
    },
    formFieldErrorText: {
      color: token.danger,
      fontSize: "0.8125rem",
    },
    formButtonPrimary: {
      backgroundColor: token.teal,
      borderRadius: token.radius,
      fontSize: "0.875rem",
      fontWeight: 600,
      boxShadow: "none",
      "&:hover": {
        backgroundColor: token.tealDeep,
      },
      "&:focus": inputFocus,
    },
    formButtonReset: {
      color: token.body,
      fontSize: "0.875rem",
      fontWeight: 500,
      "&:hover": {
        color: token.ink,
      },
    },
    footer: {
      gap: "0.5rem",
    },
    footerActionText: {
      color: token.body,
      fontSize: "0.875rem",
    },
    footerActionLink: {
      color: token.tealDeep,
      fontSize: "0.875rem",
      fontWeight: 600,
      "&:hover": {
        color: token.teal,
      },
    },
    identityPreviewEditButton: {
      color: token.tealDeep,
      "&:hover": {
        color: token.teal,
      },
    },
    identityPreviewText: {
      color: token.ink,
      fontWeight: 600,
    },
    identityPreviewSecondaryIdentifier: {
      color: token.muted,
    },
    otpCodeFieldInput: {
      borderColor: token.border,
      borderRadius: token.radius,
      "&:focus": inputFocus,
    },
    alternativeMethodsBlockButton: {
      backgroundColor: token.surface,
      border: `1px solid ${token.border}`,
      borderRadius: token.radius,
      color: token.ink,
      fontWeight: 600,
      "&:hover": {
        backgroundColor: token.canvas,
      },
    },
    formResendCodeLink: {
      color: token.tealDeep,
      fontWeight: 600,
      "&:hover": {
        color: token.teal,
      },
    },
  },
} as const;
