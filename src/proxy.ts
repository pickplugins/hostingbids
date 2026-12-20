import { NextResponse, type NextRequest } from "next/server";
import { toCategory } from "@/lib/pricing";

/*
 * Types used to live at /hosting?type=vps; they are now at /hosting/vps. This is here rather than in
 * next.config's redirects because those would carry ?type= over to the new address.
 */
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const category = toCategory(url.searchParams.get("type"));
  if (!category) return NextResponse.next();
  url.pathname = `/hosting/${category}`;
  url.searchParams.delete("type");
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: [{ source: "/hosting", has: [{ type: "query", key: "type" }] }],
};
