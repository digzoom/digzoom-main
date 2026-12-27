// UI-only admission decision. Server ACL/RLS must independently enforce AAL2.
export type AdminMfaDecision =
  | { state: 'allow' }
  | { state: 'challenge'; factorId: string }
  | { state: 'enroll_required' }
  | { state: 'denied' };
export interface GateSession { userId: string; token: string }
export interface AdminMfaPort {
  validateUser(token: string): Promise<string | null>;
  assurance(token: string): Promise<string | null>;
  verifiedTotp(): Promise<{id: string; status: string}[]>;
  current(): Promise<GateSession | null>;
  verify(factorId: string, code: string): Promise<boolean>;
}
const denied: AdminMfaDecision = { state: 'denied' };
function matches(actual: GateSession | null, expected: GateSession) {
  return !!actual && actual.userId === expected.userId && actual.token === expected.token;
}
export async function assessAdminMfa(port: AdminMfaPort, expected: GateSession): Promise<AdminMfaDecision> {
  if (!expected.userId || !expected.token) return denied;
  try {
    if (!matches(await port.current(), expected)) return denied;
    if (await port.validateUser(expected.token) !== expected.userId) return denied;
    const level = await port.assurance(expected.token);
    if (level === 'aal2') return matches(await port.current(), expected) ? {state:'allow'} : denied;
    if (level !== 'aal1') return denied;
    if (!matches(await port.current(), expected)) return denied;
    const factor = (await port.verifiedTotp()).find(f=>f.status==='verified'&&!!f.id);
    if (!matches(await port.current(), expected)) return denied;
    return factor ? {state:'challenge',factorId:factor.id} : {state:'enroll_required'};
  } catch { return denied; }
}
export async function verifyAdminMfa(port: AdminMfaPort, expected: GateSession, decision: AdminMfaDecision, code: string): Promise<boolean> {
  if (decision.state !== 'challenge' || !/^\d{6}$/.test(code)) return false;
  try {
    if (!matches(await port.current(),expected)) return false;
    return await port.verify(decision.factorId,code);
  } catch { return false; }
}
