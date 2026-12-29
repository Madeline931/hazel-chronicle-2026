// Poses are in the rig's native coordinates. All channels have a neutral value,
// so switching mid-reaction cannot leave a brow, a tear or an eyelid behind.
export const channels = {
  lipInk:0,browBias:0, worry:0, smirk:0, purse:0, puff:0, irisSmall:0, doze:0,
  warmth:0, tears:0, shine:0, starEyes:0, sweat:0, gloom:0, steam:0, question:0, snooze:0
};
export const effects = {
  warmth:'鼻梁红晕',tears:'眼角泪光',shine:'星光',starEyes:'水光大眼',sweat:'汗滴',
  gloom:'眼部暗影',steam:'蒸汽',question:'问号',snooze:'睡眠符号'
};
export const neutral = {
  headX:0,headY:0,headZ:0,bodyX:0,bodyZ:0,leftEyeOpen:1,rightEyeOpen:1,eyeSmile:0,
  gazeX:0,gazeY:0,browEmotion:0,mouthOpen:0,mouthForm:.35,blush:0,armPose:0,...channels
};
export const names = {
  normal:'通常', smile:'开心笑', wink:'眨眼',tsun:'傲娇',blush:'害羞',sleep:'晚安',
  surprise:'惊讶',blank:'无语',sad:'委屈',proud:'得意',puzzled:'疑惑',giggle:'偷笑',
  pout:'气鼓鼓',panic:'慌张',focus:'认真',drowsy:'困倦',disdain:'嫌弃',eager:'期待',
  laugh:'大笑',scared:'惊恐',moved:'感动',dark:'黑化',fluster:'羞到冒烟',cry:'哭哭'
};
export const keys = '0123456789qwertyuiopasdf';
export const tiers = {tsun:['轻哼','嘴硬','破防'],blush:['微羞','躲闪','脸红']};
const eyes = (left,right=left)=>({leftEyeOpen:left,rightEyeOpen:right});
const pose = (x,y,z,open,brow,mouth,more={})=>({
  headX:x,headY:y,headZ:z,bodyX:x*.14,bodyZ:z*.18,...eyes(open),
  browEmotion:brow,mouthForm:mouth,...more
});
const holds = {
  normal:{},
  smile:pose(0,4,3.5,0,-.22,.93,{eyeSmile:1,blush:.27,armPose:.55}),
  wink:pose(-5.2,1.8,11.5,0,-.15,.55,{rightEyeOpen:1,eyeSmile:1,blush:.18,armPose:.5,gazeX:.16}),
  surprise:pose(0,5.5,0,1.13,-.95,0,{gazeY:.12,mouthOpen:.96,armPose:.88}),
  sleep:pose(-5,-13,14,0,-.08,-.14,{doze:1,purse:.32,gazeY:-.62,armPose:-.38,snooze:.9}),
  blank:pose(1,-2,0,.45,.04,-.05,{purse:.19,gazeY:-.17}),
  sad:pose(-3,-6,-4,.91,-.12,-.83,{worry:1,gazeY:.29,blush:.34,tears:.97,purse:.2,armPose:-.55}),
  proud:pose(9,10,-7,.74,.26,.55,{browBias:.87,smirk:.95,gazeX:-.48,gazeY:-.34,blush:.14}),
  puzzled:pose(-4,1,-14,.98,-.18,-.08,{rightEyeOpen:.8,browBias:-.94,mouthOpen:.36,purse:.63,question:1,gazeX:.28}),
  giggle:pose(7,-5,7,0,-.25,.92,{eyeSmile:1,smirk:.46,blush:.4,gazeX:-.42,armPose:-.29}),
  pout:pose(-7,1,4,.86,.84,-.98,{purse:.88,puff:1,gazeX:.2,blush:.54,armPose:-.5}),
  panic:pose(5,1,-5,1.1,-.56,-.75,{worry:.75,mouthOpen:.61,irisSmall:.41,sweat:1,armPose:.47}),
  focus:pose(0,-5,0,.83,.73,-.28,{gazeY:.23,armPose:-.15}),
  drowsy:pose(4,-7,-8,.37,-.08,-.14,{doze:.44,gazeY:-.35,mouthOpen:.34,purse:.47}),
  disdain:pose(-11,6,4,.52,.26,-.63,{rightEyeOpen:.65,browBias:-.62,gazeX:.93,gazeY:-.38,smirk:-.57}),
  cry:pose(0,-1.8,0,1.08,-.34,-.27,{worry:.24,purse:.055,blush:.34,gazeY:-.005,starEyes:1}),
  eager:pose(0,-3,4,1.12,-.64,.84,{blush:.33,shine:1,gazeY:.21,mouthOpen:.49,armPose:.46}),
  laugh:pose(1,8,-5,0,-.49,1,{eyeSmile:1,mouthOpen:1,blush:.45,armPose:.7}),
  scared:pose(-4,7,-4,1.15,-.87,-.88,{irisSmall:1,mouthOpen:.9,worry:.47,gloom:.45,sweat:.56,armPose:.65}),
  moved:pose(2,1,6,.91,-.37,.82,{worry:.69,gazeY:.22,tears:.86,shine:.37,blush:.47,warmth:.34}),
  dark:pose(0,-9,-3,.77,.11,.74,{gazeY:.63,smirk:.45,gloom:1,irisSmall:.54}),
  fluster:pose(-4,-8,6,0,.42,-.84,{purse:.8,puff:.43,blush:1,warmth:1,steam:1,armPose:-.77})
};
function special(id,level) {
  const i=level-1;
  if(id==='tsun')return pose([8,15,21][i],[3,6,8][i],[-2,-4,-6][i],[.83,.74,.7][i],
    [.32,.56,.67][i],[-.36,-.63,-.79][i],{gazeX:[.34,.64,.83][i],gazeY:-.14,
      browBias:.13*level,purse:.21*level,puff:.11*level,blush:[.25,.54,.81][i],
      warmth:.17*level,armPose:-.17*level});
  return pose([-4,-8,-12][i],[-5,-10,-14][i],[3,6,8][i],[.91,.83,.76][i],
    -.09*level,[.28,.39,.49][i],{gazeX:-.14*level,gazeY:-.09*level,
      worry:.17*level,purse:.10*level,blush:[.4,.72,.98][i],warmth:[.22,.53,.95][i],
      shine:.09*level,armPose:-.24*level});
}
// Timed beats are overrides of the held pose. Interpolation starts at the live pose.
export function makeTrack(id,level=2,from=neutral,winkLeft=true) {
  if(!Object.hasOwn(names,id))throw Error('Unknown expression '+id);
  const target={...neutral,...(tiers[id]?special(id,level):holds[id])};
  if(id==='wink'&&!winkLeft)Object.assign(target,eyes(1,0),{headX:5.2,headZ:-11.5,bodyX:.7,bodyZ:-2.1,gazeX:-.16});
  target.lipInk=['normal','wink','surprise'].includes(id)?0:1;
  const frames=[[0,Object.fromEntries(Object.keys(neutral).map(k=>[k,from[k]??neutral[k]]))]];
  const at=(t,overrides)=>frames.push([t,{...target,...overrides,lipInk:target.lipInk}]);
  let duration=.4;
  if(id==='tsun') {
    duration=[1.95,2.5,2.85][level-1];
    const beat=(ratio,p)=>at(duration*ratio,p);
    beat(.105,{...neutral,...eyes(1.08),browEmotion:-.37,mouthOpen:.32,mouthForm:0,headY:1.5});
    if(level===3)beat(.19,{...neutral,...eyes(1.11),headX:-3,gazeX:-.71,browEmotion:-.6,mouthOpen:.43,blush:.29});
    beat(.31,{headX:target.headX+4,headY:1,gazeX:.91,blush:target.blush*.48,warmth:0,...eyes(level===3?0:.53)});
    beat(.45,{headY:target.headY+1.5,gazeX:.87,...eyes(level===3?0:.69)});
    beat(.62,{gazeX:-.87,gazeY:.1,...eyes(.9,.83),browEmotion:.22,headX:target.headX-2});
    beat(.74,{gazeX:-.85,gazeY:.08,...eyes(.91,.85),browEmotion:.21,mouthForm:-.24,purse:.12});
    beat(.83,{...eyes(.01),gazeX:.31,headX:target.headX+1.8});
  } else if(id==='blush') {
    duration=[2.3,3,3.45][level-1];
    const beat=(ratio,p)=>at(duration*ratio,p);
    beat(.12,{...neutral,...eyes(1.07),browEmotion:-.4,mouthOpen:.28,blush:.12});
    beat(.32,{headY:target.headY-3,gazeY:-.82,gazeX:-.55,blush:target.blush*.53,warmth:.09,mouthForm:-.16,...eyes(.71)});
    beat(.43,{...eyes(0),headY:target.headY-4,gazeY:-.73,mouthForm:.05});
    beat(.50,{...eyes(0),headY:target.headY-4,gazeY:-.51,mouthForm:.22});
    beat(.69,{...eyes(.97),headY:target.headY-1,gazeX:.38,gazeY:.91,mouthForm:.55});
    beat(.8,{...eyes(.97),gazeX:.4,gazeY:.92,mouthForm:.54});
    beat(.93,{headY:target.headY-1.8,gazeX:-.57,gazeY:-.55,...eyes(.64)});
  } else if(id==='cry'){
    // Close briefly before the new reflections appear under the lids.
    duration=.86;
    at(.14,{...eyes(0),starEyes:0,headY:-3.6,browEmotion:-.1,blush:.16});
    at(.19,{...eyes(0),starEyes:1,headY:-3.6,blush:.19});
    at(.46,{...eyes(1.15),headY:.6,browEmotion:-.52,mouthForm:-.1,blush:.29});
  } else if(id==='sleep'){
    duration=3.25;
    at(.55,{...neutral,...eyes(.52),headZ:3,headY:-3,mouthForm:-.06,doze:.25,gazeY:-.36});
    at(.98,{...eyes(0),doze:.62,headZ:5,headY:-5,snooze:0});
    at(1.43,{...eyes(.43),headZ:6,headY:-4,mouthOpen:.39,snooze:0});
    at(2.18,{...eyes(0),headZ:10,headY:-15,snooze:0});
    at(2.72,{headZ:14,headY:-14,snooze:.16});
  } else if(id==='panic'){
    duration=1.3;
    at(.25,{headX:-7,gazeX:-.9,sweat:.13});
    at(.59,{headX:8,gazeX:1});
    at(.98,{headX:-5,gazeX:-.74});
  } else if(id==='dark'){
    duration=1.48;
    at(.53,{...eyes(0),mouthForm:0,gloom:.42});
    at(.91,{...eyes(0),mouthForm:.4});
  } else if(id==='fluster'){
    duration=1.36;
    at(.35,{...eyes(1.08),headY:1,blush:.46,steam:0,mouthOpen:.63,worry:.8});
    at(.8,{headY:-13,steam:.42});
  } else if(id==='puzzled'||id==='proud'||id==='pout'||id==='scared'){
    duration=.86;
    at(.38,{headZ:target.headZ*1.22,headY:target.headY+2,mouthOpen:id==='pout'?.27:target.mouthOpen});
  } else if(id==='drowsy'||id==='moved'||id==='sad')duration=1.1;
  else if(id==='wink'||id==='surprise')duration=.22;
  at(duration,{});
  return {id,level,frames,target,duration};
}
export function sample(track,time) {
  const {frames,target,duration,id}=track;
  if(time<duration){
    const n=frames.findIndex((f,i)=>i>0&&time<=f[0]);
    const [a,start]=frames[n-1], [b,end]=frames[n];
    const x=Math.max(0,(time-a)/(b-a)), s=x*x*(3-2*x);
    const result={};
    for(const k in target)result[k]=start[k]+(end[k]-start[k])*s;
    return result;
  }
  const p={...target},t=time-duration;
  const pulse=(period,width)=>Math.sin(Math.min(1,(t%period)/width)*Math.PI)**2;
  if(id==='giggle'||id==='laugh'){
    const v=pulse(2.6,1.4)*Math.sin(17*t);
    p.bodyZ+=v*.92;p.headY+=v*1.74;p.mouthOpen+=id==='laugh'?Math.min(0,v*.4):0;
    if(id==='giggle')p.smirk+=.22*v;
  }
  if(id==='drowsy'){const dip=pulse(4.4,3.1);p.headY-=dip*7;Object.assign(p,eyes(.37*(1-dip)));}
  if(id==='panic'){p.gazeX=Math.sin(t*6)*.62;p.headX+=p.gazeX*3;}
  if(id==='sad')p.mouthForm+=Math.sin(t*11)*.09;
  if(id==='tsun'||id==='blush'){
    const glance=pulse(id==='tsun'?7.7:8.9,1.48)*(t>2?1:0);
    if(id==='tsun')p.gazeX+=(-.76-p.gazeX)*glance;
    else {p.gazeY+=(.84-p.gazeY)*glance;p.gazeX+=(.36-p.gazeX)*glance;}
  }
  return p;
}
