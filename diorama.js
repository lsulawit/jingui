/* A small orthographic scene, drawn locally so the map also works offline. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const palettes = [
    {grass:'#93ae74', ledge:'#b8ab81', stone:'#688178', deep:'#505d59',
      tile:'#368776', eaves:'#243e3c', wood:'#976345', trim:'#edcc83', jade:'#66e8bb'},
    {grass:'#9d9d83', ledge:'#b7a590', stone:'#817a87', deep:'#575265',
      tile:'#766695', eaves:'#413d55', wood:'#846352', trim:'#e9bf85', jade:'#c2a3ff'},
    {grass:'#a9b07b', ledge:'#c3a681', stone:'#94816d', deep:'#615c58',
      tile:'#ac7952', eaves:'#554339', wood:'#955837', trim:'#f6cd7b', jade:'#ffd27e'}
  ];

  function color(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const channel = v => Math.round(k > 1 ? v + (255-v)*(k-1)*.61 : v*k);
    return 'rgb('+channel(n>>16)+','+channel((n>>8)&255)+','+channel(n&255)+')';
  }
  function generator(seed) {
    let n = seed >>> 0;
    return () => { n = (Math.imul(n,1664525)+1013904223) >>> 0; return n/4294967296; };
  }
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
  function face(scene, points, base, outward, bias = 0) {
    const [a,b,c] = points;
    const u = b.map((v,i)=>v-a[i]), v = c.map((q,i)=>q-a[i]);
    const n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const d = Math.hypot(...n) || 1;
    const sign = n.reduce((sum,q,i)=>sum+q*outward[i],0)<0 ? -1 : 1;
    for(let i=0;i<3;i++) n[i] = sign*n[i]/d;
    const shade=.83+.25*n[1]-.21*n[0]+.085*n[2];
    scene.push({p:points,n,col:color(base,clamp(shade,.61,1.29)),bias});
  }
  function line(scene, points, col, width = .012, bias = .004) {
    scene.push({p:points,col,width,bias});
  }
  function rings(scene, lower, upper, col, cx, cz, triangles) {
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length;
      const normal=[lower[i][0]+lower[j][0]-2*cx,0,lower[i][2]+lower[j][2]-2*cz];
      if(triangles){
        face(scene,[lower[i],lower[j],upper[i]],col,normal);
        face(scene,[upper[i],lower[j],upper[j]],col,normal);
      }else face(scene,[lower[i],lower[j],upper[j],upper[i]],col,normal);
    }
  }
  function box(scene,x,y,z,w,h,d,col,top=col) {
    const low=[[x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d]];
    const high=low.map(([a,b,c])=>[a,b+h,c]);
    rings(scene,low,high,col,x,z);
    face(scene,high,top,[0,1,0]);
  }
  function column(scene,x,z,y0,y1,r,col) {
    const corners=6;
    const lower=Array.from({length:corners},(_,i)=>[x+r*Math.cos(i*TAU/corners),y0,z+r*Math.sin(i*TAU/corners)]);
    const upper=lower.map(([a,,b])=>[a,y1,b]);
    rings(scene,lower,upper,col,x,z);
    face(scene,upper,col,[0,1,0]);
  }
  // A curved eave is made of independent quads, each with its own sunlit face.
  function roof(scene,x,y,z,w,d,rise,pal) {
    const perimeter = [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
    function ring(fx,fz,dy,curl) {
      return perimeter.map(([a,b])=>[x+w*fx*a,y+dy+curl*Math.abs(a*b),z+d*fz*b]);
    }
    const curl=Math.min(.078,w*.225);
    const eave=ring(1,1,0,curl), lip=ring(1,1,-Math.min(.038,w*.14),curl);
    const mid=ring(.57,.54,rise*.43,curl*.29), ridge=ring(.29,.12,rise,0);
    face(scene,lip,pal.eaves,[0,-1,0]);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      const norm=[(eave[i][0]+eave[j][0]-2*x)*.6,1,(eave[i][2]+eave[j][2]-2*z)*.6];
      face(scene,[lip[i],lip[j],eave[j],eave[i]],pal.eaves,[norm[0],0,norm[2]]);
      face(scene,[eave[i],eave[j],mid[j],mid[i]],pal.tile,norm);
      face(scene,[mid[i],mid[j],ridge[j],ridge[i]],pal.tile,norm);
      line(scene,[eave[i],eave[j]],pal.trim,.012);
      if(i%2===0){
        line(scene,[eave[i],mid[i],ridge[i]],pal.trim,.014);
        const lift=[x+(eave[i][0]-x)*1.05,eave[i][1]+Math.min(.046,w*.14),z+(eave[i][2]-z)*1.05];
        line(scene,[eave[i],lift],pal.trim,.015);
      }
      for(const t of [.35,.69]){
        const a=mix(eave[i],eave[j],t),b=mix(mid[i],mid[j],t),c=mix(ridge[i],ridge[j],t);
        a[1]+=.004;b[1]+=.004;c[1]+=.004;
        line(scene,[a,b,c],'rgba(240,227,181,.30)',.006);
      }
    }
    face(scene,ridge,pal.trim,[0,1,0]);
    line(scene,[[x-w*.31,y+rise+.017,z],[x+w*.31,y+rise+.017,z]],pal.trim,.023);
  }
  function pavilion(scene,x,z,w,d,levels,pal,steeple) {
    let y=.082;
    box(scene,x,.022,z,w*1.13,.048,d*1.17,'#9b9481','#e4d4ab');
    box(scene,x,.07,z,w*1.02,.033,d*1.05,'#a99980','#d5c8a8');
    const firstWidth=w;
    for(let k=0;k<levels;k++){
      const tall=(k===0 ? .235 : .173)*(firstWidth/.36)**.35;
      box(scene,x,y,z,w*.76,tall,d*.70,pal.wood);
      box(scene,x,y+tall*.15,z+d*.704,w*.60,tall*.70,.007,'#5c5249','#705642');
      for(let a=-2;a<=2;a++){
        const u=w*.225*a;
        line(scene,[[x+u,y+tall*.14,z+d*.73],[x+u,y+tall*.83,z+d*.73]],pal.trim,.012,.012);
      }
      line(scene,[[x-w*.66,y+tall*.59,z+d*.73],[x+w*.66,y+tall*.59,z+d*.73]],pal.trim,.009,.013);
      for(const h of [-1,1]) for(const j of [-1,1]){
        column(scene,x+h*w*.93,z+j*d*.89,y,y+tall,w*.055,pal.wood);
        box(scene,x+h*w*.93,y+tall*.85,z+j*d*.89,w*.09,tall*.12,d*.10,pal.trim);
      }
      box(scene,x,y+tall*.91,z,w*.99,tall*.10,d*.99,pal.eaves);
      const rise=.15*(w/.34)**.51;
      roof(scene,x,y+tall+.035,z,w*1.20,d*1.29,rise,pal);
      y+=tall+.035+rise*.74;
      w*=.67;d*=.68;
    }
    if(steeple){
      column(scene,x,z,y+.013,y+.125,.015,pal.trim);
      crystal(scene,x,y+.122,z,.030,.080,pal.trim);
    }
  }
  function crystal(scene,x,y,z,r,h,col) {
    const ring=Array.from({length:5},(_,i)=>[x+r*Math.cos(i*TAU/5+.2),y+h*.45,z+r*Math.sin(i*TAU/5+.2)]);
    for(let i=0;i<5;i++){
      const j=(i+1)%5,n=[ring[i][0]+ring[j][0]-2*x,.3,ring[i][2]+ring[j][2]-2*z];
      face(scene,[ring[i],ring[j],[x,y+h,z]],col,[n[0],.04,n[2]]);
      face(scene,[ring[i],ring[j],[x,y,z]],col,[n[0],-.04,n[2]]);
    }
  }
  function foliage(scene,x,y,z,r,h,col,random) {
    const lower=[],belt=[],upper=[];
    for(let j=0;j<7;j++){
      const a=j*TAU/7,variation=.88+random()*.20;
      const dx=r*variation*Math.cos(a),dz=r*variation*Math.sin(a)*.75;
      lower.push([x+dx*.64,y-h*.15,z+dz*.64]);
      belt.push([x+dx,y+h*.02+random()*.016,z+dz]);
      upper.push([x+dx*.61,y+h*.62,z+dz*.60]);
    }
    rings(scene,lower,belt,col,x,z);rings(scene,belt,upper,col,x,z);
    for(let j=0;j<7;j++)face(scene,[upper[j],upper[(j+1)%7],[x-r*.10,y+h,z]],col,[0,1,0]);
  }
  function pine(scene,x,z,size,pal,random,lean) {
    const b=[x,.045,z], m=[x+lean*.045,.045+size*.48,z], t=[x-lean*.044,.045+size*.97,z+.018];
    line(scene,[b,m,t],'#554c38',.037);
    const lobes=[[-.19,.42,.46],[.23,.57,.34],[-.12,.74,.34],[.03,.94,.27]];
    for(let i=0;i<lobes.length;i++){
      const [u,v,r]=lobes[i],tip=[x+lean*u*size,.04+v*size,z-.01+i*.007];
      line(scene,[mix(m,t,clamp((v-.42)*1.85,0,1)),tip],'#66513b',.022);
      foliage(scene,tip[0],tip[1],tip[2],r*size,.14*size,i%2?'#528275':'#426f63',random);
    }
  }
  function islandGarden(scene,index,random) {
    // Small, asymmetric gardens break the silhouette of the cut stone court.
    const gardens=[
      [[-.61,.35,.15],[.59,.24,.13],[-.61,-.35,.11]],
      [[.55,.17,.13],[-.49,-.34,.13],[.14,-.59,.10]],
      [[-.61,.31,.13],[.62,.13,.15],[-.24,-.54,.10]]
    ][index];
    for(const [x,z,r] of gardens){
      const ground=[];
      for(let j=0;j<7;j++){
        const a=TAU*j/7;
        ground.push([x+Math.cos(a)*r*(1.40+.22*random()),.049,z+Math.sin(a)*r*.78]);
      }
      face(scene,ground,'#788e65',[0,1,0]);
      foliage(scene,x-.035,.055,z,r*.65,r*.63,'#83977f',random);
      foliage(scene,x+r*.4,.065,z-r*.23,r*.45,r*.58,'#baad91',random);
      for(let j=0;j<4;j++){
        const xx=x+r*(random()*1.5-.64),zz=z+r*(random()-.35),h=.04+random()*.044;
        const tip=[xx+h*.30,.05+h,zz-.01];
        face(scene,[[xx-.013,.052,zz],[xx+.014,.052,zz+.01],tip],'#799466',[0,.1,1]);
      }
    }
  }
  function makeIsland(index,active) {
    const random=generator(823+index*991),pal=palettes[index],land=[],objects=[];
    const count=15,top=[],rim=[],mid=[],low=[];
    for(let i=0;i<count;i++){
      const a=i*TAU/count+.055;
      const radius=.90+random()*.10, x=radius*Math.cos(a),z=radius*Math.sin(a)*.87;
      const drop=random();
      top.push([x,.020+random()*.028,z]);
      rim.push([x*1.01,-.09-drop*.045,z*1.01]);
      mid.push([x*(.78+random()*.19),-.32-drop*.22,z*(.79+random()*.13)]);
      low.push([x*(.27+random()*.32)+.02,-.66-drop*.20,z*(.32+random()*.21)]);
    }
    const tip=[.085,-.98,-.042];
    rings(land,rim,top,pal.ledge,0,0,true);
    rings(land,mid,rim,pal.stone,0,0,true);
    rings(land,low,mid,pal.deep,0,0,true);
    for(let i=0;i<count;i++){
      const j=(i+1)%count;
      face(land,[low[i],low[j],tip],pal.stone,[low[i][0],-.6,low[i][2]]);
      face(land,[top[i],top[j],[0,.037,0]],pal.grass,[0,1,0]);
      if(i%2===0) line(land,[mix(rim[i],rim[j],.14),mix(mid[i],mid[j],.29),mix(low[i],low[j],.22)],'rgba(225,207,150,.24)',.011,.015);
      if(i%3!==1) line(land,[top[i],top[j]],'rgba(246,230,177,.49)',.014);
    }
    // Patches of creeping moss hang over the exposed lip above the blue mist.
    for(const edgeIndex of [1,5,7]){
      const j=(edgeIndex+1)%count;
      const upper=mix(rim[edgeIndex],rim[j],.52);
      const lower=mix(mid[edgeIndex],mid[j],.55);
      const xx=upper[0]*1.021,zz=upper[2]*1.021;
      const stem=[[xx,upper[1]+.085,zz],[xx+.009,upper[1]-.02,zz],[lower[0]*1.035,lower[1]+.075,lower[2]*1.035]];
      line(land,stem,'#69785c',.012,.02);
      for(let leaf=0;leaf<3;leaf++){
        const a=mix(stem[1],stem[2],leaf*.23),flip=leaf%2?-1:1;
        line(land,[a,[a[0]+flip*.035,a[1]-.015,a[2]+.024]],'#849674',.022,.03);
      }
    }
    const hallX=index===1?-.06:.005, hallZ=-.13;
    const width=[.343,.258,.381][index],depth=[.278,.228,.25][index];
    pavilion(objects,hallX,hallZ,width,depth,[2,3,2][index],pal,true);
    // Seven widening carved steps lead from the court up to the entrance.
    for(let i=0;i<7;i++){
      const z=hallZ+depth*1.06+.048*i;
      box(objects,hallX,.035,z,.147+i*.006,.048-(i*.0045),.025,'#afa383','#e6d7b5');
    }
    pine(objects,-.59,-.10,index===2?.42:.55,pal,random,-1);
    pine(objects,.47,-.31,index===0?.62:.46,pal,random,1);
    if(index!==1) pine(objects,-.37,-.48,.40,pal,random,-1);
    if(index===1){
      for(const [x,z,r,h] of [[-.57,.17,.085,.26],[-.68,.12,.060,.17],[-.50,.23,.051,.16],[.47,.13,.062,.18]]){
        crystal(objects,x,.04,z,r,h,'#bd9ed2');
      }
    }
    if(index===2){
      const roofPal={...pal,tile:'#598175'};
      pavilion(objects,-.42,.09,.130,.123,1,roofPal,false);
    }
    islandGarden(objects,index,random);
    // Pair of temple lanterns along the front stair.
    for(const side of [-1,1]){
      const x=hallX+side*.211,z=hallZ+depth+.131;
      column(objects,x,z,.041,.20,.018,pal.wood);
      box(objects,x,.14,z,.033,.070,.030,'#eebc72');
      roof(objects,x,.212,z,.050,.047,.028,pal);
    }
    const seal=[.35,.12,.42];
    box(objects,seal[0],.039,seal[2],.101,.027,.095,pal.ledge,'#ddd0a3');
    crystal(objects,seal[0],.08,seal[2],active?.089:.062,active?.25:.17,active?'#76ffcd':pal.jade);
    if(active) crystal(objects,seal[0]+.079,.068,seal[2]+.021,.032,.12,'#e9cc84');
    // The waterfall leaves the front of the island, tangential to its rock face.
    const edge=top[4],other=top[3],fall=mix(edge,other,.49);
    const stream=[[-.18,.055,.33],[-.16,.056,.49],[fall[0]-.08,.052,.68],fall];
    line(objects,stream,'#7ebaae',.065);
    line(objects,stream,'#b2e0c9',.018);
    return {land,objects,fall,seal};
  }
  const cameraTilt=.345, vertical=Math.sqrt(1-cameraTilt*cameraTilt);
  function camera(yaw) {
    const c=Math.cos(yaw),s=Math.sin(yaw);
    return {
      project(p) {return [(p[0]*c-p[2]*s),(p[0]*s+p[2]*c)*cameraTilt-p[1]*vertical];},
      depth(p) {return (p[0]*s+p[2]*c)*vertical+p[1]*cameraTilt;},
      sees(n) {return (n[0]*s+n[2]*c)*vertical+n[1]*cameraTilt>-.035;}
    };
  }
  function paintMesh(ctx,mesh,cam) {
    const sorted=[];
    for(const f of mesh){
      if(f.n&&!cam.sees(f.n)) continue;
      let depth=f.bias;
      for(const p of f.p) depth+=cam.depth(p)/f.p.length;
      sorted.push([depth,f]);
    }
    sorted.sort((a,b)=>a[0]-b[0]);
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const [,f] of sorted){
      ctx.beginPath();
      f.p.forEach((p,i)=>{const [x,y]=cam.project(p);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
      if(f.width){ctx.lineWidth=f.width;ctx.strokeStyle=f.col;ctx.stroke();}
      else {
        ctx.closePath();ctx.fillStyle=f.col;ctx.fill();
        // Subpixel overlap avoids white seams between neighboring terrain facets.
        ctx.lineWidth=.003;ctx.strokeStyle=f.col;ctx.stroke();
      }
    }
  }
  function paintFall(ctx,fall,cam) {
    const [x,y,z]=fall;
    const p=t=>cam.project([x+.018*t,y-1.02*t,z+.04+.075*Math.sin(t*1.6)]);
    const a=p(0),e=p(1);
    const gradient=ctx.createLinearGradient(a[0],a[1],e[0],e[1]);
    gradient.addColorStop(0,'rgba(211,245,221,.93)');
    gradient.addColorStop(.28,'rgba(141,221,205,.87)');
    gradient.addColorStop(.78,'rgba(144,216,218,.50)');
    gradient.addColorStop(1,'rgba(173,227,225,0)');
    const sides=[[],[]];
    for(let i=0;i<=12;i++){
      const t=i/12,pt=p(t),w=.045-.011*t+.012*Math.sin(t*7);
      for(let j=0;j<2;j++) sides[j].push([pt[0]+(j?-1:1)*w,pt[1]]);
    }
    const out=sides[0].concat(sides[1].reverse());
    ctx.fillStyle=gradient;ctx.beginPath();out.forEach(([u,v],i)=>i?ctx.lineTo(u,v):ctx.moveTo(u,v));ctx.closePath();ctx.fill();
    return {a,e};
  }
  const spriteLeft=1.17,spriteTop=1.71,spriteWidth=2.34,spriteHeight=3.00;
  function createSprite(model,scale,dpr,yaw) {
    const cam=camera(yaw);
    const canvas=document.createElement('canvas');
    const k=scale*dpr;
    canvas.width=Math.max(1,Math.ceil(spriteWidth*k));canvas.height=Math.max(1,Math.ceil(spriteHeight*k));
    const ctx=canvas.getContext('2d');
    ctx.setTransform(k,0,0,k,spriteLeft*k,spriteTop*k);
    paintMesh(ctx,model.land,cam);
    const fall=paintFall(ctx,model.fall,cam);
    paintMesh(ctx,model.objects,cam);
    return {canvas,yaw,scale,dpr,fall,seal:cam.project([model.seal[0],model.seal[1]+.215,model.seal[2]])};
  }
  function path(ctx,pts,color,width) {
    ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function bridge(ctx,left,right) {
    const x0=left.x+left.s*.77, y0=left.y-left.s*.026;
    const x1=right.x-right.s*.77,y1=right.y-right.s*.020;
    if(x1<=x0)return;
    const unit=(left.s+right.s)*.5;
    const p=t=>[x0+(x1-x0)*t,y0+(y1-y0)*t+Math.sin(t*Math.PI)*unit*.155];
    const width=unit*.07,treads=15;
    for(let i=0;i<=treads;i++){
      const t=i/treads,[x,y]=p(t);
      path(ctx,[[x-width*.26,y-width*.41],[x+width*.25,y+width*.47]],i%3===0?'#ae8961':'#dfbb85',Math.max(.8,unit*.022));
      if(i%3===0)for(const side of [-1,1]){
        const dx=side*width*.25,dy=side*width*.44;
        path(ctx,[[x+dx,y+dy],[x+dx,y+dy-unit*.105]],'#8d6b4c',Math.max(.75,unit*.013));
      }
    }
    for(const side of [-1,1]){
      const pts=[];
      for(let i=0;i<=30;i++){
        const t=i/30,[x,y]=p(t),sag=Math.sin((i%6)*Math.PI/6)*unit*.014;
        pts.push([x+side*width*.25,y+side*width*.44-unit*.105+sag]);
      }
      path(ctx,pts,'#4b5344',Math.max(1.35,unit*.023));
      path(ctx,pts,'#d9b579',Math.max(.65,unit*.010));
    }
  }

  function mountJadeMap(canvas, options={}) {
    const ctx=canvas&&canvas.getContext('2d');
    if(!ctx)return ()=>{};
    const active=clamp(Math.round(Number(options.active)||0),0,2);
    const models=palettes.map((_,i)=>makeIsland(i,i===active));
    const caches=[],layouts=[];
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible=true,dead=false,frame=0,lastDraw=-200,clock=0;
    let width=0,height=0,dpr=1,pointerX=0,pointerY=0,smoothX=0,smoothY=0,over=-1,press=null;
    const oldCursor=canvas.style.cursor;
    const resize=()=>{
      const rect=canvas.getBoundingClientRect();
      width=Math.max(0,rect.width);height=Math.max(0,rect.height);dpr=Math.min(2,window.devicePixelRatio||1);
      if(!width||!height)return;
      const w=Math.round(width*dpr),h=Math.round(height*dpr);
      if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
      draw(performance.now(),true);
    };
    function draw(now,force=false){
      if(dead||!width||!height)return;
      if(!force&&now-lastDraw<35)return;
      const delta=lastDraw<0?0:Math.min(70,Math.max(0,now-lastDraw));lastDraw=now;
      if(!reduce.matches)clock+=delta*.001;
      const time=reduce.matches?0:clock;
      smoothX+=(pointerX-smoothX)*.16;smoothY+=(pointerY-smoothY)*.16;
      if(reduce.matches){smoothX=0;smoothY=0;}
      const base=Math.min(width*.147,height*.388);
      const centres=[.175,.5,.825],rows=width/height<1.85?[.62,.452,.65]:[.586,.498,.595];
      const yaw= -.42+smoothX*.080;
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
      for(let i=0;i<3;i++){
        const s=base*(i===1?.93:1);
        const x=centres[i]*width+smoothX*base*(i===1?.018:.036);
        const y=rows[i]*height+(Math.sin(time*.86+i*2.1)*.019+smoothY*.024)*base;
        layouts[i]={x,y,s};
        const angle=yaw+[.03,-.20,.14][i];
        if(!caches[i]||Math.abs(caches[i].scale-s)>.2||caches[i].dpr!==dpr||Math.abs(caches[i].yaw-angle)>.010){
          caches[i]=createSprite(models[i],s,dpr,angle);
        }
      }
      // Atmospheric shadows sit independently in the cloud layer under the isles.
      for(const l of layouts){
        ctx.save();ctx.translate(l.x,l.y+l.s*.71);ctx.scale(l.s*.97,l.s*.23);
        const haze=ctx.createRadialGradient(0,0,0,0,0,1);
        haze.addColorStop(0,'rgba(14,51,56,.32)');haze.addColorStop(1,'rgba(12,52,60,0)');
        ctx.fillStyle=haze;ctx.fillRect(-1,-1,2,2);ctx.restore();
      }
      bridge(ctx,layouts[0],layouts[1]);bridge(ctx,layouts[1],layouts[2]);
      for(const i of [1,0,2]){
        const {x,y,s}=layouts[i],c=caches[i];
        if(i===active||i===over){
          ctx.save();ctx.translate(x,y+s*.20);ctx.scale(s*1.05,s*.27);
          ctx.lineWidth=.012;ctx.strokeStyle=i===active?'rgba(255,220,141,.70)':'rgba(216,255,224,.57)';
          ctx.beginPath();ctx.arc(0,0,1,0,TAU);ctx.stroke();
          ctx.restore();
        }
        ctx.drawImage(c.canvas,x-spriteLeft*s,y-spriteTop*s,c.canvas.width/dpr,c.canvas.height/dpr);
        const [ax,ay]=c.fall.a,[bx,by]=c.fall.e;
        for(let n=0;n<4;n++){
          const t=(time*(.43+.035*n)+n*.27)%1,fade=Math.sin(Math.PI*t);
          const dx=(n-1.5)*.015;
          const x0=x+(ax+(bx-ax)*t+dx)*s,y0=y+(ay+(by-ay)*t)*s;
          path(ctx,[[x0,y0],[x0+.002*s,y0+(.049+.018*n)*s]],'rgba(228,255,245,'+(.60*fade)+')',Math.max(.55,s*.009));
        }
        if(i===active){
          const sx=x+c.seal[0]*s,sy=y+c.seal[1]*s;
          const glow=ctx.createRadialGradient(sx,sy,0,sx,sy,s*.24);
          glow.addColorStop(0,'rgba(149,255,207,.41)');glow.addColorStop(1,'rgba(133,255,220,0)');
          ctx.fillStyle=glow;ctx.fillRect(sx-s*.24,sy-s*.24,s*.48,s*.48);
          for(let n=0;n<6;n++){
            const phase=(time*.24+n/6)%1;
            const px=sx+Math.sin(n*2.4+phase*3)*s*(.06+phase*.07),py=sy-phase*.36*s;
            ctx.fillStyle='rgba(255,234,159,'+(.83*Math.sin(Math.PI*phase))+')';
            const r=Math.max(.7,s*.012);ctx.beginPath();ctx.moveTo(px,py-r*1.7);ctx.lineTo(px+r,py);ctx.lineTo(px,py+r*1.7);ctx.lineTo(px-r,py);ctx.closePath();ctx.fill();
          }
        }
      }
    }
    function schedule() {
      if(frame||dead||!visible||document.hidden||reduce.matches)return;
      frame=requestAnimationFrame(t=>{frame=0;draw(t);schedule();});
    }
    function sync(){
      if(frame){cancelAnimationFrame(frame);frame=0;}
      if(!dead&&visible&&!document.hidden){draw(performance.now(),true);schedule();}
    }
    function coords(e){
      const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];
    }
    function pick(x,y){
      let best=-1,dist=Infinity;
      for(let i=0;i<layouts.length;i++){
        const l=layouts[i],u=(x-l.x)/(l.s*1.055),v=(y-(l.y-l.s*.06))/(l.s*1.20);
        const score=u*u+v*v;
        if(score<1&&score<dist){best=i;dist=score;}
      }
      return best;
    }
    function move(e){
      const [x,y]=coords(e);over=pick(x,y);
      pointerX=clamp(x/Math.max(width,1)*2-1,-1,1);pointerY=clamp(y/Math.max(height,1)*2-1,-1,1);
      canvas.style.cursor=over===-1?oldCursor:'pointer';
      if(reduce.matches)draw(performance.now(),true);
    }
    function leave(){pointerX=0;pointerY=0;over=-1;canvas.style.cursor=oldCursor;if(reduce.matches)draw(performance.now(),true);}
    function down(e){if(e.isPrimary!==false&&e.button===0)press=coords(e);}
    function up(e){
      const [x,y]=coords(e);
      if(press&&Math.hypot(x-press[0],y-press[1])<12){
        const i=pick(x,y);if(i!==-1&&typeof options.onPick==='function')options.onPick(i);
      }
      press=null;
    }
    const cancel=()=>{press=null;leave();};
    canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerleave',leave);
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);
    canvas.addEventListener('pointercancel',cancel);
    const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
    if(ro)ro.observe(canvas);else window.addEventListener('resize',resize);
    const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();}):null;
    if(io)io.observe(canvas);
    document.addEventListener('visibilitychange',sync);
    if(reduce.addEventListener)reduce.addEventListener('change',sync);else if(reduce.addListener)reduce.addListener(sync);
    resize();schedule();
    return ()=>{
      dead=true;if(frame)cancelAnimationFrame(frame);if(ro)ro.disconnect();else window.removeEventListener('resize',resize);
      if(io)io.disconnect();document.removeEventListener('visibilitychange',sync);
      if(reduce.removeEventListener)reduce.removeEventListener('change',sync);else if(reduce.removeListener)reduce.removeListener(sync);
      canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerleave',leave);
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);
      canvas.removeEventListener('pointercancel',cancel);canvas.style.cursor=oldCursor;
    };
  }
  window.mountJadeMap=mountJadeMap;
})();
