import { NextResponse, type NextRequest } from "next/server";

// Lightweight gate: the session itself is validated against the database in the
// app layout. This only bounces visitors without a session cookie to /login.
const PROTECTED = ["/dashboard", "/cards", "/explore", "/points", "/tools", "/credit", "/bank-bonuses", "/referrals", "/settings"];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isProtected && !request.cookies.get("st_session")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
