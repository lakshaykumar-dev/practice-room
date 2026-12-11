import { denied } from "@/lib/access";

export const dynamic = "force-dynamic";

// 401 without a valid code; otherwise says whether a code is required at all,
// so the page only offers "Sign out" when there is something to sign out of.
export function GET(req) {
  return denied(req) ?? Response.json({ required: !!process.env.APP_ACCESS_CODE });
}
