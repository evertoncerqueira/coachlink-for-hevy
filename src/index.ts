import { spreadsheetToCoachText } from "./spreadsheet.ts";
import { buildWorkoutReport } from "./report.ts";
// @ts-nocheck — plain-JS Worker (zero deps); types added incrementally.
// CoachLink for Hevy — Cloudflare Worker port of the Python app in ../../app.
// Zero dependencies. Secrets come from Worker env/secrets only:
//   HEVY_CLIENT_SECRET (required for OAuth), COACHLINK_SESSION_SECRET (recommended),
// Sessions: AES-GCM-encrypted HttpOnly cookie (Workers are stateless).

const MOCK_TITLES = ["Abdominal (Máquina)","Afundo No Smith","Agachamento Hack (Máquina)","Cadeira Abdutora (Máquina)","Cadeira Extensora (Máquina)","Cadeira Flexora (Máquina)","Crossover na Polia","Crucifixo (Máquina)","Crucifixo Inclinado Máquina","Crucifixo Invertido (Cabo)","Crucifixo Invertido (Halter)","Desenvolvimento Arnold (Halter)","Elevação Frontal C/ Arco","Elevação Lateral Sentado (Halter)","Elevação Lateral Unilateral (Cabo)","Elevação Pélvica (Barra)","Encolhimento (Halter)","Hex Press Inclinado (H)","Leg Press 45º (Máquina)","Mesa Flexora (Máquina)","Panturrilha em Pé (Máquina)","Panturrilha no Leg Press","Puxada Alta (Cabo)","Puxada Unilateral diagonal","Remada Curvada (Barra)","Remada Meadows (Barra)","Remada Sentada com Pegada Aberta (Cabo)","Remada Serrote (Halter)","Rosca Direta (Cabo)","Rosca Martelo (Halter)","Rosca Scott (Máquina)","Stiff Halteres","Supino Inclinado (Halter)","Supino Reto (Halter)","Tríceps Coice (Cabo)","Tríceps na Polia com Corda"];

const ALIASES = {
  "supino reto":"Supino Reto (Halter)","supino inclinado":"Supino Inclinado (Halter)",
  "crucifixo":"Crucifixo (Máquina)","crucifixo inclinado":"Crucifixo Inclinado Máquina",
  "crucifixo invertido":"Crucifixo Invertido (Cabo)","crossover":"Crossover na Polia",
  "desenvolvimento arnold":"Desenvolvimento Arnold (Halter)",
  "elevacao lateral":"Elevação Lateral Sentado (Halter)","elevacao frontal":"Elevação Frontal C/ Arco",
  "triceps corda":"Tríceps na Polia com Corda","triceps na polia":"Tríceps na Polia com Corda",
  "triceps coice":"Tríceps Coice (Cabo)","puxada alta":"Puxada Alta (Cabo)",
  "puxada unilateral":"Puxada Unilateral diagonal","remada curvada":"Remada Curvada (Barra)",
  "remada serrote":"Remada Serrote (Halter)","remada sentada":"Remada Sentada com Pegada Aberta (Cabo)",
  "rosca direta":"Rosca Direta (Cabo)","rosca martelo":"Rosca Martelo (Halter)",
  "rosca scott":"Rosca Scott (Máquina)","agachamento hack":"Agachamento Hack (Máquina)",
  "leg press":"Leg Press 45º (Máquina)","cadeira extensora":"Cadeira Extensora (Máquina)",
  "cadeira flexora":"Cadeira Flexora (Máquina)","mesa flexora":"Mesa Flexora (Máquina)",
  "cadeira abdutora":"Cadeira Abdutora (Máquina)","stiff":"Stiff Halteres","afundo":"Afundo No Smith",
  "elevacao pelvica":"Elevação Pélvica (Barra)","panturrilha em pe":"Panturrilha em Pé (Máquina)",
  "panturrilha":"Panturrilha em Pé (Máquina)","abdominal":"Abdominal (Máquina)",
  "encolhimento":"Encolhimento (Halter)","bench press":"Supino Reto (Halter)",
  "incline bench press":"Supino Inclinado (Halter)","lat pulldown":"Puxada Alta (Cabo)",
  "leg press 45":"Leg Press 45º (Máquina)","hammer curl":"Rosca Martelo (Halter)",
  "lateral raise":"Elevação Lateral Sentado (Halter)",
};

const STRINGS = {
  pt:{badge:"Companion independente",tagline:"Cole o treino do seu coach. Aprove. Ele entra no Hevy.",connect:"Conectar com o Hevy",connected:"Hevy conectado",disconnect:"Desconectar",mock_banner:"Modo demonstração: nada é escrito na sua conta; a aprovação mostra o payload exato.",paste_label:"Texto do treino do coach",paste_placeholder:"Treino A - Peito e tríceps\nSupino inclinado halter 3x8-12 descanso 60s\nTríceps corda 3x12",preview_btn:"Montar preview",preview_title:"Confira antes de criar — você aprova cada exercício",routine_title:"Título da rotina",col_coach:"Coach escreveu",col_match:"Exercício no Hevy",col_conf:"Confiança",col_sets:"Séries × reps",col_rest:"Descanso (s)",approve_btn:"Aprovar e criar rotina no Hevy",dry_run:"Dry-run (mock): este é o payload que seria enviado ao Hevy.",created:"Rotina criada no Hevy!",low_conf:"confira",no_exercises:"Não encontrei exercícios com séries×reps nesse texto. Ex.: “Supino 3x10”.",back:"← Novo treino",footer:"CoachLink é um companion independente, sem afiliação ou endosso do Hevy."},
  en:{badge:"Independent companion",tagline:"Paste your coach's workout. Approve it. It lands in Hevy.",connect:"Connect with Hevy",connected:"Hevy connected",disconnect:"Disconnect",mock_banner:"Demo mode: nothing is written to your account; approval shows the exact payload.",paste_label:"Your coach's workout text",paste_placeholder:"Push day\nIncline bench press 3x8-12 rest 60s\nTriceps rope pushdown 3x12",preview_btn:"Build preview",preview_title:"Review before creating — you approve every exercise",routine_title:"Routine title",col_coach:"Coach wrote",col_match:"Exercise in Hevy",col_conf:"Confidence",col_sets:"Sets × reps",col_rest:"Rest (s)",approve_btn:"Approve and create routine in Hevy",dry_run:"Dry-run (mock): this is the exact payload that would be sent to Hevy.",created:"Routine created in Hevy!",low_conf:"check",no_exercises:"No exercises with sets×reps found. E.g. “Bench press 3x10”.",back:"← New workout",footer:"CoachLink is an independent companion, not affiliated with or endorsed by Hevy."},
};
const t=(lang,k)=>(STRINGS[lang]||STRINGS.en)[k]||STRINGS.en[k]||k;
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function cfg(env){
  return {
    clientId: env.HEVY_CLIENT_ID||"f6e1234622509218ee17a267902e3acf",
    clientSecret: env.HEVY_CLIENT_SECRET||"",
    redirectUri: env.HEVY_REDIRECT_URI||"https://coachlink.evertonlima.net/oauth/callback",
    authorizeUrl: env.HEVY_AUTHORIZE_URL||"https://hevy.com/oauth/authorize",
    tokenUrl: env.HEVY_TOKEN_URL||"https://hevy.com/api/token",
    apiBase:(env.HEVY_API_BASE||"https://api.hevyapp.com").replace(/\/$/,""),
    scopes: env.HEVY_SCOPES||"read-workout read-routine modify-routine read-exercise",
    mockMode: !["0","false","False"].includes(env.COACHLINK_MOCK_MODE??"1"),
    sessionSecret: env.COACHLINK_SESSION_SECRET||env.HEVY_CLIENT_SECRET||"",
  };
}

// ---------- parser + matching (port of parser/coach_parser.py) ----------
export function normalize(text){
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .replace(/\(.*?\)/g," ").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
}
const SETS_REPS=/(\d+)\s*(?:x|×|s[ée]ries?\s*(?:de)?)\s*(\d+(?:\s*[-a]\s*\d+)?)/i;
const REST_RE=/(?:descanso|rest|pausa)\s*:?\s*(\d+)\s*['m]?\s*(\d+)?\s*(?:"|s|seg)?|(\d+)\s*(?:s|seg)\s*(?:de\s*)?(?:descanso|rest)/i;

export function parseCoachText(text){
  const lines=text.split(/\r?\n/).map(l=>l.replace(/^[\s\-•*]+|[\s\-•*]+$/g,"")).filter(Boolean);
  let title=null; const exercises=[];
  for(const ln of lines){
    const m=ln.match(SETS_REPS);
    if(!m){ if(title===null&&ln.length<80) title=ln; continue; }
    const name=ln.slice(0,m.index).replace(/^[\s\-–—:0-9.)]+|[\s\-–—:0-9.)]+$/g,"");
    let rest=null; const rm=ln.match(REST_RE);
    if(rm){
      if(rm[3]) rest=parseInt(rm[3]);
      else rest=(ln.includes("'")||ln.slice(m.index+m[0].length).includes("m"))
        ? parseInt(rm[1])*60+parseInt(rm[2]||"0") : parseInt(rm[1]);
    }
    let notes=ln.slice(m.index+m[0].length).replace(/^[\s\-–—]+/,"").replace(REST_RE,"").replace(/^[\s\-–—,;]+|[\s\-–—,;]+$/g,"");
    exercises.push({raw_name:name,sets:parseInt(m[1]),reps:m[2].replace(/\s/g,""),rest_seconds:rest,notes:notes||null});
  }
  return {title,exercises};
}
function similarity(a,b){
  if(a===b) return 1; if(!a||!b) return 0;
  const dp=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){ let prev=dp[0]; dp[0]=i;
    for(let j=1;j<=b.length;j++){ const tmp=dp[j];
      dp[j]=Math.min(dp[j]+1,dp[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=tmp; } }
  return 1-dp[b.length]/Math.max(a.length,b.length);
}
export function matchExercise(rawName,catalogTitles){
  const norm=normalize(rawName);
  for(const alias of Object.keys(ALIASES).sort((x,y)=>y.length-x.length)){
    if(norm===alias||norm.startsWith(alias+" ")){
      const target=ALIASES[alias];
      if(catalogTitles.includes(target)) return {match:target,confidence:0.97,via:"alias",alternatives:[]};
    }
  }
  for(const cand of catalogTitles)
    if(normalize(cand)===norm) return {match:cand,confidence:0.99,via:"exact",alternatives:[]};
  const scored=catalogTitles.map(c=>[similarity(norm,normalize(c)),c]).sort((x,y)=>y[0]-x[0]);
  const [bestScore,best]=scored[0]||[0,null];
  return {match:bestScore>=0.55?best:null,confidence:Math.round(bestScore*100)/100,via:"fuzzy",
    alternatives:scored.slice(0,3).map(([s,c])=>({name:c,confidence:Math.round(s*100)/100}))};
}
export function buildPreview(text,catalog){
  const byTitle=new Map(); for(const c of catalog) if(!byTitle.has(c.title)) byTitle.set(c.title,c);
  const parsed=parseCoachText(text); const titles=catalog.map(c=>c.title);
  for(const ex of parsed.exercises){
    Object.assign(ex,matchExercise(ex.raw_name,titles));
    ex.exercise_template_id=byTitle.get(ex.match||"")?.id||null;
    ex.alternatives=(ex.alternatives||[]).map(a=>({...a,exercise_template_id:byTitle.get(a.name)?.id||null}));
    ex.needs_check=ex.confidence<0.8||!ex.exercise_template_id;
  }
  return parsed;
}
export function buildRoutinePayload(title,exercises){
  const out=[];
  for(const ex of exercises){
    if(!ex.exercise_template_id) continue;
    const m=/^(\d+)[-a](\d+)$/.exec(ex.reps||"");
    const rng=m?{start:+m[1],end:+m[2]}:null;
    const sets=Array.from({length:ex.sets||1},()=>({type:"normal",weight_kg:null,
      reps:rng?null:(/^\d+$/.test(ex.reps||"")?+ex.reps:null),distance_meters:null,
      duration_seconds:null,custom_metric:null,rep_range:rng}));
    out.push({exercise_template_id:ex.exercise_template_id,superset_id:null,
      rest_seconds:ex.rest_seconds??null,notes:ex.notes??null,sets});
  }
  return {routine:{title:title||"CoachLink routine",folder_id:null,
    notes:"Imported with CoachLink from coach text (approved in preview).",exercises:out}};
}

// ---------- session cookie (AES-GCM) ----------
const enc=new TextEncoder(), dec=new TextDecoder();
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function sessionKey(secret){
  const hash=await crypto.subtle.digest("SHA-256",enc.encode("coachlink-session:"+secret));
  return crypto.subtle.importKey("raw",hash,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function sealSession(secret,data){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},await sessionKey(secret),enc.encode(JSON.stringify(data)));
  const out=new Uint8Array(iv.length+ct.byteLength); out.set(iv); out.set(new Uint8Array(ct),iv.length);
  return b64u(out.buffer);
}
async function openSession(secret,value){
  try{
    const raw=unb64u(value);
    const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:raw.slice(0,12)},await sessionKey(secret),raw.slice(12));
    return JSON.parse(dec.decode(pt));
  }catch{ return null; }
}

// ---------- Hevy client ----------
async function hevyRequest(url,{method="GET",headers={},body=null}={}){
  const resp=await fetch(url,{method,headers,body});
  const text=await resp.text();
  let json={}; try{ json=text?JSON.parse(text):{}; }catch{ /* non-JSON */ }
  if(!resp.ok) throw new Error(`Hevy API ${resp.status}: ${text.slice(0,300)}`);
  return json;
}
const stamp=tok=>({...tok,expires_at:Date.now()/1000+(+tok.expires_in||3600)-60});
async function tokenRequest(c,params){
  return stamp(await hevyRequest(c.tokenUrl,{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({...params,client_id:c.clientId,client_secret:c.clientSecret})}));
}
async function ensureFresh(c,tokens){
  if(tokens.expires_at>Date.now()/1000) return tokens;
  if(tokens.refresh_token){
    const fresh=await tokenRequest(c,{grant_type:"refresh_token",refresh_token:tokens.refresh_token});
    fresh.refresh_token??=tokens.refresh_token; return fresh;
  }
  throw new Error("Access token expired and no refresh token; reconnect Hevy.");
}
async function exerciseCatalog(c,tokens){
  const catalog=[]; let page=1;
  while(true){
    const resp=await hevyRequest(`${c.apiBase}/v1/exercise_templates?page=${page}&pageSize=100`,
      {headers:{Authorization:`Bearer ${tokens.access_token}`}});
    catalog.push(...(resp.exercise_templates||[]));
    if(page>=(+resp.page_count||1)) return catalog;
    page++;
  }
}
const mockCatalog=()=>MOCK_TITLES.map((title,i)=>({id:`mock-${String(i).padStart(3,"0")}`,title,is_custom:false}));

// ---------- HTTP ----------
const CSS=`:root{color-scheme:dark;--canvas:#0e1116;--card:#161b22;--input:#1f2630;--surface-3:#283040;--divider:#262c36;--blue:#1e6fff;--blue-pressed:#1857cc;--blue-soft:#14233f;--text:#f2f4f8;--text-2:#9ba3b0;--text-3:#5e6675;--green:#2fbf71;--gold:#f5b83d;--amber:#f5a623;--red:#f1545b}
*{box-sizing:border-box}
body{margin:0;padding:32px 16px 48px;background:var(--canvas);color:var(--text);font-family:Inter,-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
.wrap{max-width:860px;margin:0 auto}
header{display:flex;align-items:center;gap:14px;margin:8px 0 20px;flex-wrap:wrap}
.mark{width:44px;height:44px;border-radius:12px;background:var(--blue);display:grid;place-items:center;flex:none}
.mark svg{width:24px;height:24px;stroke:#fff;fill:none;stroke-width:2.2;stroke-linecap:round}
h1{font-size:32px;line-height:1.15;font-weight:800;letter-spacing:-.02em;margin:0}
h1 .for-hevy{color:var(--text-2);font-size:18px;font-weight:600;letter-spacing:0}
.badge{margin-left:auto;background:var(--blue-soft);color:#8db4ff;border:1px solid rgba(30,111,255,.35);border-radius:999px;padding:5px 12px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
main{background:var(--card);border:1px solid var(--divider);border-radius:16px;padding:24px}
h2{font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-.01em;margin:0 0 16px}
a{color:var(--blue);text-decoration:none;font-weight:600}
a:hover{text-decoration:underline}
label{display:block;font-size:15px;font-weight:600;margin:18px 0 8px}
textarea,input,select{width:100%;padding:12px 14px;border-radius:10px;border:1px solid var(--divider);background:var(--input);color:var(--text);font:inherit;font-size:15px}
textarea{resize:vertical;min-height:180px}
textarea::placeholder,input::placeholder{color:var(--text-3)}
textarea:focus,input:focus,select:focus{outline:2px solid rgba(30,111,255,.45);border-color:var(--blue)}
button,a.btn{display:inline-block;background:var(--blue);color:#fff;border:0;padding:14px 28px;border-radius:12px;cursor:pointer;font:inherit;font-size:16px;font-weight:700;line-height:1;text-decoration:none;transition:background 120ms ease,transform 120ms ease}
button:hover,a.btn:hover{background:#1a63e6;text-decoration:none}
button:active,a.btn:active{background:var(--blue-pressed);transform:scale(.98)}
.table-wrap{overflow-x:auto;margin:16px -4px;padding:0 4px}
table{width:100%;min-width:640px;border-collapse:collapse}
th{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--text-2);text-align:left;padding:10px 8px;border-bottom:1px solid var(--divider)}
td{font-size:15px;padding:10px 8px;border-bottom:1px solid var(--divider);vertical-align:middle}
td select{font-weight:600;color:#8db4ff}
td input{width:4.5rem;padding:8px;text-align:center;font-weight:600}
.banner{background:rgba(245,184,61,.12);border:1px solid rgba(245,184,61,.4);color:#f7cd7a;padding:12px 14px;border-radius:12px;font-size:14px}
.warn{color:var(--amber);font-weight:600}
.ok{color:var(--green);font-weight:700}
pre{background:var(--input);border:1px solid var(--divider);padding:16px;border-radius:12px;overflow:auto;font-size:13px}
.small{color:var(--text-2);font-size:13px}
footer{margin-top:16px}
@media(max-width:640px){body{padding:20px 12px 36px}main{padding:16px;border-radius:14px}h1{font-size:26px}.badge{margin-left:0}button,a.btn{width:100%;text-align:center}}`;
const page=(lang,inner)=>`<!doctype html><html lang='${lang}'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><meta name='theme-color' content='#0e1116'><title>CoachLink for Hevy</title><style>${CSS}</style></head><body><div class='wrap'><header><span class='mark' aria-hidden='true'><svg viewBox='0 0 24 24'><path d='M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 1 0-5.6-5.6L11.6 7.6'/><path d='M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 1 0 5.6 5.6l1.8-1.8'/></svg></span><h1>CoachLink <span class='for-hevy'>for Hevy</span></h1><span class='badge'>${esc(t(lang,"badge"))}</span></header><main>${inner}</main><footer><p class='small'>${esc(t(lang,"footer"))}</p></footer></div></body></html>`;
const WEBHOOK_SEEN=new Set(); // best-effort idempotency per isolate; persist in KV later

export default {
  async fetch(request,env){
    const c=cfg(env), url=new URL(request.url);
    const cookie=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim())
      .find(s=>s.startsWith("cl_sid="))?.slice(7);
    let session=(cookie&&c.sessionSecret&&await openSession(c.sessionSecret,cookie))||{lang:"pt"};
    const q=url.searchParams;
    if(["pt","en"].includes(q.get("lang"))) session.lang=q.get("lang");
    const lang=session.lang||"pt";
    const respond=async(body,status=200,ctype="text/html; charset=utf-8",extra={})=>{
      const headers={"Content-Type":ctype,...extra};
      if(c.sessionSecret) headers["Set-Cookie"]=
        `cl_sid=${await sealSession(c.sessionSecret,session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`;
      return new Response(body,{status,headers});
    };
    const redirect=loc=>respond(null,302,"text/plain",{Location:loc});
    const json=(obj,status=200)=>respond(JSON.stringify(obj),status,"application/json");

    try{
      if(url.pathname==="/healthz"&&request.method==="GET")
        return json({ok:true,mock_mode:c.mockMode,oauth_ready:Boolean(c.clientId&&c.clientSecret)});

      if(url.pathname==="/auth/login"&&request.method==="GET"){
        session.oauth_state=b64u(crypto.getRandomValues(new Uint8Array(16)).buffer);
        const p=new URLSearchParams({client_id:c.clientId,redirect_uri:c.redirectUri,
          response_type:"code",scope:c.scopes,state:session.oauth_state});
        return redirect(`${c.authorizeUrl}?${p}`);
      }
      if(url.pathname==="/oauth/callback"&&request.method==="GET"){
        if(!q.get("code")||q.get("state")!==session.oauth_state)
          return respond(page(lang,"<p class='warn'>OAuth state/code inválido.</p>"),400);
        session.tokens=await tokenRequest(c,{grant_type:"authorization_code",
          code:q.get("code"),redirect_uri:c.redirectUri});
        delete session.oauth_state;
        return redirect("/");
      }
      if(url.pathname==="/auth/logout"){ delete session.tokens; return redirect("/"); }

      if(url.pathname==="/hevy-webhook"&&request.method==="POST"){
        const raw=await request.text();
        if(!c.clientSecret) return json({ok:false,error:"webhook_not_configured"},503);
        const signature=request.headers.get("Hevy-Signature")||"";
        const received=signature.replace(/^sha256=/,"").toLowerCase();
        const key=await crypto.subtle.importKey("raw",enc.encode(c.clientSecret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
        const mac=await crypto.subtle.sign("HMAC",key,enc.encode(raw));
        const expected=[...new Uint8Array(mac)].map(b=>b.toString(16).padStart(2,"0")).join("");
        let mismatch=received.length^expected.length;
        for(let i=0;i<Math.max(received.length,expected.length);i++) mismatch|=(received.charCodeAt(i)||0)^(expected.charCodeAt(i)||0);
        if(mismatch!==0) return json({ok:false,error:"invalid_signature"},401);
        let event; try{event=JSON.parse(raw);}catch{return json({ok:false,error:"invalid_json"},400);}
        const wid=String(event.workoutId||""); const uid=String(event.userId||"");
        if(event.type!=="workout.created"||!wid||!uid) return json({ok:false,error:"invalid_event"},400);
        const duplicate=WEBHOOK_SEEN.has(wid); WEBHOOK_SEEN.add(wid);
        // Acknowledgement only; processing needs a persistent userId -> OAuth token store.
        return json({ok:true,duplicate,workout_id:wid,user_id:uid});
      }

      if(url.pathname==="/report"&&request.method==="GET"){
        if(!session.tokens) return redirect("/auth/login");
        const days=[7,15,30].includes(Number(q.get("days"))) ? Number(q.get("days")) : 7;
        session.tokens=await ensureFresh(c,session.tokens);
        const cutoff=Date.now()-days*86400000, workouts=[]; let pageNo=1, pageCount=1;
        while(pageNo<=pageCount && pageNo<=30){
          const result=await hevyRequest(`${c.apiBase}/v1/workouts?page=${pageNo}&pageSize=10`,{headers:{Authorization:`Bearer ${session.tokens.access_token}`}});
          const batch=result.workouts||[]; workouts.push(...batch); pageCount=Number(result.page_count)||pageNo;
          if(batch.length && Math.min(...batch.map(w=>Date.parse(w.start_time)||0))<cutoff) break;
          pageNo++;
        }
        const report=buildWorkoutReport(workouts,days);
        const content=`<h2>Relatório para seu treinador</h2><p>Escolha o período:</p><p><a class="btn" href="/report?days=7">7 dias</a> <a class="btn" href="/report?days=15">15 dias</a> <a class="btn" href="/report?days=30">30 dias</a></p><p class="small">Dados do histórico do Hevy. Volume estimado = carga × repetições, excluindo aquecimentos.</p><p><strong>${report.summary.sessions}</strong> treinos · <strong>${report.summary.sets}</strong> séries · <strong>${report.summary.exercises}</strong> exercícios</p><label for="report-text">Relatório pronto para compartilhar</label><textarea id="report-text" rows="22" readonly>${esc(report.text)}</textarea><p><button type="button" onclick="navigator.clipboard.writeText(document.getElementById(&quot;report-text&quot;).value).then(()=>this.textContent=&quot;Copiado!&quot;)">Copiar relatório</button></p><p><a href="/">← Voltar</a></p>`;
        return respond(page(lang,content));
      }
      if(url.pathname==="/"&&request.method==="GET"){
        const connected=Boolean(session.tokens);
        const auth=connected
          ?`<p><span class='ok'>✅ ${esc(t(lang,"connected"))}</span> · <a href='/auth/logout'>${esc(t(lang,"disconnect"))}</a></p>`
          :`<p><a class='btn' href='/auth/login'>${esc(t(lang,"connect"))}</a></p>`;
        const banner=c.mockMode?`<p class='banner'>${esc(t(lang,"mock_banner"))}</p>`:"";
        return respond(page(lang,`${banner}${auth}
          <p>${esc(t(lang,"tagline"))} · <a href='/?lang=pt'>PT</a> | <a href='/?lang=en'>EN</a></p>
          <form method='post' action='/preview' enctype='multipart/form-data'><label>${esc(t(lang,"paste_label"))}</label>
          <textarea name='text' rows='10' placeholder="${esc(t(lang,"paste_placeholder"))}"></textarea>
          <label for='week'>Semana da prescrição (se houver tabela semanal)</label><select id='week' name='week'><option value='1'>Semana 1</option><option value='2'>Semana 2</option><option value='3'>Semana 3</option><option value='4'>Semana 4</option><option value='5'>Semana 5</option><option value='6'>Semana 6</option></select><p class='small'>Cole tabelas copiadas do WhatsApp/Antifofista e escolha a semana que deseja criar no Hevy. Importação sem IA.</p>
          <label for='workout-file'>Ou importar planilha CSV/TSV</label><input id='workout-file' type='file' name='file' accept='.csv,.tsv,.txt'><p><button>${esc(t(lang,"preview_btn"))}</button></p></form><p><a href='/report'>Gerar relatório para meu treinador</a></p>`));      }

      if(url.pathname==="/preview"&&request.method==="POST"){
        const form=await request.formData();
        let sourceText=String(form.get("text")||"").trim();
        const upload=form.get("file");
        const selectedWeek=Number(form.get("week")||1);
        if(upload && typeof upload==="object" && upload.size>0){
          if(upload.size>2097152) return respond(page(lang,"Arquivo maior que 2 MB."),413);
          try { sourceText=spreadsheetToCoachText(await upload.text(),upload.name||"treino.csv",selectedWeek); }
          catch(err) { return respond(page(lang,esc(err.message||err)),400); }
        } else if(sourceText.includes("|") && /(?:Semana|Week)\\s*\\d+/i.test(sourceText)){
          try { sourceText=spreadsheetToCoachText(sourceText,"treino.csv",selectedWeek); }
          catch(err) { return respond(page(lang,esc(err.message||err)),400); }
        }
        let catalog,isMock;
        if(session.tokens&&!c.mockMode){
          session.tokens=await ensureFresh(c,session.tokens);
          catalog=await exerciseCatalog(c,session.tokens); isMock=false;
        } else { catalog=mockCatalog(); isMock=true; }
        const preview=buildPreview(sourceText,catalog);
        if(!preview.exercises.length)
          return respond(page(lang,`<p class='warn'>${esc(t(lang,"no_exercises"))}</p><p><a href='/'>${esc(t(lang,"back"))}</a></p>`));
        const rows=preview.exercises.map((ex,i)=>{
          const cands=[...(ex.match?[{name:ex.match,exercise_template_id:ex.exercise_template_id,confidence:ex.confidence}]:[]),...ex.alternatives];
          const seen=new Set(),opts=[];
          for(const cand of cands){
            if(seen.has(cand.name)||!cand.exercise_template_id) continue;
            seen.add(cand.name);
            opts.push(`<option value='${esc(cand.exercise_template_id)}|${esc(cand.name)}'${cand.name===ex.match?" selected":""}>${esc(cand.name)} (${Math.round(cand.confidence*100)}%)</option>`);
          }
          const warn=ex.needs_check?` <span class='warn'>⚠ ${esc(t(lang,"low_conf"))}</span>`:"";
          return `<tr><td>${esc(ex.raw_name)}</td><td><select name='ex_${i}'>${opts.join("")}</select>${warn}</td>
            <td>${Math.round(ex.confidence*100)}% <span class='small'>${esc(ex.via)}</span></td>
            <td><input name='sets_${i}' value='${ex.sets}' size='2'> × <input name='reps_${i}' value='${esc(ex.reps)}' size='5'></td>
            <td><input name='rest_${i}' value='${ex.rest_seconds??""}' size='4'></td></tr>
            <input type='hidden' name='notes_${i}' value='${esc(ex.notes||"")}'>`;
        }).join("");
        return respond(page(lang,`<h2>${esc(t(lang,"preview_title"))}</h2>
          ${isMock?`<p class="banner">${esc(t(lang,"mock_banner"))}</p>`:""}
          <form method='post' action='/approve'><label>${esc(t(lang,"routine_title"))}</label>
          <input name='title' value="${esc(preview.title||"")}">
          <input type='hidden' name='count' value='${preview.exercises.length}'>
          <div class='table-wrap'><table><tr><th>${esc(t(lang,"col_coach"))}</th><th>${esc(t(lang,"col_match"))}</th><th>${esc(t(lang,"col_conf"))}</th><th>${esc(t(lang,"col_sets"))}</th><th>${esc(t(lang,"col_rest"))}</th></tr>${rows}</table></div>
          <p><button>${esc(t(lang,"approve_btn"))}</button></p></form>`));
      }

      if(url.pathname==="/approve"&&request.method==="POST"){
        const form=await request.formData();
        const count=+form.get("count")||0, approved=[];
        for(let i=0;i<count;i++){
          const [tid,...rest]=String(form.get(`ex_${i}`)||"").split("|");
          if(!tid) continue;
          approved.push({exercise_template_id:tid,match:rest.join("|"),
            sets:+form.get(`sets_${i}`)||1,reps:String(form.get(`reps_${i}`)||""),
            rest_seconds:form.get(`rest_${i}`)?+form.get(`rest_${i}`):null,
            notes:String(form.get(`notes_${i}`)||"")||null});
        }
        const payload=buildRoutinePayload(String(form.get("title")||""),approved);
        if(c.mockMode||!session.tokens)
          return respond(page(lang,`<p>${esc(t(lang,"dry_run"))}</p><pre>${esc(JSON.stringify(payload,null,2))}</pre><p><a href='/'>${esc(t(lang,"back"))}</a></p>`));
        session.tokens=await ensureFresh(c,session.tokens);
        const result=await hevyRequest(`${c.apiBase}/v1/routines`,{method:"POST",
          headers:{Authorization:`Bearer ${session.tokens.access_token}`,"Content-Type":"application/json"},
          body:JSON.stringify(payload)});
        return respond(page(lang,`<p class='ok'>✅ ${esc(t(lang,"created"))}</p><pre>${esc(JSON.stringify(result,null,2).slice(0,2000))}</pre><p><a href='/'>${esc(t(lang,"back"))}</a></p>`));
      }

      return respond(page(lang,"<p>404</p>"),404);
    }catch(err){
      return respond(page(lang,`<p class='warn'>${esc(err.message||err)}</p>`),502);
    }
  },
};
