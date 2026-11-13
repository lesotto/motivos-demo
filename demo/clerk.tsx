"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  DEMO_IDENTITIES,
  DEMO_ROLE_COOKIE,
  parseDemoRole,
  toClerkLikeUser,
  type DemoRole,
} from "@/demo/demo-user";

function readRoleCookie(): DemoRole {
  if (typeof document === "undefined") return "client-admin";
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${DEMO_ROLE_COOKIE}=([^;]*)`),
  );
  return parseDemoRole(match ? decodeURIComponent(match[1]) : null);
}

export function setDemoRole(role: DemoRole): void {
  document.cookie = `${DEMO_ROLE_COOKIE}=${role}; path=/; max-age=2592000; samesite=lax`;
}

interface DemoAuthContextValue {
  role: DemoRole;
  isLoaded: boolean;
  profileOpen: boolean;
  setProfileOpen: (open: boolean) => void;
}

const DemoAuthContext = createContext<DemoAuthContextValue>({
  role: "client-admin",
  isLoaded: false,
  profileOpen: false,
  setProfileOpen: () => undefined,
});

const ROLE_COPY: Record<DemoRole, { label: string; detail: string }> = {
  "client-admin": {
    label: "Client admin",
    detail: "All stores. Configuration, users and audit log.",
  },
  operator: {
    label: "Operator",
    detail: "One store (Summit Honda). Works the lead queue.",
  },
  viewer: {
    label: "Viewer",
    detail: "One store (Summit Honda). Read-only dashboards.",
  },
};

function DemoProfileDialog(): React.JSX.Element | null {
  const { role, profileOpen, setProfileOpen } = useContext(DemoAuthContext);
  if (!profileOpen) return null;
  const identity = DEMO_IDENTITIES[role];
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      onClick={() => setProfileOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Demo account"
        className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">Demo account</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as {identity.firstName} {identity.lastName} ·{" "}
          {identity.email}
        </p>
        <p className="mt-4 text-sm font-medium">View the app as</p>
        <div className="mt-2 space-y-2">
          {(Object.keys(ROLE_COPY) as DemoRole[]).map((r) => (
            <button
              key={r}
              type="button"
              data-testid={`button-role-${r}`}
              onClick={() => {
                setDemoRole(r);
                window.location.assign("/dashboard");
              }}
              className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted ${
                r === role ? "border-fuze-teal bg-fuze-teal/5" : "border-border"
              }`}
            >
              <span className="font-medium">{ROLE_COPY[r].label}</span>
              <span className="block text-xs text-muted-foreground">
                {ROLE_COPY[r].detail}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setProfileOpen(false)}
            className="rounded-md px-3 py-1.5 text-sm hover:bg-muted"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function ClerkProvider({
  children,
}: {
  children: ReactNode;
  appearance?: unknown;
}): React.JSX.Element {
  const [role, setRole] = useState<DemoRole>("client-admin");
  const [isLoaded, setIsLoaded] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    setRole(readRoleCookie());
    setIsLoaded(true);
  }, []);

  const value = useMemo(
    () => ({ role, isLoaded, profileOpen, setProfileOpen }),
    [role, isLoaded, profileOpen],
  );

  return (
    <DemoAuthContext.Provider value={value}>
      {children}
      <DemoProfileDialog />
    </DemoAuthContext.Provider>
  );
}

const userCache = new Map<DemoRole, ReturnType<typeof toClerkLikeUser>>();
function userFor(role: DemoRole) {
  let u = userCache.get(role);
  if (!u) {
    u = toClerkLikeUser(DEMO_IDENTITIES[role]);
    userCache.set(role, u);
  }
  return u;
}

export function useUser() {
  const { role, isLoaded } = useContext(DemoAuthContext);
  return {
    isLoaded,
    isSignedIn: isLoaded,
    user: isLoaded ? userFor(role) : null,
  };
}

const getToken = async (): Promise<string> => "demo-token";

export function useAuth() {
  const { role, isLoaded } = useContext(DemoAuthContext);
  return {
    isLoaded,
    isSignedIn: isLoaded,
    userId: isLoaded ? DEMO_IDENTITIES[role].id : null,
    getToken,
  };
}

export function useClerk() {
  const { setProfileOpen } = useContext(DemoAuthContext);
  const openUserProfile = useCallback(() => setProfileOpen(true), [setProfileOpen]);
  const signOut = useCallback(async (opts?: { redirectUrl?: string }) => {
    window.location.assign(opts?.redirectUrl ?? "/sign-in");
  }, []);
  return { openUserProfile, signOut };
}

/** Sign-in card styled after the production one. Every path enters the demo. */
export function SignIn(_props: Record<string, unknown>): React.JSX.Element {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const enter = (): void => {
    setDemoRole("client-admin");
    router.push("/dashboard");
  };
  return (
    <div className="w-full rounded-xl border border-border bg-background p-8 shadow-sm">
      <div className="text-center">
        <h1 className="text-lg font-semibold">Sign in to MotivOS</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back! Please sign in to continue
        </p>
      </div>
      <button
        type="button"
        data-testid="button-microsoft"
        onClick={enter}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted"
      >
        <svg width="16" height="16" viewBox="0 0 21 21" aria-hidden>
          <rect x="1" y="1" width="9" height="9" fill="#f25022" />
          <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
          <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
          <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
        </svg>
        Continue with Microsoft
      </button>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enter();
        }}
      >
        <label htmlFor="demo-email" className="text-sm font-medium">
          Email address
        </label>
        <input
          id="demo-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email address"
          className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-fuze-teal"
        />
        <button
          type="submit"
          className="mt-4 w-full rounded-md bg-fuze-teal px-3 py-2 text-sm font-semibold text-[#0B1220] hover:opacity-90"
        >
          Continue
        </button>
      </form>
      <button
        type="button"
        data-testid="button-demo"
        onClick={enter}
        className="mt-4 w-full text-center text-sm font-medium text-teal-deep hover:underline"
      >
        Enter demo workspace without signing in
      </button>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Demo build · synthetic data · no dealer systems connected
      </p>
    </div>
  );
}
