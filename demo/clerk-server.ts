import { cookies } from "next/headers";

import {
  DEMO_IDENTITIES,
  DEMO_ROLE_COOKIE,
  parseDemoRole,
  toClerkLikeUser,
} from "@/demo/demo-user";

/** Server stand-in for the sign-in service: always the selected demo identity. */
export async function currentUser() {
  const store = await cookies();
  const role = parseDemoRole(store.get(DEMO_ROLE_COOKIE)?.value);
  return toClerkLikeUser(DEMO_IDENTITIES[role]);
}

export async function auth() {
  const user = await currentUser();
  return {
    userId: user.id,
    getToken: async (): Promise<string> => "demo-token",
  };
}
