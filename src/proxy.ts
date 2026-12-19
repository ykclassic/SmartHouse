import { auth } from "@/lib/auth/server";

/** Protect owner pages and APIs with Neon Auth; API handlers also enforce verified owner membership. */
export default auth.middleware({ loginUrl: "/auth/sign-in" });

export const config = {
  matcher: ["/owner/:path*", "/api/owner/:path*"],
};
