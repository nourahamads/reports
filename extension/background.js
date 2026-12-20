const DEF_URL="https://saiprasdon.web.app/",OLD_URL="https://nourahamads.github.io/reports/";
const get=async()=>{const s=await chrome.storage.local.get({batch:{items:[],pages:[]},toolUrl:DEF_URL,busy:""});try{if(new URL(s.toolUrl).hostname.endsWith("github.io")){s.toolUrl=DEF_URL;await chrome.storage.local.set({toolUrl:DEF_URL})}}catch{s.toolUrl=DEF_URL}return s};
const norm=u=>{u=(u||"").trim();if(!u)return DEF_URL;if(!/^https?:\/\//i.test(u))u="https://"+u;return u.endsWith("/")||/\.html?$/.test(u)?u:u+"/"};
async function brands(url){
 try{const r=await fetch(new URL("data/brands.json",url).href,{cache:"no-store"});if(r.ok)return (await r.json()).brands}catch{}
 return (await (await fetch(chrome.runtime.getURL("brands.json"))).json()).brands;
}
async function setBadge(n){await chrome.action.setBadgeText({text:n?String(n):""});await chrome.action.setBadgeBackgroundColor({color:"#0f6b5c"})}
async function collect(tabId){
 const st=await get();await chrome.storage.local.set({busy:"جارٍ التمرير وجمع المنتجات…",err:""});
 try{
  const tab=await chrome.tabs.get(tabId);
  if(!/^https?:/.test(tab.url||""))throw new Error("افتح صفحة متجر (http/https) ثم أعد المحاولة");
  const B=await brands(st.toolUrl);
  await chrome.scripting.executeScript({target:{tabId},files:["collector.js"]});
  const [{result}]=await chrome.scripting.executeScript({target:{tabId},args:[B],func:async b=>await window.__ipwCollect(b,{quiet:true})});
  if(!result||!result.items)throw new Error("لم تُرجع الصفحة نتيجة");
  const cur=(await get()).batch,seen=new Set(cur.items.map(i=>i.u||(i.n+"|"+i.p)));let add=0;
  for(const it of result.items){const k=it.u||(it.n+"|"+it.p);if(seen.has(k))continue;seen.add(k);cur.items.push(it);add++}
  cur.pages.push({url:result.page,title:result.title,host:result.host,found:result.items.length,added:add,at:result.at});
  if(!cur.page){cur.page=result.page;cur.title=result.title;cur.host=result.host;cur.at=result.at}
  await chrome.storage.local.set({batch:cur,busy:"",last:{found:result.items.length,added:add}});await setBadge(cur.items.length);
 }catch(e){await chrome.storage.local.set({busy:"",err:e.message||String(e)})}
}
async function send(){
 const st=await get(),b=st.batch;if(!b.items.length)return;
 const url=norm(st.toolUrl),pattern=new URL(url).origin+new URL(url).pathname.replace(/[^/]*$/,"")+"*";
 let tab;try{[tab]=await chrome.tabs.query({url:pattern})}catch{}
 if(tab){await chrome.tabs.update(tab.id,{active:true});await chrome.windows.update(tab.windowId,{focused:true})}
 else tab=await chrome.tabs.create({url});
 const data={v:1,page:b.page,title:b.title,host:b.host,at:b.at,items:b.items};
 for(let i=0;i<25;i++){
  const t=await chrome.tabs.get(tab.id);
  if(t.status==="complete"){try{try{await chrome.scripting.executeScript({target:{tabId:tab.id},files:["bridge.js"]})}catch{}const r=await chrome.tabs.sendMessage(tab.id,{type:"ipw-products",data});if(r&&r.ok){await chrome.storage.local.set({sent:Date.now(),err:""});return}}catch{}}
  await new Promise(r=>setTimeout(r,800));
 }
 await chrome.storage.local.set({err:"تعذر الوصول إلى صفحة الأداة. تأكد من العنوان أو استخدم «نسخ النتيجة»."});
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitLoad(tabId,ms){
 const t0=Date.now();
 while(Date.now()-t0<ms){const t=await chrome.tabs.get(tabId).catch(()=>null);if(!t)return;if(t.status==="complete")return;await sleep(300)}
}
/* لقطة تلقائية للموقع: تفتح الرابط في تبويب، تلتقط الجزء الظاهر، تغلقه وتعيد التبويب إلى الأداة وترسل الصورة لنافذة التقرير */
async function shot(toolTab,windowId,url){
 const send=m=>chrome.tabs.sendMessage(toolTab,{type:"ipw-shot",...m}).catch(()=>{});
 let tab=null;
 try{
  if(!/^https?:\/\//i.test(url))throw new Error("رابط غير صالح");
  if(!(await chrome.permissions.contains({origins:["https://*/*","http://*/*"]})))throw new Error("فعّل «اللقطة التلقائية» من نافذة الإضافة أولاً");
  tab=await chrome.tabs.create({url,active:true,windowId});
  await waitLoad(tab.id,20000);await sleep(2500);
  const data=await chrome.tabs.captureVisibleTab(windowId,{format:"jpeg",quality:80});
  await chrome.tabs.remove(tab.id).catch(()=>{});tab=null;
  await chrome.tabs.update(toolTab,{active:true}).catch(()=>{});
  send({data});
 }catch(e){
  if(tab)await chrome.tabs.remove(tab.id).catch(()=>{});
  await chrome.tabs.update(toolTab,{active:true}).catch(()=>{});
  send({error:e.message||String(e)});
 }
}
chrome.runtime.onMessage.addListener((m,_s,reply)=>{
 if(m.cmd==="shot"&&_s.tab){shot(_s.tab.id,_s.tab.windowId,m.url);reply({});return true}
 if(m.cmd==="collect")collect(m.tabId).then(()=>reply({}));
 else if(m.cmd==="send")send().then(()=>reply({}));
 else if(m.cmd==="clear")chrome.storage.local.set({batch:{items:[],pages:[]},last:null,err:"",busy:""}).then(()=>setBadge(0)).then(()=>reply({}));
 else return false;
 return true;
});
chrome.runtime.onStartup.addListener(async()=>setBadge((await get()).batch.items.length));
