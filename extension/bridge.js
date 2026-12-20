/* جسر بين صفحة الأداة والإضافة (نفس المتصفح فقط؛ لا شبكة) */
if(!window.__ipwBridge){
 window.__ipwBridge=true;
 chrome.runtime.onMessage.addListener((m,_s,reply)=>{
  if(m&&m.type==="ipw-products"){window.postMessage({type:"ipw-products",data:m.data},location.origin);reply({ok:true})}
  else if(m&&m.type==="ipw-shot"){window.postMessage({type:"ipw-shot",data:m.data,error:m.error},location.origin);reply({ok:true})}
 });
 window.addEventListener("message",e=>{
  const m=e.data;if(e.source!==window||e.origin!==location.origin||!m)return;
  if(m.type==="ipw-ext-ping")window.postMessage({type:"ipw-ext-ready"},location.origin);
  else if(m.type==="ipw-shot-request")chrome.runtime.sendMessage({cmd:"shot",url:String(m.url||"")}).catch(()=>{});
 });
 window.postMessage({type:"ipw-ext-ready"},location.origin);
}
