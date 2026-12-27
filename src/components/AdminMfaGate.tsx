import { useEffect, useState, type ReactNode, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { assessAdminMfa, verifyAdminMfa, type AdminMfaPort, type AdminMfaDecision } from '@/lib/admin-mfa-gate';

const port: AdminMfaPort = {
  async validateUser(token) {
    const {data,error}=await supabase.auth.getUser(token);
    return error ? null : data.user?.id ?? null;
  },
  async assurance(token) {
    const {data,error}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel(token);
    return error ? null : data?.currentLevel ?? null;
  },
  async verifiedTotp() {
    const {data,error}=await supabase.auth.mfa.listFactors();
    if(error) throw new Error('MFA factors unavailable');
    return (data?.totp ?? []).map(f=>({id:f.id,status:f.status}));
  },
  async current() {
    const {data,error}=await supabase.auth.getSession();
    return error||!data.session ? null : {userId:data.session.user.id,token:data.session.access_token};
  },
  async verify(factorId,code) {
    const {error}=await supabase.auth.mfa.challengeAndVerify({factorId,code});
    return !error;
  }
};

export default function AdminMfaGate({userId,token,children}:{userId:string;token:string;children:ReactNode}) {
  const [result,setResult]=useState<{userId:string;token:string;decision:AdminMfaDecision}|null>(null);
  const [code,setCode]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [nonce,recheck]=useState(0);
  useEffect(()=>{
    let active=true;
    setCode(''); setBusy(false); setMessage(''); setResult(null);
    void assessAdminMfa(port,{userId,token}).then(decision=>{
      if(active) setResult({userId,token,decision});
    });
    return ()=>{active=false;};
  },[userId,token,nonce]);
  const decision=result?.token===token&&result?.userId===userId?result.decision:null;
  if(decision?.state==='allow') return <>{children}</>;
  const submit=async(e:FormEvent)=>{
    e.preventDefault();
    if(!decision || busy) return;
    setBusy(true);setMessage('');
    const submittedCode=code;setCode('');
    const ok=await verifyAdminMfa(port,{userId,token},decision,submittedCode);
    if(ok) recheck(n=>n+1); // The new SDK session must independently pass AAL2 assessment.
    else {setMessage('تعذر التحقق. حاول مجدداً.');setBusy(false);}
  };
  return <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4" dir="rtl">
    <div className="w-full max-w-md bg-[#151520] rounded-2xl border border-white/10 p-8 text-white">
      <h1 className="text-xl font-bold mb-3">التحقق الثنائي للإدارة</h1>
      {!decision ? <p role="status">جارٍ التحقق من الجلسة…</p> : decision.state==='challenge' ? (
        <form onSubmit={submit} className="space-y-4">
          <label htmlFor="admin-mfa-code" className="block text-sm">أدخل الرمز من تطبيق المصادقة</label>
          <input id="admin-mfa-code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} className="w-full rounded-xl bg-white/5 border border-white/10 p-3" dir="ltr" />
          <button disabled={busy||code.length!==6} className="w-full rounded-xl bg-blue-600 p-3 disabled:opacity-50">تحقق</button>
          {message&&<p role="alert" className="text-red-300">{message}</p>}
        </form>
      ) : <>
        <p role="alert" className="text-gray-300">{decision.state==='enroll_required'?'يلزم تسجيل عامل مصادقة TOTP معتمد قبل دخول الإدارة. تواصل مع مسؤول الأمان.':'تعذر إثبات صلاحية الجلسة. لم يُسمح بالدخول.'}</p>
        <button className="mt-4 rounded-xl border border-white/10 p-3" onClick={()=>recheck(n=>n+1)}>إعادة التحقق</button>
      </>}
    </div>
  </div>;
}
