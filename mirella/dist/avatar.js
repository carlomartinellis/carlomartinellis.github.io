/* A tiny orthographic voxel renderer. One wardrobe model supplies the preview,
   garment thumbnails and the seated sprite. All art is generated locally. */
(() => {
  'use strict';
  const options = {
    head: ['Onde scure', 'Caschetto rame', 'Riccio corto', 'Taglio platino'],
    accessory: ['Cuffie rosse', 'Occhiali scuri', 'Orecchino oro', 'Nessuno'],
    top: ['T-shirt Mirella', 'Felpa cobalto', 'Maglia a righe', 'Giacca ciliegia'],
    pants: ['Jeans indaco', 'Cargo salvia', 'Pantaloni neri'],
    shoes: ['Sneakers rosse', 'Scarponcini', 'Sneakers panna']
  };
  const colors = {
    ink:'#231e2a',black:'#2b2430',navy:'#373041',hair:'#332934',hairMid:'#443541',hairHi:'#594550',
    copper:'#ac5633',copperHi:'#ce7644',copperLo:'#83442e',platinum:'#e5d4aa',platinumLo:'#b6a784',
    skin:'#e8ab85',skinHi:'#efbb95',skinLo:'#c98b70',blush:'#d79680',lip:'#9c6256',brow:'#4c3540',
    milk:'#f7e9c8',pearl:'#fff4dc',cream:'#e1d3b3',red:'#e94c3e',redLo:'#ba3437',redHi:'#ff6d4d',
    sole:'#f0dfc2',soleDark:'#786971',denim:'#445575',denimLo:'#34435e',denimHi:'#536682',
    blue:'#465ec4',blueLo:'#354598',olive:'#758273',oliveLo:'#5c695e',coal:'#48404b',coalLo:'#37323b',
    gold:'#edb263',umber:'#8a664b',umberLo:'#6c503e',stripe:'#333951',steel:'#9c9b9b',white:'#fff8e4'
  };
  const palette = {}, rgb = [];
  for (const [name, hex] of Object.entries(colors)) {
    palette[name] = rgb.length + 1;
    rgb.push([1,3,5].map(i => parseInt(hex.slice(i,i+2),16)));
  }
  const shadeCache = new Map(), models = new Map();
  const id = (x,y,z) => (z + 4) * 4096 + (y + 32) * 64 + x + 32;

  const bounded = (n,lo,hi) => Math.min(hi,Math.max(lo,n));
  function colorAt(code, shade) {
    const key = code * 256 + shade;
    let c = shadeCache.get(key);
    if (!c) {
      c = rgb[code-1].map((v,i) => bounded(Math.round(v*shade/100 + (shade<90&&i===2?3:0)),0,255));
      shadeCache.set(key,c);
    }
    return c;
  }
  function model(look,part,seated) {
    const sel = Object.fromEntries(Object.keys(options).map(k => [k, bounded(Math.trunc(Number(look?.[k]))||0,0,options[k].length-1)]));
    const key = [part,seated,...Object.values(sel)].join('/');
    if(models.has(key)) return models.get(key);
    const cells = new Map();
    const use = k => part === 'all' || part === k;
    const dz = seated ? -12 : 0;
    function put(x,y,z,c,l) {
      cells.set(id(x,y,z),{x,y,z,c:palette[c],l});
    }
    // A cross section can be softly rounded or cut like a faceted octagon.
    function shape(cx,cy,cz,rx,ry,rz,c,exponent=2,paint=null) {
      for(let z=Math.ceil(cz-rz);z<=cz+rz;z++) for(let y=Math.ceil(cy-ry);y<=cy+ry;y++) for(let x=Math.ceil(cx-rx);x<=cx+rx;x++) {
        const a=(x-cx)/rx,b=(y-cy)/ry,d=(z-cz)/rz;
        if(Math.pow(Math.abs(a),exponent)+Math.pow(Math.abs(b),exponent)+Math.pow(Math.abs(d),exponent)>1.002) continue;
        const normal = t => Math.sign(t)*Math.pow(Math.abs(t),exponent-1);
        const nx=normal(a),ny=normal(b),nz=normal(d);
        const len=Math.max(.01,Math.hypot(nx,ny,nz));
        const light=(-nx*.42-ny*.50+nz*.66)/len;
        const l=Math.round((89+light*13)/4)*4;
        put(x,y,z,paint?.(x,y,z,a,b,d) || c,l);
      }
    }
    function box(x0,y0,z0,x1,y1,z1,c) {
      for(let z=Math.ceil(z0);z<=z1;z++)for(let y=Math.ceil(y0);y<=y1;y++)for(let x=Math.ceil(x0);x<=x1;x++) put(x,y,z,c,100);
    }
    function link(a,b,r,c) {
      const steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/1.65);
      for(let j=0;j<=steps;j++) {
        const t=steps?j/steps:0;
        shape(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,r,r,r,c);
      }
    }
    const pant=['denim','olive','coal'][sel.pants],pLo=['denimLo','oliveLo','coalLo'][sel.pants],pHi=['denimHi','olive','coal'][sel.pants];
    if(use('pants')) {
      shape(0,.1,29+dz,9.25,4.8,4.6,pant,3.8,(x,y,z)=>z>=32+dz?pLo:pant);
      for(const s of [-1,1]) {
        const sx=5*s;
        if(seated) shape(sx,-5.7,18.3,4.6,9.3,4.3,pant,3.6);
        for(let z=4;z<=(seated?20:30);z++) {
          const t=(z-4)/(seated?16:26), y=seated?-13.1:-.7+t*.85;
          const cx=sx+s*(1-t)*.65,rx=4.2 + .75*Math.sin(t*Math.PI);
          for(let yy=Math.ceil(y-4.1);yy<=y+4.1;yy++)for(let xx=Math.ceil(cx-rx);xx<=cx+rx;xx++){
            const a=(xx-cx)/rx,b=(yy-y)/4.1;
            if(Math.abs(a)**3+Math.abs(b)**3>1)continue;
            let col=pant;
            if(z<7 || (b<-.58 && (z===10+Math.round((xx-cx)*.37) || z===18+Math.round((xx-cx)*-.42)) && Math.abs(a)<.8))col=pLo;
            if(Math.abs(a)>.85 && Math.sign(a)===s)col=pHi;
            if(!seated && b<-.56 && z>=25 && z<=28 && xx*s===4+Math.round((z-25)*.85))col=pLo;
            if(!seated && b<-.52 && z===26 && xx*s===5 && sel.pants===0)col='umber';
            if(sel.pants===1 && z>17 && z<23 && a*s>.62)col=z===22?pLo:'olive';
            put(xx,yy,z,col,Math.round((92-7*a-6*b)/3)*3);
          }
        }
      }
    }
    if(use('shoes')) {
      for(const s of (part==='shoes'?[1]:[-1,1])) {
        const x=5.7*s, y=(seated?-13.1:-.65)-(s===-1?.8:0);
        const shoe=['red','umber','milk'][sel.shoes],trim=['redLo','umberLo','cream'][sel.shoes];
        shape(x,y-2.2,1.9,4.8,6.45,1.8,'sole',4.3,(xx,yy,z)=>z<=1?(sel.shoes===1?'umberLo':'soleDark'):'sole');
        shape(x,y-2.2,3.2,4.55,6.2,2.1,shoe,4,(xx,yy,z,a,b)=> b>.58?trim:b<-.65&&z<4?(sel.shoes===1?'umberLo':'milk'):shoe);
        shape(x,y+.3,5,4.15,3.75,2.1,trim,4.2);
        for(let j=0;j<2;j++) {
          const ly=Math.round(y-5.0+j*2),lz=5+j;
          box(Math.round(x)-2,ly,lz,Math.round(x)+2,ly,lz,sel.shoes===1?'gold':'pearl');
        }
        for(let j=0;j<3;j++) {
          const sx=Math.round(x+s*4),sy=Math.round(y-4)+j,sz=3+Math.floor(j/2);
          box(sx,sy,sz,sx,sy,sz,sel.shoes===1?'umberLo':'milk');
        }
      }
    }
    if(use('top')) {
      const t=sel.top;
      const base=['milk','blue','milk','redLo'][t];
      const dark=['cream','blueLo','cream','redLo'][t];
      function dye(x,y,z,a,b) {
        const h=z-dz;
        if(t===0 && b<-.48 && x>=-5 && x<=5 && h>=32 && h<=41) {
          const graphic=['00111001100','01111011100','11111111110','01101101110','01101101110','11001100110','11001100110','00000000000','01111111100','00000000000'];
          if(graphic[41-h]?.[x+5]==='1')return 'red';
        }
        if(t===2 && h%5<=1)return 'stripe';
        if(t===3 && b<-.46 && Math.abs(x)<2)return 'milk';
        if(t===3 && b<-.5 && x>3 && x<8 && h===39)return 'gold';
        if(t===1 && h<34 && h>29 && b<-.6 && Math.abs(x)<6 && (h===30||Math.abs(x)===(h-28)))return 'blueLo';
        if(t===0 && h>=43 && Math.abs(x)<4 && b<-.37)return 'red';
        if(h<=29)return dark;
        return base;
      }
      shape(0,.15,36.7+dz,10.45,5.25,9.5,base,4.1,dye);
      for(const s of [-1,1]) {
        const x=10*s,y=(s===1?-.7:.45);
        if(part==='all') {
          const a=[x+.8*s,y,36+dz],b=seated?[x+1.6*s,-2.4,29+dz]:[x+2.25*s,y-.4,30.6+dz],c=seated?[7*s,-8.6,28+dz]:[x+2.1*s,y-1.6,26.6+dz];
          link(a,b,2.4,'skin');link(b,c,2.15,'skin');
          shape(c[0],c[1]-.65,c[2]-.9,2.65,2.15,2.9,'skin',3.3,(xx,yy,z,a,b,d)=>d<-.5 && Math.abs(a)<.45?'skinLo':'skin');
          shape(c[0]-s*1.5,c[1]-1.45,c[2]-.3,1.4,1.2,1.55,'skinHi');
        }
        shape(x,y,39.6+dz,4.25,4.25,5,base,3.1,(xx,yy,z)=>z<=37+dz?(t===0?'red':t===2?'stripe':dark):t===2&&((z-dz)%5)<=1?'stripe':base);
      }
      shape(0,.1,44.7+dz,4.6,3.9,1.6,t===0?'red':t===1?'blueLo':'stripe',2.8);
      if(t===1) shape(0,2.1,44.4+dz,6.1,3.9,3.6,'blueLo',2.6);
    }
    if(use('head')) {
      const h=sel.head;
      const skin=['skin','skinHi','skinLo','skin'][h];
      shape(0,.15,47+dz,3.6,3.45,3.65,skin,3);
      shape(0,.2,56.9+dz,10.6,8.25,9.85,skin,3.15,(x,y,z,a,b,d)=>d<-.59&&b>-.5?'skinLo':skin);
      for(const s of [-1,1])shape(10*s,.1,55.8+dz,1.9,2.6,3.05,'skin',2.5);
      const mark=(x0,y0,z0,x1,y1,z1,c)=>box(x0,y0,z0+dz,x1,y1,z1+dz,c);
      for(const s of [-1,1]) {
        const x=s*4;
        mark(x-1,-8,55,x+1,-7,57,'white');
        mark(x,-9,55,x+1,-8,57,'ink');
        mark(x,-9,57,x,-9,57,'milk');
        mark(x-2,-8,59,x+1,-7,59,'brow');
        mark(x+s*2,-7,53,x+s*2,-7,53,'blush');
      }
      shape(0,-7.55,54.1+dz,1.75,2.05,1.4,'skinHi',2.3);
      mark(-1,-8,51,1,-7,51,'lip');
      mark(2,-7,52,2,-7,52,'lip');
      const hair=['hair','copper','hair','platinum'][h],hi=['hairMid','copperHi','hairMid','platinum'][h],lo=['hair','copperLo','hair','platinumLo'][h];
      shape(0,.45,62.2+dz,11.1,8.95,6.85,hair,2.7,(x,y,z,a,b,d)=>d>.57&&(b<-.15||a<-.4)?hi:hair);
      for(const s of [-1,1]) {
        shape(9.2*s,1.1,59.9+dz,2.4,6.6,h===1?8:4.7,lo,2.5);
        if(h===1)shape(s*8.9,2.4,54.4+dz,3.1,6.2,5.6,hair,3.1);
      }
      if(h===0 || h===2) {
        const locks=h===0?[[-8,-5.8,62,4,3,3.9],[-4.7,-7,63.8,3.8,2.8,3.9],[-.7,-7,62.2,3.9,3,3.3],[3.3,-7,64.1,3.8,3,3.8],[7,-5.9,63.1,3.7,2.9,3.7],[9.4,-3.3,61.7,2.8,3.2,4.1],[-5,.1,67,4.8,4.1,3.7],[1.7,-2.1,67.1,5,3.2,3.8],[6.4,1,65.8,4,4,3.1],[-8,2,64.9,4.2,5,3.6]]:[[-8,-5.5,62.6,3.7,3.4,3.2],[-3.4,-7.1,63.4,3.5,3.5,3],[1.1,-7.3,63.5,3.2,3.4,3.3],[5.3,-6.7,63.5,3.55,3.6,3],[9,-4,63.1,3,3.3,3.8],[-5,-2,67.7,3.6,3.6,3.5],[1,-1.7,68.1,3.6,3.6,3.6],[5.5,1.9,67.1,3.5,3.55,3.6]];
        for(const [x,y,z,rx,ry,rz] of locks)shape(x,y,z+dz,rx,ry,rz,hair,2.3,(xx,yy,zz,a,b,d)=>d>.54&&b<-.1?(h===0&&a<-.3?'hairHi':hi):a>.67?'ink':hair);
      } else if(h===1) {
        for(let k=0;k<4;k++)shape(-7+k*4,-6.4,62.8+dz+(k%2)*.5,3,2.55,3.7,'copper',3,(x,y,z,a)=>a<-.52?'copperHi':'copper');
      }else shape(-2,-3.1,65+dz,8.8,6.1,3.7,'platinum',2.6);
    }
    if(use('accessory')) {
      const a=sel.accessory;
      if(a===0) {
        const path=[[-11,.1,59],[-11.8,.25,64],[-9.3,.5,68.5],[-5.7,.6,70.2],[0,.65,71],[5.5,.65,70.3],[9.4,.4,68],[11.3,.35,64],[11.4,.25,59]].map(([x,y,z])=>[x,y,z+dz]);
        for(let i=1;i<path.length;i++)link(path[i-1],path[i],1.53,'redLo');
        for(const s of [-1,1]) {
          shape(s*10.9,.05,57.4+dz,2.4,4.15,4.8,'black',3);
          shape(s*12.3,.05,57.4+dz,1.7,3.85,4.35,'red',3,(x,y,z,a,b,d)=>d>.65?'redHi':'red');
          shape(s*13.4,0,57.6+dz,.85,2.6,3.2,'redLo',2.7);
          box(s*14,-1,57+dz,s*14,0,58+dz,'milk');
        }
      } else if(a===1) {
        for(const s of [-1,1]) {
          shape(4.5*s,-8.3,56.8+dz,4.15,1.65,2.7,'ink',3.5,(x,y,z,a,b,d)=>d>.48&&a<-.15?'denimHi':'ink');
          link([s*7,-7,57.5+dz],[s*10.7,1.6,57.5+dz],.93,'black');
        }
        box(-2,-9,57+dz,2,-8,57+dz,'ink');
      } else if(a===2) {
        for(const s of [-1,1]) for(let i=0;i<16;i++) {
          const rad=i*Math.PI/8;
          shape(s*(10.3+.85*Math.cos(rad)),-.5+1.5*Math.cos(rad),52.2+dz+2.05*Math.sin(rad),.85,.85,.85,'gold');
        }
      }
    }
    const coords=[];
    for(const [key,p] of cells) {
      const mask=(cells.has(key+1)?0:1)|(cells.has(key-1)?0:2)|(cells.has(key+64)?0:4)|(cells.has(key-64)?0:8)|(cells.has(key+4096)?0:16)|(cells.has(key-4096)?0:32);
      if(mask)coords.push({...p,mask});
    }
    if(models.size>16)models.delete(models.keys().next().value);
    models.set(key,coords);return coords;
  }
  const faceData=[
    [1,[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]],-6],
    [2,[[-.5,-.5,-.5],[-.5,.5,-.5],[-.5,.5,.5],[-.5,-.5,.5]],1],
    [4,[[-.5,.5,-.5],[.5,.5,-.5],[.5,.5,.5],[-.5,.5,.5]],-7],
    [8,[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]],0],
    [16,[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]],4]
  ];
  function render(canvas,look,part,angle,seated) {
    const ctx=canvas.getContext('2d');
    const W=canvas.width,H=canvas.height;
    if(!W||!H)return;
    const img=ctx.createImageData(W,H),pix=img.data,zBuf=new Float32Array(W*H);
    zBuf.fill(-Infinity);
    const points=model(look,part,seated);
    if(points.length===0) {
      ctx.clearRect(0,0,W,H);
      // A slashed outline represents the empty accessory slot.
      ctx.strokeStyle='#756f72';ctx.lineWidth=Math.max(1,W/23);ctx.beginPath();
      ctx.arc(W*.5,H*.5,W*.205,0,Math.PI*2);ctx.moveTo(W*.36,H*.65);ctx.lineTo(W*.64,H*.35);ctx.stroke();return;
    }
    const th=.48+(Number.isFinite(angle)?angle:0),c=Math.cos(th),s=Math.sin(th),tilt=seated?.345:.255,st=Math.sin(tilt),ct=Math.cos(tilt);
    function project(x,y,z) {
      const lateral=x*1.06, front=lateral*s-y*c;
      return [lateral*c+y*s,front*st-z*ct,front*ct+z*st];
    }
    let magn=Math.min(W/180,H/208)*2.59,ox=W*.5,oy=H*188/208;
    if(part!=='all') {
      let xlo=Infinity,xhi=-Infinity,ylo=Infinity,yhi=-Infinity;
      for(const p of points) {
        const q=project(p.x,p.y,p.z);
        xlo=Math.min(xlo,q[0]);xhi=Math.max(xhi,q[0]);ylo=Math.min(ylo,q[1]);yhi=Math.max(yhi,q[1]);
      }
      magn=Math.min(W*.78/(xhi-xlo+1),H*.8/(yhi-ylo+1));
      ox=W*.5-(xlo+xhi)/2*magn;oy=H*.5-(ylo+yhi)/2*magn;
    } else if(seated) {
      // The centre of the sitting surface is (90, 132) in the 180 x 208 viewport.
      oy=H*132/208+16*ct*magn;
    }
    const faces=faceData.filter(([mask]) => (mask===1&&s>.0001)||(mask===2&&s<-.0001)||(mask===4&&c<-.0001)||(mask===8&&c>.0001)||mask===16).map(([m,verts,brightness])=>{
      const v=verts.map(p=>project(...p));
      const qx=v.map(p=>p[0]*magn),qy=v.map(p=>p[1]*magn);
      return {m,brightness,ax:qx[0],ay:qy[0],az:v[0][2],ux:qx[1]-qx[0],uy:qy[1]-qy[0],uz:v[1][2]-v[0][2],vx:qx[3]-qx[0],vy:qy[3]-qy[0],vz:v[3][2]-v[0][2],left:Math.min(...qx),right:Math.max(...qx),top:Math.min(...qy),bottom:Math.max(...qy)};
    });
    for(const p of points) {
      const [px,py,depth]=project(p.x,p.y,p.z),x=px*magn+ox,y=py*magn+oy;
      for(const f of faces) {
        if(!(p.mask&f.m))continue;
        const det=f.ux*f.vy-f.uy*f.vx;if(Math.abs(det)<.00001)continue;
        const col=colorAt(p.c,p.l+f.brightness);
        const xmin=Math.max(0,Math.ceil(x+f.left-.5)),xmax=Math.min(W-1,Math.floor(x+f.right-.5));
        const ymin=Math.max(0,Math.ceil(y+f.top-.5)),ymax=Math.min(H-1,Math.floor(y+f.bottom-.5));
        for(let iy=ymin;iy<=ymax;iy++) for(let ix=xmin;ix<=xmax;ix++) {
          const dx=ix+.5-x-f.ax,dy=iy+.5-y-f.ay;
          const u=(dx*f.vy-dy*f.vx)/det,v=(f.ux*dy-f.uy*dx)/det;
          if(u<-.0001||u>1.0001||v<-.0001||v>1.0001)continue;
          const z=depth+f.az+u*f.uz+v*f.vz,k=iy*W+ix;
          if(z<zBuf[k])continue;
          zBuf[k]=z;const j=k*4;
          pix[j]=col[0];pix[j+1]=col[1];pix[j+2]=col[2];pix[j+3]=255;
        }
      }
    }
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const i=y*W+x,j=i*4,front=zBuf[i],around=[zBuf[i-1],zBuf[i+1],zBuf[i-W],zBuf[i+W]];
      if(front===-Infinity) {
        if(around.some(Number.isFinite)){pix[j]=45;pix[j+1]=36;pix[j+2]=49;pix[j+3]=255;}
      }else if(around.some(z=>Number.isFinite(z)&&z-front>3.4)){
        pix[j]=Math.round(pix[j]*.72);pix[j+1]=Math.round(pix[j+1]*.70);pix[j+2]=Math.round(pix[j+2]*.74);
      }
    }
    ctx.putImageData(img,0,0);
  }
  window.MirellaAvatar={
    options,
    draw(canvas,look,{angle=0,seated=false}={}){render(canvas,look,'all',angle,seated);},
    thumbnail(canvas,category,look){if(options[category])render(canvas,look,category,0,false);}
  };
})();

