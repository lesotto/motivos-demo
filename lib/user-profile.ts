import type { Rooftop } from "@/lib/rooftops";
import type { UserRole } from "@/lib/users";

export interface UserProfile {
  id: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  email: string | null;
  role: UserRole;
  rooftop: Rooftop | null;
}
