let request;
export function configureBridge(fn){request=fn;}
export function getSupabaseAdmin(){
  return {rpc:(name,args)=>request("rpc",{name,args}),from(table){
    let operation="read",values,columns,filters=[];
    const chain={
      update(v){operation="update";values=v;return chain;},
      select(v){columns=v;return chain;},
      eq(k,v){filters.push(["eq",k,v]);return chain;},
      gt(k,v){filters.push(["gt",k,v]);return chain;},
      maybeSingle(){return request(operation,{table,values,columns,filters});}
    };return chain;
  }};
}
export function buildOrderEmail(){throw Error("QA customer-only scope");}
