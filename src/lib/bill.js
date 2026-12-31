import{S,T,discOf,isDisc,karN,karT,khata,period,retd}from'./state.js';
/* ---------- Bills (Urdu) ---------- */
const URM={'Bareek rait':'باریک ریت','Moti rait':'موٹی ریت','Crush':'کرش','Mitti':'مٹی','Malba':'ملبہ','Pain':'پین','Bestway cement':'بیسٹ وے سیمنٹ','Cherat cement':'چراٹ سیمنٹ'};
const URL2={'Half Trolley':'آدھی ٹرالی','Full Trolley':'پوری ٹرالی','Half Loader':'آدھا لوڈر','Full Loader':'پورا لوڈر','Half n Half Trolley':'ہاف اینڈ ہاف ٹرالی','Half n Half Loader':'ہاف اینڈ ہاف لوڈر','Bag':'بوری','Piece':'عدد'};
const urM=m=>(S.rates[m]||{}).ur||URM[m]||(String(m).startsWith('Block ')?'بلاک '+m.slice(6):m);
const dmy=s=>String(s).split('-').reverse().join('-');
const n0=n=>Math.round(Number(n)||0).toLocaleString('en-US');
const itemUr=o=>{if(String(o.load).startsWith('Half n Half')&&o.mat2)return 'آدھی '+urM(o.mat)+' آدھی '+urM(o.mat2)+' · '+(o.load.endsWith('Loader')?'لوڈر':'ٹرالی');return urM(o.mat)+(o.mat2?' + '+urM(o.mat2):'')+' · '+(URL2[o.load]||o.load)};
const karRow=(o,p)=>karT(o)?[{d:p+'کرایہ',q:o.kl?karN(o):'',r:o.kl?Number(o.kar):'',a:karT(o)}]:[];
function orderRows(o,withDate){const p=withDate?dmy(o.date)+' · ':'';const r=[{d:p+itemUr(o),q:o.qty,r:o.rate,a:o.qty*o.rate}];r.push(...karRow(o,p));if(o.pay==='Cash'&&discOf(o))r.push({d:p+'رعایت',q:'',r:'',a:-discOf(o)});const rt=retd(o);if(rt)r.push({d:p+'واپس بوریاں',q:rt,r:o.rate,a:-rt*o.rate});return r}
const rsum=r=>r.reduce((s,x)=>s+Number(x.a),0);
const balOf=n=>(khata().find(r=>r.name===n)||{bal:0}).bal;
const balRow=n=>{const v=balOf(n);return v<0?['کھاتہ میں ایڈوانس',-v]:['کھاتہ میں کل بقایا',v]};
export function billOrder(o){const rows=orderRows(o);const t=[['کل رقم',rsum(rows),1]];if(o.pay==='Khata')t.push(balRow(o.name));return {kind:'بل',no:o.id,name:o.name,date:o.date,rows,tot:t,pay:o.pay==='Cash'?'نقد':'کھاتہ',file:'Bill '+o.id+' '+o.name}}
export function billDay(name,date){const os=S.orders.filter(o=>o.name===name&&o.date===date);const rw=a=>[].concat(...a.map(o=>orderRows(o)));const rows=rw(os),ks=os.filter(o=>o.pay==='Khata'),cs=os.filter(o=>o.pay==='Cash'),t=[];
  if(ks.length&&cs.length)t.push(['نقد',rsum(rw(cs))],['کھاتہ',rsum(rw(ks))]);t.push(['کل رقم',rsum(rows),1]);if(ks.length)t.push(balRow(name));
  return {kind:'بل',no:'',name,date,rows,tot:t,pay:!ks.length?'نقد':!cs.length?'کھاتہ':'نقد + کھاتہ',file:'Bill '+name+' '+date}}
export function billKhata(name,from='',to=''){const rows=[],p0=period(name,from,to),tk=p0.added,pd=p0.paid,bal=p0.end,cut=from||(to&&to<T);
  if(from)rows.push({d:dmy(from)+' سے پہلے کا '+(p0.open<0?'ایڈوانس':'بقایا'),q:'',r:'',a:p0.open,b:p0.open});
  p0.rows.forEach(({o,r,c,date,amt,bal})=>{const p=date?dmy(date)+' · ':'',last=a=>{a[a.length-1].b=bal;rows.push(...a)};
    if(r)last([{d:p+'واپس بوریاں · '+urM(o.mat),q:r.q,r:o.rate,a:amt}]);
    else if(o)last([{d:p+itemUr(o),q:o.qty,r:o.rate,a:o.qty*o.rate}].concat(karRow(o,p)));
    else if(isDisc(c))last([{d:p+'رعایت'+(c.what?' · '+c.what:''),q:'',r:'',a:amt}]);
    else last([{d:!date?(amt<0?'سابقہ ایڈوانس':'سابقہ بقایا'):p+(c.cat==='Khata payment'?'وصولی'+(c.what?' · '+c.what:''):c.what||'خریداری'),q:'',r:'',a:amt}])});
  const till=to&&to<T?' ('+dmy(to)+' تک)':'',end=dmy(to||T),span=from?dmy(from)+' سے '+end+' تک':cut?end+' تک':'';
  return {kind:'کھاتہ اسٹیٹمنٹ',no:'',name,date:T,rows,bal:1,span,due:p0.open+tk-p0.off,tot:[...(from?[[p0.open<0?'پچھلا ایڈوانس':'پچھلا بقایا',Math.abs(p0.open)]]:[]),['کل رقم',tk],...(p0.off?[['رعایت',p0.off]]:[]),['کل وصولی',pd],[(bal<0?'ایڈوانس جمع':'بقایا')+till,Math.abs(bal),1]],pay:'',file:'Khata '+name+' '+(cut?(from||'start')+' to '+(to||T):T)}}
function paidify(b){const big=(b.tot.find(r=>r[2])||b.tot[b.tot.length-1])[1];let tot;if(b.kind==='کھاتہ اسٹیٹمنٹ'){const tk=b.due;tot=[['کل رقم',tk],['کل وصولی',tk],['بقایا',0,1]]}else{tot=b.tot.filter(r=>r[2]||r[0]==='نقد'||r[0]==='کھاتہ').concat([['وصول شدہ',big],['بقایا',0]])}return {...b,kind:b.kind==='بل'?'رسید':b.kind,tot,pay:b.pay?'ادا شدہ':'',paid:1}}
const BLUE='#2f3a9c',FN='"Noto Nastaliq Urdu",serif',FB='"Noto Naskh Arabic","Noto Nastaliq Urdu",serif';
export const SS={on:true,sign:'',stamp:'none'};try{Object.assign(SS,JSON.parse(localStorage.getItem('bbm-ss'))||{})}catch(e){}
if(SS.stamp==='auto')SS.stamp='none';
// false when this browser has no room for the picture
export const ssSave=()=>{try{localStorage.setItem('bbm-ss',JSON.stringify(SS));return true}catch(e){return false}};
const IMC={};const loadImg=src=>IMC[src]||(IMC[src]=new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>{delete IMC[src];rej()};i.src=src}));
export function trimC(c){const x=c.getContext('2d'),w=c.width,h=c.height,d=x.getImageData(0,0,w,h).data;let a=w,b=h,r=-1,t=-1;for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(d[(yy*w+xx)*4+3]>12){if(xx<a)a=xx;if(xx>r)r=xx;if(yy<b)b=yy;if(yy>t)t=yy}if(r<0)return null;const m=6;a=Math.max(0,a-m);b=Math.max(0,b-m);r=Math.min(w-1,r+m);t=Math.min(h-1,t+m);const o=document.createElement('canvas');o.width=r-a+1;o.height=t-b+1;o.getContext('2d').drawImage(c,a,b,o.width,o.height,0,0,o.width,o.height);return o}
export async function cleanPhoto(file){const u=URL.createObjectURL(file);try{const im=await loadImg(u);const s=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);const x=c.getContext('2d');x.drawImage(im,0,0,c.width,c.height);const id=x.getImageData(0,0,c.width,c.height),d=id.data,L=[];for(let i=0;i<d.length;i+=16)L.push(d[i]*.3+d[i+1]*.59+d[i+2]*.11);L.sort((p,q)=>p-q);const bg=L[Math.floor(L.length*0.7)]||255,hi=bg*0.85,lo=bg*0.6;for(let i=0;i<d.length;i+=4){const l=d[i]*.3+d[i+1]*.59+d[i+2]*.11;if(l>=hi)d[i+3]=0;else if(l>lo)d[i+3]=Math.round(d[i+3]*(hi-l)/(hi-lo))}x.putImageData(id,0,0);const o=trimC(c);return o?o.toDataURL('image/png'):''}finally{URL.revokeObjectURL(u);delete IMC[u]}}
export async function drawBill(b,narrow,paid){
  if(paid)b=paidify(b);
  try{await Promise.all([document.fonts.load('700 40px '+FN,'بیسٹ'),document.fonts.load('400 20px '+FB,'نام'),document.fonts.load('700 20px '+FB,'نام'),document.fonts.load('700 20px Inter','0')])}catch(e){}
  let sgImg=null,stImg=null;if(SS.on){try{if(SS.sign)sgImg=await loadImg(SS.sign)}catch(e){}try{if(SS.stamp&&String(SS.stamp).startsWith('data:'))stImg=await loadImg(SS.stamp)}catch(e){}}
  const ss=true;
  const W=narrow?576:1240,P=narrow?18:60,f=narrow?23:30,bw=W-2*P;
  const c=document.createElement('canvas'),x=c.getContext('2d');
  const run=draw=>{
    let y=P;
    const tx=(s,X,Y,font,col,al,dir)=>{x.font=font;x.direction=dir||'rtl';x.textAlign=al||'right';x.textBaseline='alphabetic';if(draw){x.fillStyle=col||'#111';x.fillText(String(s),X,Y)}return x.measureText(String(s)).width};
    const wrap=(s,font,mw)=>{x.font=font;x.direction='rtl';const L=[];let cur='';String(s).split(' ').forEach(w=>{const t=cur?cur+' '+w:w;if(x.measureText(t).width>mw&&cur){L.push(cur);cur=w}else cur=t});if(cur)L.push(cur);return L};
    const rr=(X,Y,w,h,r,fill,stroke)=>{if(!draw)return;x.beginPath();if(x.roundRect)x.roundRect(X,Y,w,h,r);else x.rect(X,Y,w,h);if(fill){x.fillStyle=fill;x.fill()}if(stroke){x.strokeStyle=stroke;x.lineWidth=2;x.stroke()}};
    const hl=(Y,col,lw)=>{if(!draw)return;x.strokeStyle=col;x.lineWidth=lw||1;x.beginPath();x.moveTo(P,Y);x.lineTo(W-P,Y);x.stroke()};
    if(draw){x.fillStyle='#fff';x.fillRect(0,0,W,c.height)}
    const tf=narrow?46:96;
    y+=tf*1.3;tx('بیسٹ بلڈنگ میٹیریل',W/2,y,'700 '+tf+'px '+FN,BLUE,'center');
    y+=f*1.9;tx('شینکہ',W/2,y,'700 '+f+'px '+FN,BLUE,'center');
    y+=f*1.4;
    const sz=narrow?20:28,sf='400 '+sz+'px '+FB,lh=sz*1.9,pi=narrow?12:24;
    const lines=wrap('ہمارے ہاں ہر سائز کے بلاک، کرش، ریت، اینٹ، پین کرش باریت دستیاب ہے نیز برائے ڈیلیوری ڈمپر اور ٹرالی بھی دستیاب ہے',sf,bw-2*pi);
    const bh=lines.length*lh+pi;rr(P,y,bw,bh,12,null,BLUE);
    lines.forEach((l,i)=>tx(l,W/2,y+pi/2+lh*(i+0.7),sf,'#1c2366','center'));
    y+=bh+(narrow?14:24);
    const pf='700 '+(narrow?24:36)+'px Inter,Arial,sans-serif',ph='0307-9129221 / 0316-5047457';x.font=pf;
    const pw=Math.min(bw,x.measureText(ph).width+(narrow?24:64)),phh=narrow?40:60;
    rr((W-pw)/2,y,pw,phh,phh/2,BLUE);tx(ph,W/2,y+phh*0.68,pf,'#fff','center','ltr');
    y+=phh+(narrow?10:20);
    const bf='700 '+f+'px '+FB,nf='400 '+f+'px '+FB,rl=f*1.75;
    y+=rl;tx(b.kind+(b.no?' نمبر '+b.no:''),W-P,y,bf,BLUE);tx('تاریخ: '+dmy(b.date),P,y,nf,'#111','left');
    y+=rl;tx('نام: '+b.name,W-P,y,bf,'#111');if(b.pay)tx('ادائیگی: '+b.pay,P,y,nf,'#111','left');
    if(b.span){y+=rl;tx('مدت: '+b.span,W-P,y,nf,'#111')}
    y+=f*0.8;hl(y,BLUE,2);
    const wb=b.bal&&!b.paid,cw=wb?(narrow?[0.34,0.1,0.14,0.21,0.21]:[0.4,0.1,0.14,0.18,0.18]):narrow?[0.42,0.14,0.2,0.24]:[0.5,0.13,0.17,0.2],xs=[];let cx=W-P;cw.forEach(p=>{xs.push(cx);cx-=p*bw});
    const ctr=i=>xs[i]-cw[i]*bw/2,amX=xs[3]-(narrow?4:10)-0,amR=xs[3]-(narrow?2:6),blR=wb?xs[4]-(narrow?2:6):0;
    y+=rl;tx('تفصیل',xs[0],y,bf,BLUE);tx('تعداد',ctr(1),y,bf,BLUE,'center');tx('ریٹ',ctr(2),y,bf,BLUE,'center');tx('رقم',amR,y,bf,BLUE,'right');if(wb)tx('بقایا',blR,y,bf,BLUE,'right');
    y+=f*0.7;hl(y,BLUE,1.5);
    const nfL='400 '+(wb&&narrow?19:f)+'px Inter,Arial,sans-serif';
    b.rows.forEach(r=>{const ls=wrap(r.d,nf,cw[0]*bw-(narrow?8:16));const y0=y;
      ls.forEach((l,i)=>tx(l,xs[0],y0+rl*(i+1)-f*0.2,nf,'#111'));
      const by=y0+rl-f*0.2;
      if(r.q!=='')tx(n0(r.q),ctr(1),by,nfL,'#111','center','ltr');
      if(r.r!=='')tx(n0(r.r),ctr(2),by,nfL,'#111','center','ltr');
      tx((r.a<0?'−':'')+n0(Math.abs(r.a)),amR,by,nfL,r.a<0?'#b3261e':'#111','right','ltr');
      if(wb&&r.b!==undefined)tx((r.b<0?'−':'')+n0(Math.abs(r.b)),blR,by,nfL,'#111','right','ltr');
      y=y0+rl*ls.length+f*0.45;hl(y,'#c9cde6',1)});
    y+=f*0.4;const yS=y;
    b.tot.forEach(([lab,v,big])=>{y+=rl*(big?1.15:1);const lf=big?'700 '+Math.round(f*1.15)+'px '+FB:nf,vf=(big?'700 ':'600 ')+Math.round(big?f*1.15:f)+'px Inter,Arial,sans-serif';
      tx(lab,xs[1],y,lf,big?BLUE:'#111');tx(n0(v),amR,y,vf,big?BLUE:'#111','right','ltr')});
    y+=f*0.8;hl(y,BLUE,2);
    if(b.paid&&draw){const pf=narrow?36:68,cx=xs[0]-cw[0]*bw/2,cy=(yS+y)/2,G='#1f8a4c';x.save();x.translate(cx,cy);x.rotate(-0.12);x.globalAlpha=0.9;x.font='700 '+pf+'px '+FN;x.direction='rtl';x.textAlign='center';x.textBaseline='alphabetic';const tw=x.measureText('ادا شدہ').width,bwd=tw+pf*1.2,bh=pf*2.2;x.strokeStyle=G;x.fillStyle=G;x.lineWidth=narrow?3:5;x.beginPath();if(x.roundRect)x.roundRect(-bwd/2,-bh/2,bwd,bh,pf*0.2);else x.rect(-bwd/2,-bh/2,bwd,bh);x.stroke();x.fillText('ادا شدہ',0,pf*0.25);x.font='800 '+Math.round(pf*0.36)+'px Inter,Arial,sans-serif';x.direction='ltr';x.fillText('PAID',0,pf*0.85);x.restore()}
    const fh=ss?(narrow?120:210):0;
    y+=rl*2.2+fh;const lw=tx('دستخط: ______________',W-P,y,nf,'#111');x.font=nf;const lb=x.measureText('دستخط: ').width;tx('شکریہ',P,y,bf,BLUE,'left');
    if(draw&&ss){const scx=P+bw*(narrow?0.3:0.34),scy=y-fh*0.45-f*0.2;
      if(stImg){const sw=narrow?180:320,sh=sw*0.75,k=Math.min(sw/stImg.width,sh/stImg.height),iw=stImg.width*k,ih=stImg.height*k;x.save();x.globalAlpha=0.92;x.drawImage(stImg,scx-iw/2,scy-ih/2,iw,ih);x.restore()}
      if(sgImg){const bx=Math.max(lw-lb,bw*0.3),bh=fh+f*0.6,k=Math.min(bx/sgImg.width,bh/sgImg.height),iw=sgImg.width*k,ih=sgImg.height*k,right=W-P-lb;x.drawImage(sgImg,right-bx/2-iw/2,y-f*0.25-ih,iw,ih)}}
    return y+P;
  };
  c.width=W;c.height=Math.ceil(run(false));run(true);return c;
}
