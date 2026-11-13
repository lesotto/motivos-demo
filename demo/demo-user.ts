/** Demo identities. No real accounts — this build has no sign-in service. */
export type DemoRole = "client-admin" | "operator" | "viewer";

export const DEMO_ROLE_COOKIE = "motivos_demo_role";

export interface DemoIdentity {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  role: DemoRole;
  rooftop: string | null;
}

export const DEMO_IDENTITIES: Record<DemoRole, DemoIdentity> = {
  "client-admin": {
    id: "user_demo_admin",
    firstName: "Jordan",
    lastName: "Avery",
    username: "jordan.avery",
    email: "jordan.avery@summitauto.example",
    role: "client-admin",
    rooftop: null,
  },
  operator: {
    id: "user_demo_operator",
    firstName: "Priya",
    lastName: "Shah",
    username: "priya.shah",
    email: "priya.shah@summitauto.example",
    role: "operator",
    rooftop: "SUMMIT_HONDA",
  },
  viewer: {
    id: "user_demo_viewer",
    firstName: "Marcus",
    lastName: "Lee",
    username: "marcus.lee",
    email: "marcus.lee@summitauto.example",
    role: "viewer",
    rooftop: "SUMMIT_HONDA",
  },
};

export function parseDemoRole(value: string | undefined | null): DemoRole {
  return value === "operator" || value === "viewer" ? value : "client-admin";
}

export function toClerkLikeUser(identity: DemoIdentity) {
  return {
    id: identity.id,
    firstName: identity.firstName,
    lastName: identity.lastName,
    username: identity.username,
    fullName: `${identity.firstName} ${identity.lastName}`,
    primaryEmailAddress: { emailAddress: identity.email },
    emailAddresses: [{ emailAddress: identity.email }],
    imageUrl: "",
    publicMetadata: {
      role: identity.role,
      rooftop: identity.rooftop,
      status: "active",
      mustUpdatePassword: false,
    } as Record<string, unknown>,
    reload: async (): Promise<void> => undefined,
  };
}
