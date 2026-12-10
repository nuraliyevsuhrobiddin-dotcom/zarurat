// Asks the server for ringing website calls while call reception is on. A worker keeps its
// timer running when the cabinet tab is in the background, where page timers are slowed down.
let timer=null,busy=false;

async function check(){
 if(busy)return;
 busy=true;
 try{
  const response=await fetch('/api/calls/incoming',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'});
  let data={};try{data=await response.json();}catch{}
  postMessage({ok:response.ok,status:response.status,data});
 }catch{
  postMessage({ok:false,status:0,data:{}});
 }finally{busy=false;}
}

onmessage=event=>{
 const message=event.data||{};
 if(message.type==='start'){
  clearInterval(timer);
  check();
  timer=setInterval(check,Math.max(2000,Number(message.interval)||5000));
 }else if(message.type==='stop'){
  clearInterval(timer);timer=null;
 }else if(message.type==='check')check();
};
