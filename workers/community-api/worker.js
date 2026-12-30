const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const ORIGINS = new Set(["https://fieldlabmedia.com", "https://www.fieldlabmedia.com"]);
function response(data, status=200, origin=null) {
 const h = new Headers(JSON_HEADERS);
 h.set("x-content-type-options","nosniff");
 h.set("referrer-policy","strict-origin-when-cross-origin");
 if (origin && ORIGINS.has(origin)) { h.set("access-control-allow-origin",origin); h.set("vary","Origin"); }
 return new Response(JSON.stringify(data),{status,headers:h});
}
function clean(v,max=8000){return String(v??"").trim().slice(0,max);}
function slugify(v){return v.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)||"community-post";}
async function rateLimit(db,request,action){
 const ip=request.headers.get("cf-connecting-ip")||"unknown";
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));
 const hash=Array.from(new Uint8Array(digest).slice(0,12),b=>b.toString(16).padStart(2,"0")).join("");
 const bucket=action+":"+hash, now=Math.floor(Date.now()/1000);
 const row=await db.prepare("INSERT INTO community_rate_limits(bucket,window_started,hits) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN window_started < ? THEN 1 ELSE hits+1 END, window_started=CASE WHEN window_started < ? THEN excluded.window_started ELSE window_started END RETURNING hits").bind(bucket,now,now-3600,now-3600).first();
 return (row?.hits||1)<=5;
}
async function adminOk(request,env){
 const token=request.headers.get("Cf-Access-Jwt-Assertion")||"";
 if(!token||!env.CF_ACCESS_AUD||!env.CF_ACCESS_TEAM_DOMAIN)return false;
 try{
  const parts=token.split(".");if(parts.length!==3)return false;
  const decode=s=>JSON.parse(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)));
  const header=decode(parts[0]),claims=decode(parts[1]),issuer=env.CF_ACCESS_TEAM_DOMAIN.endsWith("/")?env.CF_ACCESS_TEAM_DOMAIN.slice(0,-1):env.CF_ACCESS_TEAM_DOMAIN;
  const aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];
  if(header.alg!=="RS256"||!header.kid||!aud.includes(env.CF_ACCESS_AUD)||claims.iss!==issuer||claims.email!=="fieldlabmedia@gmail.com"||claims.exp<=Math.floor(Date.now()/1000))return false;
  const certResponse=await fetch(issuer+"/cdn-cgi/access/certs");if(!certResponse.ok)return false;
  const certs=await certResponse.json(),jwk=certs.keys?.find(k=>k.kid===header.kid);if(!jwk)return false;
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
  return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,bytes(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
 }catch{return false;}
}
export default {
 async fetch(request,env){
  const url=new URL(request.url), origin=request.headers.get("origin");
  if(request.method==="OPTIONS"){const h=new Headers({"access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"content-type,authorization","access-control-max-age":"86400"});if(origin&&ORIGINS.has(origin)){h.set("access-control-allow-origin",origin);h.set("vary","Origin");}return new Response(null,{status:204,headers:h});}
  if(!url.pathname.startsWith("/api/community/"))return response({error:"Not found"},404,origin);
  const path=url.pathname.slice("/api/community".length).replace(/\/$/,"")||"/";
  try{
   if(request.method==="GET"&&path==="/health")return response({ok:true,service:"FLM Community API",version:1},200,origin);
   if(request.method==="GET"&&path==="/repeaters"){
    const service=clean(url.searchParams.get("service"),32),state=clean(url.searchParams.get("state"),2).toUpperCase(),q=clean(url.searchParams.get("q"),80),limit=Math.min(50,Math.max(1,Number(url.searchParams.get("limit"))||30)),offset=Math.max(0,Number(url.searchParams.get("offset"))||0);
    const rows=await env.DB.prepare("SELECT id,slug,service,name,state_code,region,general_location,directory_url,operating_status,access_note,last_verified,created_at,published_at FROM community_repeaters WHERE status='approved' AND (?='' OR service=?) AND (?='' OR state_code=?) AND (?='' OR name LIKE ? OR general_location LIKE ? OR region LIKE ?) ORDER BY last_verified DESC LIMIT ? OFFSET ?").bind(service,service,state,state,q,"%"+q+"%","%"+q+"%","%"+q+"%",limit,offset).all();
    return response({repeaters:rows.results||[],limit,offset},200,origin);
   }
   if(request.method==="GET"&&path==="/categories"){
    const rows=await env.DB.prepare("SELECT category, COUNT(*) AS post_count FROM community_posts WHERE status='approved' GROUP BY category ORDER BY category").all();
    return response({categories:rows.results||[]},200,origin);
   }
   if(request.method==="GET"&&path==="/posts"){
    const type=clean(url.searchParams.get("type"),24), category=clean(url.searchParams.get("category"),48), q=clean(url.searchParams.get("q"),80), limit=Math.min(50,Math.max(1,Number(url.searchParams.get("limit"))||20)), offset=Math.max(0,Number(url.searchParams.get("offset"))||0);
    const rows=await env.DB.prepare("SELECT p.id,p.slug,p.post_type,p.category,p.title,p.body,p.author_name,p.general_location,p.equipment,p.test_conditions,p.tags,p.created_at,p.published_at,p.view_count,(SELECT COUNT(*) FROM community_replies r WHERE r.post_id=p.id AND r.status='approved') AS reply_count FROM community_posts p WHERE p.status='approved' AND (?='' OR p.post_type=?) AND (?='' OR p.category=?) AND (?='' OR p.title LIKE ? OR p.body LIKE ? OR p.tags LIKE ?) ORDER BY COALESCE(p.published_at,p.created_at) DESC LIMIT ? OFFSET ?").bind(type,type,category,category,q,"%"+q+"%","%"+q+"%","%"+q+"%",limit,offset).all();
    return response({posts:rows.results||[],limit,offset},200,origin);
   }
   if(request.method==="GET"&&path.startsWith("/posts/")){
    const slug=decodeURIComponent(path.slice(7));
    const post=await env.DB.prepare("SELECT id,slug,post_type,category,title,body,author_name,general_location,equipment,test_conditions,tags,created_at,published_at,view_count FROM community_posts WHERE slug=? AND status='approved'").bind(slug).first();
    if(!post)return response({error:"Post not found"},404,origin);
    await env.DB.prepare("UPDATE community_posts SET view_count=view_count+1 WHERE id=?").bind(post.id).run();
    const replies=await env.DB.prepare("SELECT id,body,author_name,created_at FROM community_replies WHERE post_id=? AND status='approved' ORDER BY created_at ASC").bind(post.id).all();
    return response({post,replies:replies.results||[]},200,origin);
   }
   if(request.method==="POST"&&path==="/repeaters"){
    if(!await rateLimit(env.DB,request,"repeater"))return response({error:"Repeater submission limit reached. Please try again later."},429,origin);
    const b=await request.json(),name=clean(b.name,100),service=clean(b.service,32),state=clean(b.state,2).toUpperCase(),region=clean(b.region,100),location=clean(b.location,100),urlText=clean(b.directory_url,400),access=clean(b.access_note,500),last=clean(b.last_verified,10),operating=clean(b.operating_status,32);
    if(!["GMRS","Amateur radio","Meshtastic","MeshCore","Other"].includes(service))return response({error:"Choose a valid system type."},400,origin);
    if(name.length<4||(!region&&!location)||!urlText||b.permission_confirmed!==true)return response({error:"Provide a name, general region, public source URL, and confirm you have permission to share the listing."},400,origin);
    if(state&&!/^[A-Z]{2}$/.test(state))return response({error:"Use a two-letter state code or leave it blank."},400,origin);
    let parsed;try{parsed=new URL(urlText)}catch{return response({error:"Enter a valid public source URL."},400,origin)}
    if(parsed.protocol!=="https:")return response({error:"The source URL must use HTTPS."},400,origin);
    if(last&&!/^\d{4}-\d{2}-\d{2}$/.test(last))return response({error:"Use a valid last-verified date."},400,origin);
    if(!["owner-confirmed-active","unconfirmed","reported-offline"].includes(operating))return response({error:"Choose a valid operating-status label."},400,origin);
    const id=crypto.randomUUID(),slug=slugify(name)+"-"+id.slice(0,8),now=new Date().toISOString();
    await env.DB.prepare("INSERT INTO community_repeaters(id,slug,service,name,state_code,region,general_location,directory_url,operating_status,access_note,permission_confirmed,last_verified,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,1,?,'pending',?,?)").bind(id,slug,service,name,state,region,location,parsed.toString(),operating,access,last,now,now).run();
    return response({ok:true,message:"Thanks! The repeater listing is in the moderation queue. It will appear publicly after review.",reference:id},202,origin);
   }
   if(request.method==="POST"&&path==="/posts"){
    if(!await rateLimit(env.DB,request,"post"))return response({error:"Submission limit reached. Please try again later."},429,origin);
    const b=await request.json(), type=clean(b.type,24), title=clean(b.title,120), body=clean(b.body,8000), category=clean(b.category,48), author=clean(b.author,48)||"Community member";
    if(!["question","field-report","build","review"].includes(type))return response({error:"Choose a valid contribution type."},400,origin);
    if(title.length<8||body.length<30||!category)return response({error:"Please provide a category, a title of at least 8 characters, and details of at least 30 characters."},400,origin);
    const id=crypto.randomUUID(), slug=slugify(title)+"-"+id.slice(0,8), now=new Date().toISOString();
    await env.DB.prepare("INSERT INTO community_posts(id,slug,post_type,category,title,body,author_name,general_location,equipment,test_conditions,tags,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'pending',?,?)").bind(id,slug,type,category,title,body,author,clean(b.location,100),clean(b.equipment,180),clean(b.conditions,500),JSON.stringify(Array.isArray(b.tags)?b.tags.slice(0,8).map(x=>clean(x,24)):[]),now,now).run();
    return response({ok:true,message:"Thanks! Your contribution is in the moderation queue. It will appear publicly after review.",reference:id},202,origin);
   }
   if(request.method==="POST"&&/^\/posts\/[^/]+\/replies$/.test(path)){
    if(!await rateLimit(env.DB,request,"reply"))return response({error:"Reply limit reached. Please try again later."},429,origin);
    const slug=decodeURIComponent(path.split("/")[2]), post=await env.DB.prepare("SELECT id FROM community_posts WHERE slug=? AND status='approved'").bind(slug).first();
    if(!post)return response({error:"Post not found"},404,origin);
    const b=await request.json(), body=clean(b.body,4000), author=clean(b.author,48)||"Community member";
    if(body.length<10)return response({error:"Please provide a reply of at least 10 characters."},400,origin);
    await env.DB.prepare("INSERT INTO community_replies(id,post_id,body,author_name,status,created_at) VALUES(?,?,?,?,'pending',?)").bind(crypto.randomUUID(),post.id,body,author,new Date().toISOString()).run();
    return response({ok:true,message:"Your reply is awaiting review."},202,origin);
   }
   if(path.startsWith("/admin/")){
    if(!await adminOk(request,env))return response({error:"Unauthorized"},401,origin);
    if(request.method==="GET"&&path==="/admin/pending"){
     const [posts,replies,repeaters]=await Promise.all([
      env.DB.prepare("SELECT id,slug,post_type,category,title,body,author_name,general_location,equipment,test_conditions,created_at FROM community_posts WHERE status='pending' ORDER BY created_at ASC LIMIT 100").all(),
      env.DB.prepare("SELECT r.id,r.post_id,r.body,r.author_name,r.created_at,p.title AS post_title FROM community_replies r JOIN community_posts p ON p.id=r.post_id WHERE r.status='pending' ORDER BY r.created_at ASC LIMIT 100").all(),
      env.DB.prepare("SELECT id,slug,service,name,state_code,region,general_location,directory_url,operating_status,access_note,last_verified,created_at FROM community_repeaters WHERE status='pending' ORDER BY created_at ASC LIMIT 100").all()
     ]);
     return response({posts:posts.results||[],replies:replies.results||[],repeaters:repeaters.results||[]},200,origin);
    }
    if(request.method==="POST"&&path==="/admin/moderate"){
     const b=await request.json(), kind=clean(b.kind,12), id=clean(b.id,40), status=clean(b.status,12);
     if(!["post","reply","repeater"].includes(kind)||!["approved","rejected"].includes(status)||!id)return response({error:"Invalid moderation request"},400,origin);
     const table=kind==="post"?"community_posts":kind==="reply"?"community_replies":"community_repeaters";
     const r=await env.DB.prepare("UPDATE "+table+" SET status=?, "+(kind!=="reply"?"published_at=?, updated_at=?":"published_at=?")+" WHERE id=? AND status='pending'").bind(...(kind!=="reply"?[status,status==="approved"?new Date().toISOString():null,new Date().toISOString(),id]:[status,status==="approved"?new Date().toISOString():null,id])).run();
     return response({ok:true,changes:r.meta?.changes||0},200,origin);
    }
   }
   return response({error:"Not found"},404,origin);
  }catch(e){console.error("community_api_error",e?.message||String(e));return response({error:"The community service could not complete this request."},500,origin);}
 }
};