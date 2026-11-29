import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { checkoutTokenSchema } from "@/features/checkout/checkout-gateway";
import { appOrigin } from "@/lib/server/auth-backend";
import { checkoutReturnCookie } from "@/lib/server/checkout-card-security";

export async function GET(request: NextRequest) {
  const attempt = z.uuidv4().safeParse(request.nextUrl.searchParams.get("tentativa"));
  const cookie = attempt.success ? checkoutReturnCookie(attempt.data) : null;
  const link = checkoutTokenSchema.safeParse(cookie ? request.cookies.get(cookie)?.value : undefined);
  const url = new URL("/checkout", appOrigin(request.url, request.headers.get("host")));
  if (link.success) url.hash = link.data;
  else url.searchParams.set("retorno", "1");
  const response = NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  if (cookie) response.cookies.set(cookie, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
