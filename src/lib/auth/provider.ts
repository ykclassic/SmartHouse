import "server-only";
import type { AuthenticationProvider } from "./principal";
import { principalFromNeonAuthUser } from "./principal";
import { readNeonAuthConfig } from "./config";
import { auth } from "./server";

/** Verified Neon Auth identity; does not automatically grant a house role. */
const neonAuthProvider: AuthenticationProvider = {
  async authenticate(_request: Request) {
    try {
      const { data, error } = await auth.getSession();
      if (error || !data?.user) return null;
      return principalFromNeonAuthUser(data.user.id, readNeonAuthConfig().issuer);
    } catch {
      // Authentication infrastructure failures must fail closed.
      return null;
    }
  },
};

export function getAuthenticationProvider(): AuthenticationProvider {
  return neonAuthProvider;
}
