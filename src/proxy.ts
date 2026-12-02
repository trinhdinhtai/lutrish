import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Optimistic check on the session cookie only. Pages still verify the
// session against the database through requireLearner() or
// requireOperator().
export function proxy(request: NextRequest) {
  const signedIn = Boolean(getSessionCookie(request));

  // The landing page is for visitors: someone signed in goes to the app.
  // A stale cookie lands on /hoc, which sends them to sign in; /dang-nhap
  // is left alone so that path can't loop back here.
  if (request.nextUrl.pathname === "/") {
    return signedIn
      ? NextResponse.redirect(new URL("/hoc", request.url))
      : NextResponse.next();
  }

  if (!signedIn) {
    return NextResponse.redirect(new URL("/dang-nhap", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/hoc/:path*", "/tu-vung/:path*", "/quan-ly/:path*"],
};
