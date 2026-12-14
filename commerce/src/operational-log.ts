// Only internal event names and explicitly approved dimensions reach stdout.
// Never forward a provider's raw response or a request URL, even on failure.
const labels = new Set(['method','category','mode','channel','status','product','currency']);
const counters = new Set(['expected','got','vendor','order','elapsedMs']);

export function operationalLog(message:string, detail:Record<string,unknown>={}){
  const row:Record<string,unknown>={at:new Date().toISOString(),message};
  for(const [key,value] of Object.entries(detail)){
    if(labels.has(key)&&typeof value==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(value))row[key]=value;
    if(counters.has(key)&&typeof value==='number'&&Number.isSafeInteger(value))row[key]=value;
    if(key==='sandbox'&&typeof value==='boolean')row.sandbox=value;
    if(key==='error'&&typeof value==='string'){
      const status=/^Xsolla checkout returned HTTP (\d{3})$/.exec(value);
      if(status)row.providerStatus=Number(status[1]);
    }
  }
  return JSON.stringify(row);
}
