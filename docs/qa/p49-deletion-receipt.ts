// QA reference only: no network, credentials or live processor adapters.
// Inputs must come from a verified rights request and authoritative processor inventory.
type Target = { tenant: string; subject: string; processor: string; legalHold: boolean; financeRequired: boolean };
type Proof = { tenant: string; subject: string; processor: string; request: string; evidence: string; result: 'deleted'|'absent'|'retained' };
type Request = { id:string; tenant:string; subject:string; verified:boolean; approved:boolean; inventoryComplete:boolean };
export function assessDeletion(request: Request, targets: Target[], receipts: Proof[], restoreFence: boolean) {
  if (!request.id || !request.tenant || !request.subject || !request.verified || !request.approved ||
      !request.inventoryComplete || !targets.length ||
      targets.some(t=>t.tenant!==request.tenant || t.subject!==request.subject || !t.processor) ||
      new Set(targets.map(t=>t.processor)).size!==targets.length) return {state:'blocked',pending:[],retained:[]};
  const pending: string[] = [], retained: string[] = [];
  for (const t of targets) {
    const proofs = receipts.filter(r=>r.request===request.id && r.tenant===request.tenant &&
      r.subject===request.subject && r.processor===t.processor && !!r.evidence.trim());
    const required = t.legalHold || t.financeRequired;
    if (required) retained.push(t.processor);
    if (proofs.length!==1 || (required ? proofs[0].result!=='retained' : !['deleted','absent'].includes(proofs[0].result))) pending.push(t.processor);
  }
  if (!restoreFence) pending.push('restore-fence');
  return {state:pending.length?'pending':retained.length?'complete-with-documented-exceptions':'complete',pending,retained};
}
