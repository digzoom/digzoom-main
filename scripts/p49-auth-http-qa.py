import json, os, urllib.request, urllib.error, base64, hashlib,hmac,struct,time,email.utils,sys
base='https://wekwqdwbjacyyxypware.supabase.co'
key=os.environ['QA_API_KEY']; pwd=os.environ['QA_PASSWORD']
email_addr='p49-mfa-20261227@example.invalid'; uid='43b47591-2909-41c5-bb04-e714f0804e19'
fixture='/rest/v1/p49qa_http_20261227?select=id,marker&order=id'
checks=[]; token=None
def call(path,method='GET',body=None,tok=None):
    h={'apikey':key,'Content-Type':'application/json'}
    if tok: h['Authorization']='Bearer '+tok
    req=urllib.request.Request(base+path, data=None if body is None else json.dumps(body).encode(),headers=h,method=method)
    try:
        with urllib.request.urlopen(req,timeout=15) as r:
            raw=r.read(); return r.status, json.loads(raw) if raw else None,r.headers.get('Date')
    except urllib.error.HTTPError as e:
        raw=e.read()
        try: obj=json.loads(raw)
        except: obj={}
        return e.code,obj,e.headers.get('Date')
def claim(t):
    x=t.split('.')[1]; return json.loads(base64.urlsafe_b64decode(x+'='*(-len(x)%4)))
def test(name, condition, status):
    print(json.dumps({'check':name,'pass':bool(condition),'http':status}),flush=True)
    if not condition: raise RuntimeError(name)
    checks.append(name)
try:
    s,d,_=call(fixture); test('anon denied',s in (401,403),s)
    s,d,_=call('/auth/v1/token?grant_type=password','POST',{'email':email_addr,'password':pwd})
    token=d.get('access_token') if isinstance(d,dict) else None
    test('real password login AAL1',s==200 and token and claim(token).get('sub')==uid and claim(token).get('aal')=='aal1',s)
    s,d,_=call(fixture,tok=token); test('PostgREST AAL1 no data',s==200 and d==[],s)
    s,d,_=call('/auth/v1/factors','POST',{'factor_type':'totp','friendly_name':'P49 disposable QA'},token)
    factor=d.get('id') if isinstance(d,dict) else None; secret=(d.get('totp') or {}).get('secret') if isinstance(d,dict) else None
    test('real TOTP enrollment',s in (200,201) and factor and secret,s)
    s,d,date=call('/auth/v1/factors/'+factor+'/challenge','POST',{},token)
    challenge=d.get('id') if isinstance(d,dict) else None
    test('real TOTP challenge',s==200 and challenge,s)
    ts=time.time()
    if date:
        dt=emailmod=None
        try: ts=email.utils.parsedate_to_datetime(date).timestamp()
        except: pass
    raw=base64.b32decode(secret.upper()+'='*(-len(secret)%8)); digest=hmac.new(raw,struct.pack('>Q',int(ts)//30),hashlib.sha1).digest()
    off=digest[-1]&15; code=str((struct.unpack('>I',digest[off:off+4])[0]&0x7fffffff)%1000000).zfill(6)
    s,d,_=call('/auth/v1/factors/'+factor+'/verify','POST',{'challenge_id':challenge,'code':code},token)
    new=d.get('access_token') if isinstance(d,dict) else None
    test('verified MFA AAL2',s==200 and new and claim(new).get('sub')==uid and claim(new).get('aal')=='aal2',s)
    token=new
    s,d,_=call(fixture,tok=token); test('PostgREST AAL2 own row only',s==200 and d==[{'id':1,'marker':'qa-own'}],s)
    s,d,_=call('/rest/v1/p49qa_http_20261227?id=eq.2&select=id,marker',tok=token);test('PostgREST decoy denied',s==200 and d==[],s)
    s,d,_=call('/rest/v1/p49qa_http_20261227','POST',{'id':99,'owner_id':uid,'marker':'forbidden'},token);test('PostgREST write denied',s in (401,403),s)
finally:
    if token:
        try:
            s,_,_=call('/auth/v1/logout?scope=global','POST',{},token);print(json.dumps({'logout_http':s}),flush=True)
        except Exception: print('logout failed',flush=True)
    print(json.dumps({'passed':len(checks)}),flush=True)
