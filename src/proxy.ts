import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Optimistic check on the session cookie only. Pages still verify the
// session against the database through requireLearner() or
// requireOperator().
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/dang-nhap", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/hoc/:path*", "/tu-vung/:path*", "/quan-ly/:path*"],
};
