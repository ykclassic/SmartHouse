import { auth } from "@/lib/auth/server";

/** Owner routes use Neon Auth; display and remote keep separate credentials. */
export default auth.middleware({ loginUrl: "/auth/sign-in" });

export const config = {
  matcher: ["/owner/:path*", "/api/owner/:path*"],
};
