import { timingSafeEqual } from "node:crypto";

// Shared access code so a public URL can't spend the NVIDIA key.
// Unset APP_ACCESS_CODE (e.g. local dev) leaves the API open.
// ponytail: one shared code, no per-user accounts or rate limits; add auth if this goes beyond friends.
export function denied(req) {
  const code = process.env.APP_ACCESS_CODE;
  if (!code) return null;
  const given = Buffer.from(req.headers.get("x-access-code") ?? "");
  const want = Buffer.from(code);
  if (given.length === want.length && timingSafeEqual(given, want)) return null;
  return Response.json({ error: "Enter the access code to use Practice Room.", needsCode: true }, { status: 401 });
}
