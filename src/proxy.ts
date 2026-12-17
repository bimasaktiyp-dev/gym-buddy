import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/session";

// Pengecekan cepat: belum login -> ke /login. Pengecekan penuh tetap di server (lib/auth.ts).
export function proxy(request: NextRequest) {
  const loggedIn = verifyToken(request.cookies.get(SESSION_COOKIE)?.value) !== null;
  const isLogin = request.nextUrl.pathname === "/login";

  if (!loggedIn && !isLogin) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Belum login." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (loggedIn && isLogin) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
