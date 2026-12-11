import { denied } from "@/lib/access";

export const dynamic = "force-dynamic";

// 204 when the request may use the app (right code, or no code configured), 401 otherwise.
export function GET(req) {
  return denied(req) ?? new Response(null, { status: 204 });
}
