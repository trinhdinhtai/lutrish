import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/server/auth";

/** The pages for visitors, which someone signed in skips for the app. */
const VISITOR_PAGES = new Set(["/", "/dang-nhap"]);

// The app's pages only check that a session cookie is there; they verify
// the session against the database through requireLearner() or
// requireOperator(). The visitor pages verify it here instead, before
// anything renders, so someone signed in never sees them flash, and an
// expired session still gets them rather than bouncing back to /hoc.
export async function proxy(request: NextRequest) {
  const hasCookie = Boolean(getSessionCookie(request));

  if (VISITOR_PAGES.has(request.nextUrl.pathname)) {
    const signedIn =
      hasCookie && (await auth.api.getSession({ headers: request.headers }));
    return signedIn
      ? NextResponse.redirect(new URL("/hoc", request.url))
      : NextResponse.next();
  }

  if (!hasCookie) {
    return NextResponse.redirect(new URL("/dang-nhap", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dang-nhap", "/hoc/:path*", "/tu-vung/:path*", "/quan-ly/:path*"],
};
