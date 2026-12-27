import { initTRPC, TRPCError } from "@trpc/server";
import { getSupabaseAdmin } from "./supabase-admin";
import { verifiedAal2, hasAdminAal2 } from "./admin-mfa-server";

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "";
const ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || "";

interface TrpcContext {
  user?: { id: string; role: string; email?: string; adminAal2?: boolean };
  ipAddress?: string;
  userAgent?: string;
  cookie?: string;
}

// NOTE: superjson transformer removed — both client and server use plain JSON.
// This fixes the batch payload format mismatch.
const t = initTRPC.context<TrpcContext>().create({
  // Never expose server file paths or stack traces to storefront clients.
  isDev: false,
  errorFormatter({ shape }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        stack: undefined,
      },
    };
  },
});

export const createRouter = t.router;
export const publicQuery = t.procedure;

// Auth middleware — verifies Supabase token
const requireAuth = t.middleware(async (opts) => {
  if (!opts.ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Login required" });
  }
  return opts.next({ ctx: { ...opts.ctx, user: opts.ctx.user } });
});

// Admin middleware — requires server-verified role AND AAL2
const requireAdmin = t.middleware(async (opts) => {
  if (!opts.ctx.user || opts.ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
  }
  if (!hasAdminAal2(opts.ctx.user)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin MFA required" });
  }
  return opts.next({ ctx: { ...opts.ctx, user: opts.ctx.user } });
});

export const authedQuery = t.procedure.use(requireAuth);
export const adminQuery = authedQuery.use(requireAdmin);

// Verify Supabase token and return user with role
export async function verifySupabaseToken(
  token: string
): Promise<TrpcContext["user"]> {
  try {
    // Step 1: Verify the user's access token with Supabase Auth
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return undefined;

    const authUser = await res.json();
    if (!authUser.id) return undefined;

    // Step 2: Read role using admin client (service role, bypasses RLS)
    // Same approach as meDebug endpoint — unified role resolution
    // The admin client intentionally has no generated database type. Keep the
    // authentication response narrow at this boundary instead of leaking
    // `never` into the tRPC router types.
    const admin = getSupabaseAdmin() as any;

    // Check user_roles first
    const { data: userRole, error: rolesErr } = await admin
      .from('user_roles')
      .select('role, is_active')
      .eq('user_id', authUser.id)
      .maybeSingle();

    let resolvedRole: string;
    if (rolesErr) {
      // A role lookup failure must never restore a stale privileged profile.
      return undefined;
    }
    if (userRole) {
      // An explicit role record is authoritative, including revocation.
      resolvedRole = userRole.is_active === true && userRole.role
        ? userRole.role : "user";
    } else {
      // Fallback: read from profiles
      const { data: profile, error: profileErr } = await admin
        .from('profiles')
        .select('role')
        .eq('id', authUser.id)
        .maybeSingle();
      resolvedRole = (!profileErr && profile?.role) || "user";
    }

    return { id: authUser.id, role: resolvedRole, email: authUser.email, adminAal2: resolvedRole === "admin" && verifiedAal2(token, authUser.id) };
  } catch {
    return undefined;
  }
}

