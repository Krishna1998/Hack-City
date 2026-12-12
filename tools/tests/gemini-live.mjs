// Manual, server-side smoke test. Uses the local .env without printing the credential.
import 'dotenv/config';
const key=process.env.GEMINI_API_KEY?.trim();
if(!key||key==='MY_GEMINI_API_KEY'){
  console.error('FAIL: GEMINI_API_KEY is missing. Create the ignored .env file in the project root.');
  process.exit(1);
}
for(const model of ['gemini-3.5-flash-lite','gemini-3.8-flash','gemini-4-hydrogen']){
  let response;
  try{
    response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{parts:[{text:'Reply with OK.'}]}],generationConfig:{maxOutputTokens:64}}),
      signal:AbortSignal.timeout(10000),
    });
  }catch{
    console.error('FAIL: Cannot reach Gemini. Check internet access or firewall. Key validity is not verified.');
    process.exit(1);
  }
  if(response.ok){
    const result=await response.json();
    if(result.candidates?.some(c=>c.content?.parts?.some(p=>typeof p.text==='string'&&p.text.trim()))){
      console.log('PASS: Live Gemini text generation works with '+model+'.');
      process.exit(0);
    }
    console.error('Gemini returned no text for '+model+'. Trying fallback.');
    continue;
  }
  const error=await response.json().catch(()=>({}));
  const reason=error.error?.status;
  if(response.status===401||response.status===403||error.error?.details?.some(d=>d.reason==='API_KEY_INVALID')){
    console.error('FAIL: Gemini refused the credential (HTTP '+response.status+'). Verify the key, project and API restrictions in Google AI Studio.');
    process.exit(1);
  }
  console.error(model+': HTTP '+response.status+(reason?' ('+String(reason).replace(/[^A-Z_]/g,'')+')':''));
}
console.error('FAIL: No configured model generated text. Check quota, model availability and API status.');
process.exit(1);
