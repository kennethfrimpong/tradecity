import * as T from 'three';
import {cityBlocks,commerceRoads,driveways,cityCrossings,extensions,reserveOffset,streetGardens,southRoads,carParks,parkingBays,roadsideBoards} from './city-roads.js';

export function buildRoads(b,m){
  const flat={shadow:false},road=m.asphalt.clone();
  road.color.set(0x908e88);
  for(const [l,t,r,end] of cityBlocks)b.floor((l+r)/2,(t+end)/2,r-l,end-t,-.018,m.paver[1],.09);
  const roads=[...commerceRoads,...driveways];
  const network=roads.concat(southRoads);
  const junction=(x,z,except)=>network.some(a=>a!==except&&x>a[0]-.1&&x<a[2]+.1&&z>a[1]-.1&&z<a[3]+.1);
  for(const a of roads){
    const [l,t,r,end]=a,w=r-l,d=end-t,across=w>d,far=t>=194;
    const y=far ? .083 : across ? -.006 : -.011;
    b.floor((l+r)/2,(t+end)/2,w,d,y,road,.076);
    if(driveways.includes(a))continue;
    for(let s=1.5;s<Math.max(w,d)-1;s+=3){
      const x=across?l+s:(l+r)/2,z=across?(t+end)/2:t+s;
      if(junction(x,z,a))continue;
      b.box(x,y+.008,z,across?1.42:.09,.006,across?.09:1.42,m.paint,flat);
      for(const side of [-1,1]){
        const X=across?x:x+side*w*.5,Z=across?z+side*d*.5:z;
        if(junction(X,Z,a)||carParks.some(({left,top,spaces,depth=16})=>X>=left&&X<=left+spaces*2.66&&Z>=top&&Z<=top+depth))continue;
        b.box(X,y+.037,Z,across?2.98:.19,.071,across?.19:2.98,m.curb,flat);
        b.box(X+(across?0:-side*.28),y+.008,Z+(across?-side*.28:0),across?3:.069,.006,across?.069:3,m.paint,flat);
      }
    }
  }
  for(const {left,top,spaces,rows=2,depth:d=16} of carParks){
    const w=spaces*2.66,y=top>=194 ? .067 : .001;
    b.floor(left+w/2,top+d/2,w,d,y,road,.075);
    for(let i=0;i<=spaces;i++)for(const z of rows===1?[top+2.45]:[top+2.45,top+13.55]){
      b.box(left+2.66*i,y+.007,z,.085,.009,4.89,m.paint,flat);
    }
    b.box(left+1.33,y+.007,top+2.45,2.52,.01,4.84,m.tileGreen,flat);
    for(let i=0;i<5;i++)b.box(left+1.33,y+.016,top+.6+i*.88,2.22,.01,.085,m.paint,{rotation:[0,.32,0],shadow:false});
    const x=left+w-.44,z=top+.18;
    b.cylinder(x,1.57,z,.046,.07,3.12,m.iron);
    const cv=document.createElement('canvas');cv.width=cv.height=128;
    const c=cv.getContext('2d');c.fillStyle='#135289';c.fillRect(0,0,128,128);
    c.font='bold 100px sans-serif';c.fillStyle='#fff';c.fillText('P',31,100);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    b.box(x,2.84,z,.93,.93,.08,new T.MeshBasicMaterial({map}),flat);
    b.block(x,z,.16,.16,0,3.14);
  }
  for(const {x,z,used} of parkingBays)if(used)b.block(x,z,1.91,4.55,-.09,1.65,true);
  for(const [x,z] of [[94,22],[94,56],[94,80],[94,113],[94,151],[94,196],[128.5,218],[128.5,278],[30,266],[30,316]]){
    for(let j=-5;j<=5;j++)b.box(x+.71*j,z>=194?.102:.002,z,.355,.012,2.64,m.paint,flat);
  }
  for(const x of cityCrossings)for(let j=-6;j<=6;j++)b.box(x,.004,13.3+j*.78,2.5,.01,.37,m.paint,flat);
  for(const x of [88.35,134.4])for(let i=0;i<11;i++){
    const z=24+16.4*i;
    if(junction(x,z)||Math.abs(z-49)<6||Math.abs(z-84)<6)continue;
    const sign=x<100?1:-1;
    b.cylinder(x,3.38,z,.06,.114,6.76,m.iron);
    b.line([x,6.52,z],[x+sign*1.35,6.88,z],.05,m.silver);
    b.box(x+sign*1.5,6.81,z,.91,.13,.35,m.lamp);
    b.block(x,z,.21,.21,0,7);
  }
  // Raised tree beds double as seating along the retail pavements.
  for(const [x,z] of streetGardens){
    b.cylinder(x,.16,z,.91,.84,.38,m.curb,flat,20);
    b.cylinder(x,.36,z,.79,.79,.033,m.earth,flat,20);
    b.block(x,z,1.64,1.64,0,.39);
    b.block(x,z,.4,.4,0,4.5);
    const dir=z>180||x<0?1:0;
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const offset=side*(.79+i*.14);
        b.box(x+offset*(1-dir),.46,z+offset*dir,dir?1.47:.12,.078,dir?.12:1.47,m.oak);
      }
      for(const end of [-.54,.54])b.box(x+.94*side*(1-dir)+end*dir,.21,z+.94*side*dir+end*(1-dir),dir?.081:.38,.43,dir?.38:.081,m.iron);
    }
  }
  for(const {x,z,width,face,y} of roadsideBoards){
    const base=y>8 ? y-width*.25-.8 : 0;
    for(const side of [-1,1]){
      const X=x+side*width*.31,Z=z-face*.22;
      b.cylinder(X,(y+base)/2,Z,.09,.128,y-base,m.iron);
      if(base){
        b.line([X,y-.4,Z],[X,base-.37,Z-face*1.9],.105,m.iron);
        b.line([X,base,Z],[X,base,Z-face*1.38],.09,m.iron);
      }
      else b.block(X,Z,.26,.26,0,y);
      b.box(X,y+width/4+.14,Z+face*.34,.64,.074,.25,m.lamp,flat);
    }
  }
  for(const [x,z,w,d] of [[137,.025,.25,15.05],[137,106.525,.25,174.95],[110.3,-7.5,53.4,.28],[-96,.025,.23,15.05],[-96,22.025,.23,5.95],[-80.2,-7.5,31.6,.24],[-80.2,25,31.6,.25],[-64.3,22.1,.25,6],[4.05,185.5,.24,17],[82.3,96.68,2.61,.21]]){
    b.wall(x,.41,z,w,.84,d,m.curb);
  }
  // Traffic passes through. Keep pedestrians inside the marked work zone.
  for(const x of [-96,137])b.block(x,13.3,.21,11.5,-.14,3.4);
  // Non-playable reserves run behind the physical perimeter. Long roads
  // and hedged clearings fade into the rolling terrain beyond each gate.
  const hazard=new T.MeshStandardMaterial({color:0xed592c,roughness:.65});
  for(const [x,z,dx,dz,width] of extensions){
    const across=dx!==0,length=88;
    const strip=(along,off,y,len,w,h,mat)=>b.box(x+dx*along-dz*off,y,z+dz*along+dx*off,across?len:w,h,across?w:len,mat,flat);
    strip(length/2,0,-.16,length,width,.17,road);
    for(let i=3;i<length;i+=5)strip(i,0,-.066,2,.11,.008,m.paint);
    for(const side of [-1,1]){
      strip(length/2,side*(width/2-.29),-.066,length,.085,.008,m.paint);
      strip(length/2,side*(width/2+.86),-.14,length,1.72,.1,m.earth);
      for(let i=7;i<length;i+=12){
        const offset=side*(width/2+1);
        strip(i,offset,.37,.13,.12,.98,m.chalk);
        strip(i,offset,.71,.15,.125,.17,m.iron);
        strip(i,offset,.73,.16,.095,.068,m.lamp);
      }
    }
    // Continue each shoulder, centre line and verge around the same bend
    // used to grade the landscape. Avoid the abrupt edge of a straight slab.
    const ribbon=(lo,hi,h,material)=>{
      const vertices=[],indices=[];
      for(let i=0;i<=42;i++){
        const s=length+i*4,offset=reserveOffset(s);
        for(const lateral of [lo,hi]){
          vertices.push(x+dx*s-dz*(offset+lateral),h,z+dz*s+dx*(offset+lateral));
        }
        const k=i*2;
        if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('uv',new T.BufferAttribute(new Float32Array(vertices.length/3*2),2));
      g.setIndex(indices);g.computeVertexNormals();
      b.mesh(g,material,0,0,0,flat);
    };
    ribbon(-width/2,width/2,-.075,road);
    ribbon(-width/2-1.72,width/2+1.72,-.09,m.earth);
    for(const off of [0,width/2-.29,-width/2+.29])ribbon(off-.053,off+.053,-.064,m.paint);
    // Junction Road stays open to through traffic. Only gate the footpaths.
    if(x===-96)continue; // detailed roadworks in west-end
    for(let j=-5;j<=5;j++){
      if(width>10&&j!==0)continue;
      const offset=j*width/11;
      strip(-.09,offset,.46,.48,width/11,.98,m.curb);
      strip(-.1,offset,.81,.51,width/11,.22,j%2?hazard:m.paint);
      if(j%3===0)strip(-.1,offset,1.04,.16,.15,.16,m.lamp);
    }
  }
  for(const [x,z,dx,dz] of [[143,23,0,1],[143,224,0,1],[-169,221,0,1],[-120,422,1,0],[-53,-15,1,0]]){
    for(let i=0;i<49;i++){
      if(i%12===0)continue;
      const X=x+i*3.65*dx,Z=z+i*3.65*dz;
      if(Math.abs(Z-288)<6||Math.abs(Z-206)<8||Math.abs(X-30)<6||Math.abs(X-128.5)<9)continue;
      b.cylinder(X,.55,Z,.056,.07,1.44,m.oak,flat);
      for(const h of [.43,.97])b.box(X+1.83*dx,h,Z+1.83*dz,dx?3.66:.05,.085,dz?3.66:.05,m.oak,flat);
    }
  }
}
