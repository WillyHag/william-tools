import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { gamePreviewEnabled } from "./features/games/config/release";

// Reject demo requests before a streamed game layout can send HTTP 200.
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (!gamePreviewEnabled(process.env) && (pathname.endsWith("-demo") || searchParams.has("demo"))) {
    return new NextResponse("Siden finnes ikke", {
      status: 404, headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-store" },
    });
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/spill/feiring-demo", "/spill/progresjon-demo", "/spill/daglig-demo",
    "/spill/land-for-land/mestring", "/spill/land-for-land/oving",
  ],
};
