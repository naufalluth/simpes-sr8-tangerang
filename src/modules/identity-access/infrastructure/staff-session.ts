import { cookies } from "next/headers";
import {
  STAFF_SESSION_COOKIE_NAME,
  verifyStaffSessionToken,
} from "../domain/staff-session-token";

export interface AuthenticatedStaffUser {
  id: string;
  email: string;
}

export const getAuthenticatedStaffUser = async (): Promise<AuthenticatedStaffUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
  const payload = verifyStaffSessionToken(token);
  if (!payload) return null;
  return {
    id: payload.userId,
    email: payload.email,
  };
};
