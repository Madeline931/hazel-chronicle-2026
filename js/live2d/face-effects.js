// Vector marks are rasterised once on first use, then drawn by the same
// WebGL camera and premultiplied pipeline in the controller and OBS.
function makeMark(e,name){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=name==='shade'?512:128;
  const g=canvas.getContext('2d');
  g.scale(canvas.width/100,canvas.height/100);
  g.lineJoin=g.lineCap='round';
  function path(d,fill,stroke,width){
    const p=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(p);}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
  }
  function soft(colour){
    const c=g.createRadialGradient(50,50,0,50,50,49);
    c.addColorStop(0,colour);c.addColorStop(.58,colour+'88');c.addColorStop(1,colour+'00');
    g.fillStyle=c;g.fillRect(0,0,100,100);
  }
  switch(name){
    case 'warm':soft('#ff7772');break;
    case 'shade':soft('#302646');break;
    case 'star':
      soft('#ffe8ad');
      path('M50 3 Q54 44 93 50 Q54 56 50 97 Q45 56 7 50 Q45 44 50 3Z','#fffef4','#ffe7b1',2);
      break;
    case 'tear':
      path('M6 42 Q38 56 74 24 C94 8 100 54 83 68 Q57 83 6 42Z','#c1e7ffcf','#869bb7',3);
      path('M19 47 Q46 58 74 31 M85 34 Q91 49 81 56',null,'#fff',7);
      path('M60 66 L66 65',null,'#fff',6);break;
    case 'drop':
      path('M53 6 C58 31 88 47 82 69 C76 102 20 99 18 67 Q15 50 53 6Z','#99d2ed','#f5ffff',5);
      path('M43 40 Q21 66 38 75',null,'#ffffff',8);break;
    case 'steam':
      path('M35 93 C81 57 4 48 52 11',null,'#d17a86aa',17);
      path('M35 91 C81 55 4 46 52 9',null,'#fff6f3',11);break;
    case 'question':
    case 'z':{
      const q=name==='question',d=q?'M24 30 C25 3 80 2 77 29 C76 48 48 41 49 65 M49 85 L49 86':'M18 22 Q46 17 82 20 L19 81 Q52 77 83 80';
      path(d,null,'#51435c99',23);path(d,null,'#fff',19);path(d,null,q?'#5c9b91':'#8b85b6',11);break;
    }
  }
  const gl=e.gl,tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

export function faceEffects(e,pass){
  const p=e.params,t=e.time,gl=e.gl;
  if(!e.hasNb3Head||!e.extraLayerById?.get('Extra_NB3_FaceBase')?.visible)return;
  function put(name,x,y,w,h,opacity,z=.72,rotation=0,masked=false){
    if(opacity<.008)return;
    e._marks??=new Map();
    if(!e._marks.has(name))e._marks.set(name,makeMark(e,name));
    // Large soft planes curve with the skin. Small marks follow the same local coordinates.
    const grid=name==='shade'||name==='warm'?'_skinGrid':'_markGrid';
    const n=grid==='_skinGrid'?10:2;
    const mesh=e[grid]??=e._createGridMesh([-.5,-.5,.5,.5],n,n);
    const cr=Math.cos(rotation),sr=Math.sin(rotation);
    for(let i=0;i<mesh.curPos.length;i+=2){
      const a=w*mesh.restPos[i], b=h*mesh.restPos[i+1];
      const [u,v]=e._deformHeadPoint(x+a*cr-b*sr,y+a*sr+b*cr,z,false);
      mesh.curPos[i]=u;mesh.curPos[i+1]=v;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.posBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.curPos);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(masked && e.maskTex){
      e._bindMaskedProgram(Math.min(1,opacity));
      gl.uniform2f(e.maskedLoc.eyeLight,0,1);
      gl.uniform1f(e.maskedLoc.starEyes,0);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,e._marks.get(name));
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,e.maskTex);
      e._drawDrawableMesh(mesh,e.maskedLoc);
      gl.activeTexture(gl.TEXTURE0);
    }else{
      e._bindTexProgram(Math.min(1,opacity));
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,e._marks.get(name));
      e._drawDrawableMesh(mesh,e.texLoc);
    }
  }
  if(pass==='skin'){
    put('warm',1025,512,192,51,.26*p.warmth);
    if(p.puff>.01)for(const s of [-1,1])put('warm',1025+s*106,531,66,43,p.puff*.23);
  }else if(pass==='iris_l'||pass==='iris_r'){
    if(p.shine<.008)return;
    const isLeft=pass==='iris_l', side=isLeft?'L':'R', s=isLeft?1:-1;
    if(!e.extraLayerById.get('Extra_NB3_Sclera'+side)?.visible)return;
    const sock=e.nb3HeadMeta?.sockets?.['eye_'+side.toLowerCase()];
    const sockCx=sock?sock.world_center[0]:(isLeft?1117:933);
    const sockCy=sock?sock.world_center[1]:467.5;
    const sockW=sock?sock.world_size[0]:77.6;
    const sockH=sock?sock.world_size[1]:52.6;
    const open=isLeft?p.leftEyeOpen:p.rightEyeOpen;
    const fade=Math.min(1,Math.max(0,(open-.22)*3));
    if(fade<.008)return;
    const glint=.84+.16*Math.sin(4*t+s);
    const yawNorm=Math.max(-1,Math.min(1,p.headX/30));
    const signedTurn=(sockCx<1025?-yawNorm:yawNorm);
    const eyeScaleX=1-.105*Math.max(0,signedTurn)+.025*Math.max(0,-signedTurn);
    const follow=(e._downwardIrisFollow?e._downwardIrisFollow(open):0)*.72;
    const gx=Math.max(-1,Math.min(1,p.gazeX))*sockW*.21;
    const gy=-Math.max(-1,Math.min(1,p.gazeY))*sockH*.22+follow;
    const sx=dx=>sockCx+(gx+dx)*eyeScaleX;
    put('star',sx(-8),sockCy+gy+3,19*glint*eyeScaleX,25*glint,p.shine*fade,.716,0,true);
    put('star',sx(8),sockCy+gy+10,9*eyeScaleX,12,p.shine*fade*.94,.716,.16,true);
  }else if(pass==='eyes'){
    put('shade',1025,422,342,183,p.gloom*.87);
    const yawNorm=Math.max(-1,Math.min(1,p.headX/30));
    for(const s of [-1,1]){
      const side=s>0?'L':'R',cx=e.nb3HeadMeta.sockets['eye_'+side.toLowerCase()].world_center[0];
      if(!e.extraLayerById.get('Extra_NB3_Sclera'+side)?.visible)continue;
      const open=s>0?p.leftEyeOpen:p.rightEyeOpen;
      const fade=Math.min(1,Math.max(0,(open-.4)*3));
      const glint=.84+.16*Math.sin(4*t+s);
      const signedTurn=(cx<1025?-yawNorm:yawNorm);
      const eyeScaleX=1-.105*Math.max(0,signedTurn)+.025*Math.max(0,-signedTurn);
      put('tear',cx+s*20*eyeScaleX,491-(1-open)*14,37*s*eyeScaleX,19,p.tears*fade,.733);
      put('star',cx+s*28*eyeScaleX,490-(1-open)*14,9*eyeScaleX,12,p.tears*fade*glint,.734);
    }
  }else{
    const bob=Math.sin(t*2.8);
    put('question',1216,252+5*bob,72,79,p.question,1,.24+.06*bob);
    put('drop',861,387+5*bob,32,44,p.sweat,1.06,.22);
    for(let j=0;j<3;j++){
      const phase=(t*.52+j*.27)%1;
      put('steam',935+88*j+5*bob,236-66*phase,48,58,p.steam*Math.sin(Math.PI*phase),1,.12*(j-1));
      const size=34+j*10;
      put('z',1082+j*40,267-j*40+6*Math.sin(t*1.8-j*.52),size,size,
        p.snooze*(.8+.2*Math.sin(t*1.8-j*.73)),1,-.18+j*.14);
    }
  }
}

// The thin closed-lip texture is kept for neutral/wink. Shape the emotional
// line in model space, including the lifted corner and the twin peaks of a pout.
export function expressionLips(e,alpha){
  if(alpha<.005)return;
  const p=e.params, gl=e.gl, yaw=p.headX/30;
  const [cx,cy]=e.nb3HeadMeta.mouthCenter;
  const pts=e._lipPos??=new Float32Array(33*4*2);
  const col=e._lipCol??=new Float32Array(33*4*4);
  let pi=0, ci=0;
  const w=(19.5+3.6*Math.max(0,p.mouthForm)-7.4*p.purse-3.8*p.starEyes)*(1-.08*Math.abs(yaw));
  const scale=e.refHeight/(Math.min(e.canvas.width,e.canvas.height)*e.zoom);
  const soft=Math.min(2.2,Math.max(.38,.6*scale));
  for(let i=0;i<=32;i++){
    const u=i/16-1, a=Math.abs(u), smile=p.mouthForm;
    const x=cx+w*u+4.2*yaw;
    const y=cy+(smile>0?6:5.5)*smile*(.37-u*u)-p.smirk*(4.6*u+2.2*u*u)
      +p.purse*2.05*Math.cos(5.95*u)+p.worry*1.25*Math.cos(5.1*u);
    const width=(.52+.20*a+.23*p.purse)*Math.min(1,(1.04-a)*7);
    const strength=alpha*(.79+.21*a)*(1-.28*Math.exp(-u*u/.024));
    for(const off of [-width-soft,-Math.max(0,width-soft),Math.max(0,width-soft),width+soft]){
      const [xx,yy]=e._deformHeadPoint(x,y+off,.75,false);
      pts[pi++]=xx;pts[pi++]=yy;
      col[ci++]=.425;col[ci++]=.206;col[ci++]=.218;
      col[ci++]=Math.abs(off)>width?0:strength*Math.min(1,width/soft);
    }
  }
  const mesh=e._lipStrip??=e._createGridMesh([0,0,1,1],3,32);
  e._bindColorProgram();
  for(const [buf,loc,data,n] of [[e.dynPosBuf,e.colorLoc.pos,pts,2],[e.dynColBuf,e.colorLoc.color,col,4]]){
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,0,0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.triBuf);
  gl.drawElements(gl.TRIANGLES,mesh.indexCount,gl.UNSIGNED_SHORT,0);
}
