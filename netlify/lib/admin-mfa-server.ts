// SERVER ONLY. Decode the exact bearer JWT only AFTER Supabase Auth has
// accepted it and returned the matching user. Never trust client claims alone.
export function verifiedAal2(token: string, validatedUserId: string, now = Date.now()): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || parts.some(p => !p || !/^[A-Za-z0-9_-]+$/.test(p))) return false;
    const claim = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof validatedUserId === "string" && validatedUserId.length > 0 &&
      claim.sub === validatedUserId && claim.role === "authenticated" &&
      claim.aal === "aal2" && typeof claim.session_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(claim.session_id) &&
      Number.isSafeInteger(claim.exp) && claim.exp > Math.floor(now / 1000);
  } catch { return false; }
}
export function hasAdminAal2(user?: { role: string; adminAal2?: boolean } | null): boolean {
  return user?.role === "admin" && user.adminAal2 === true;
}

