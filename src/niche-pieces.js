import {build as study} from './showroom-products.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Each design stands on Y=0. The gallery and viewer share the same silhouettes.
export function pieceModel(piece,detail=false){
  if(piece[4]!=null){
    const model=study(piece[4],detail);
    if(!detail){
      const floor=-new T.Box3().setFromObject(model).min.y;
      model.children[0].position.y+=floor;
    }
    return model;
  }
  const [kind,,,tint]=piece;
  const root=new T.Group(),cache=new Map(),n=detail?48:18;
  function material(color){
    if(cache.has(color))return cache.get(color);
    const metal=color===gold;
    const m=new T.MeshStandardMaterial({color,roughness:metal?.22:kind==='ring'?.17:.65,metalness:metal?.58:0});
    if(!metal){
      if(color===wood&&['chair','sofa'].includes(kind))m.userData.fabric=0;
      else if(kind==='shoe'&&color===tint||kind==='bag')m.userData.fabric=6;
      else if(kind==='dress'&&color===tint)m.userData.fabric=piece[1]==='Paloma'?7:5;
      else if(['lamp','knit','chair','sofa'].includes(kind))m.userData.fabric=color===cream&&kind==='sofa'?7:4;
    }
    if(['ring','pendant'].includes(kind)&&color===tint){
      m.metalness=.36;m.roughness=.074;
      m.userData.gem=kind==='ring'?1.58:1.76;
    }
    cache.set(color,m);return m;
  }
  const gold='#e8ae4b',cream='#fff1d5',wood='#532b1f',ink='#23191a';
  function add(g,c,x=0,y=0,z=0,rz=0){
    const mesh=new T.Mesh(g,material(c));mesh.position.set(x,y,z);mesh.rotation.z=rz;root.add(mesh);return mesh;
  }
  const box=(c,x,y,z,w,h,d,r=.02,a=0)=>add(new RoundedBoxGeometry(w,h,d,detail?3:1,r),c,x,y,z,a);
  const dot=(c,x,y,z,r)=>add(new T.SphereGeometry(r,detail?16:8,detail?10:6),c,x,y,z);
  const wire=(c,points,r)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),detail?32:10,r,detail?9:5),c);
  const hoop=(c,x,y,z,r,t)=>add(new T.TorusGeometry(r,t,detail?16:7,n),c,x,y,z);
  function accent(x,y,z,r){
    if(!detail)return dot(cream,x,y,z,r);
    const stone=add(new T.IcosahedronGeometry(r,0),cream,x,y,z);
    stone.material.userData.gem=2.42;
    return stone;
  }
  // Radial fabric sections, with folds strongest near the hem.
  function fabric(rows,pleat=false){
    const p=[],indices=[],steps=pleat?(detail?144:56):n;
    rows.forEach(([y,w,d,ripple=0],i)=>{
      for(let k=0;k<steps;k++){
        const a=k*Math.PI*2/steps;
        const f=1+ripple*(.89*Math.cos(14*a+.45*y)+.36*Math.sin(9*a+1.6*y)+.22*Math.cos(24*a-.7*y));
        p.push(w*Math.sin(a)*f,y+.12*ripple*Math.cos(14*a),d*Math.cos(a)*f);
        if(i){const b=(i-1)*steps+k,c=(i-1)*steps+(k+1)%steps;indices.push(b,c,b+steps,b+steps,c,c+steps);}
      }
    });
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();
    const o=add(g,tint);o.material.side=T.DoubleSide;
  }
  if(kind==='dress'){
    fabric([[.018,.506,.387,.075],[.032,.514,.394,.078],[.092,.503,.399,.082],
      [.28,.445,.359,.095],[.485,.378,.301,.093],[.694,.302,.226,.085],
      [.831,.245,.181,.105],[.92,.197,.131,.089],[.964,.156,.118,.041],
      [1.03,.145,.111],[1.119,.167,.122],[1.19,.203,.157],[1.234,.21,.161],[1.27,.203,.136],[1.296,.192,.12]],true);
    // Linen-covered dress form with a turned brass neck and a shaped corset.
    add(new T.LatheGeometry([[.15,1.225],[.192,1.27],[.18,1.319],[.115,1.36],[.068,1.395],[.063,1.448],[0,1.449]].map(a=>new T.Vector2(...a)),n),cream).scale.z=.69;
    add(new T.CylinderGeometry(.073,.073,.025,n),gold,0,1.454).scale.z=.74;
    dot(gold,0,1.495,0,.036);
    for(let k=-2;k<=2;k++){
      const x=k*.055;
      wire(tint,[[x,1.276,.128-1.87*x*x],[1.12*x,1.218,.164-2*x*x],[x*.95,1.127,.131-2.3*x*x],[.89*x,1.024,.115-2.3*x*x]],.005);
    }
    const skirt=piece[1]==='Vesper'?.63:piece[1]==='Paloma'?1.17:1;
    const pos=root.children[0].geometry.attributes.position;
    for(let j=0;j<pos.count;j++)if(pos.getY(j)<.9){
      const v=1+(skirt-1)*(1-pos.getY(j)/.9);
      pos.setX(j,pos.getX(j)*v);pos.setZ(j,pos.getZ(j)*v);
    }
    root.children[0].geometry.computeVertexNormals();
    for(const s of [-1,1]){
      wire(gold,[[s*.189,1.29,.035],[s*.111,1.284,.11],[0,1.244,.156]],.004);
      if(piece[1]==='Paloma')for(let r=0;r<4;r++)wire(tint,[[s*.102,1.30,.109],[s*.23,1.32-.019*r,.091],[s*.25,1.23-.013*r,.012],[s*.133,1.278,-.093]],.024);
    }
    for(let j=0;j<4;j++){
      const belt=add(new T.CylinderGeometry(.16,.166,.027,n),j===0?gold:tint,0,.957+.018*j,0,-.156+j*.025);
      belt.scale.z=.77;
    }
    wire(tint,[[.093,.971,.103],[.187,.965,.13],[.22,.926,.119],[.105,.946,.105]],.015);
    dot(gold,.111,.965,.112,.021);
    if(detail)for(let j=0;j<44;j++){
      const x=(j-21.5)*.0076;
      dot(cream,x,1.248+.285*Math.abs(x),.156-3.43*x*x,.004);
    }
  }else if(kind==='knit'){
    // Draft each band against the same surface as the garment, including the V.
    function band(color,point,steps,rows){
      const vertices=[],indices=[];
      for(let i=0;i<=rows;i++)for(let k=0;k<steps;k++){
        vertices.push(...point(2*Math.PI*k/steps,i/rows));
        if(!i)continue;
        const a=(i-1)*steps+k,b=(i-1)*steps+(k+1)%steps;
        indices.push(a,b,a+steps,b,b+steps,a+steps);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setIndex(indices);g.computeVertexNormals();add(g,color).material.side=T.DoubleSide;
    }
    const drape=(a,t)=>{
      const dx=Math.sin(a),dz=Math.cos(a),side=Math.abs(dx);
      const shoulder=.696-.062*side**3-(dz>0?.265*Math.max(0,1-side*1.89):.024);
      const fold=Math.sin(13*a+2*t)+.45*Math.sin(24*a-t);
      const w=.22+.026*t**3+.018*Math.sin(2*Math.PI*t)+.004*fold;
      const d=.085+.019*Math.sin(t*3.2)+.007*fold;
      return [w*dx,.066+t*(shoulder-.066)+.006*Math.cos(5*a)*(1-t),d*dz];
    };
    band(tint,drape,detail?96:32,detail?26:10);
    band(cream,(a,t)=>{
      const [x,y,z]=drape(a,0);
      return [x*(.96+.04*t),y+.059*(t-1),z*(.93+.07*t)];
    },detail?96:32,3);
    wire(wood,[[-.215,.617,-.028],[0,.685,-.024],[.215,.617,-.028]],.009);
    wire(gold,[[0,.67,-.024],[0,.762,-.024],[.032,.793,-.024],[0,.814,-.024],[-.027,.798,-.024]],.004);
    for(const s of [-1,1]){
      const sleeve=(a,t)=>{
        const r=.064+.012*Math.sin(3*t)+.004*Math.sin(a*3+14*t)+.003*Math.cos(35*t+3*Math.sin(a));
        return [s*(.334-.122*t)+r*Math.sin(a),.073+.57*t-.035*s*Math.sin(a)*t, r*Math.cos(a)+.025*(1-t)];
      };
      band(tint,sleeve,n,detail?30:12);
      band(cream,(a,t)=>{
        const [x,y,z]=sleeve(a,0);
        return [x+.011*s*(1-t),y-.071*(1-t),z];
      },n,2);
      wire(cream,Array.from({length:14},(_,i)=>drape(s*i*.043,1)),.012);
      if(detail)for(let k=1;k<=5;k++)for(const twist of [-1,1]){
        const pts=Array.from({length:33},(_,i)=>{
          const [x,y,z]=drape(s*(k*.184+.025*twist*Math.sin(i*1.35)),.014+i*.029);
          return [x,y,z+.003*twist*Math.cos(i*1.35)];
        });
        wire(tint,pts,.004);
      }
    }
    wire(cream,Array.from({length:13},(_,j)=>drape(0,j/12)),.014).scale.x=1.3;
    for(let i=0;i<5;i++){
      const [x,y,z]=drape(0,.067+i*.211);
      dot(wood,x,y,z+.014,.013).scale.z=.43;
      if(detail)dot(gold,x,y,z+.019,.004);
    }
  }else if(kind==='lamp'){
    add(new T.CylinderGeometry(.172,.235,.09,n),wood,0,.045);
    add(new T.CylinderGeometry(.08,.143,.59,n),tint,0,.385);
    add(new T.CylinderGeometry(.021,.021,.72,n),gold,0,.99);
    const shade=add(new T.CylinderGeometry(.26,.438,.48,detail?96:36,1,true),tint,0,1.37);
    shade.material.side=T.DoubleSide;
    for(const [y,r] of [[1.61,.26],[1.13,.438]])hoop(gold,0,y,0,r,.009).rotation.x=Math.PI/2;
    const folds=shade.geometry.attributes.position;
    for(let j=0;j<folds.count;j++)if((j+Number(j>=folds.count/2))%2){
      folds.setX(j,folds.getX(j)*.94);folds.setZ(j,folds.getZ(j)*.94);
    }
    shade.geometry.computeVertexNormals();
    dot(cream,0,1.235,0,.115).material.emissive.set('#ffcb7f');
  }else if(kind==='sofa'){
    box(wood,0,.13,0,2.29,.19,.78,.08);
    box(tint,0,.265,0,2.47,.22,.94,.102);
    for(let j=-1;j<=1;j++){
      box(tint,j*.736,.434,.101,.735,.226,.77,.104);
      box(tint,j*.736,.648,-.307,.75,.67,.275,.13).rotation.x=-.15;
      wire(cream,[[j*.736-.34,.42,.476],[j*.736,.426,.49],[j*.736+.34,.42,.476]],.004);
    }
    for(const s of [-1,1]){
      box(tint,s*1.19,.53,0,.232,.52,.94,.113);
      box(s>0?cream:'#ba603e',s*.878,.73,-.03,.41,.392,.197,.093,-s*.26).rotation.x=-.28;
    }
  }else if(kind==='pendant'){
    add(new T.CylinderGeometry(.194,.32,.128,n),wood,0,.064);
    add(new T.LatheGeometry([[.17,.12],[.26,.29],[.354,.49],[.35,.53],[.176,.647],[.156,.72],[0,.72]].map(([x,y])=>new T.Vector2(x,y)),n),'#142928').scale.z=.68;
    for(const s of [-1,1]){
      const path=[[s*.156,.691,-.04],[s*.172,.617,.105],[s*.128,.501,.232],[0,.388,.221]];
      wire(gold,path,.008);
      if(detail)for(let i=0;i<14;i++){
        const v=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))).getPoint(i/14);
        dot(gold,v.x,v.y,v.z,.011);
      }
    }
    hoop(gold,0,.369,.228,.019,.006);
    hoop(gold,0,.284,.231,.066,.009).scale.y=1.23;
    add(new T.IcosahedronGeometry(.062,0),tint,0,.285,.235).scale.y=1.23;
    for(let i=0;i<18;i++)accent(.074*Math.sin(i*Math.PI/9),.284+.09*Math.cos(i*Math.PI/9),.234,.009);
  }else if(kind==='chair'){
    for(const s of [-1,1]){
      for(const z of [-1,1])box(wood,s*.344,.259,z*.155,.069,.604,.076,.013,s*.052).rotation.x=-z*.52;
      box(wood,s*.358,.34,0,.064,.086,.77);
      box(wood,s*.37,.602,0,.113,.09,.79,.024);
      box(tint,s*.37,.661,.05,.122,.061,.582,.028);

    }
    box(wood,0,.296,0,.82,.099,.72,.048);
    box(tint,0,.435,.05,.65,.20,.697,.086);
    box(tint,0,.715,-.282,.79,.684,.22,.109).rotation.x=-.147;
    box(cream,-.046,.663,-.063,.40,.339,.167,.082,-.13).rotation.x=-.21;
    for(let i=-2;i<=2;i++)dot(tint,i*.126,.842,-.153,.011);
    wire(cream,[[-.28,.49,.387],[0,.49,.402],[.28,.49,.387]],.004);
  }else if(kind==='bag'){
    box(tint,0,.215,0,.592,.40,.236,.068);
    box(wood,0,.312,.12,.556,.17,.032,.033);
    wire(tint,[[-.272,.372,.143],[-.054,.263,.151],[.078,.241,.15],[.272,.372,.142]],.008);
    if(detail)for(let i=-20;i<=20;i++)dot('#f3bc7e',i*.012,.24+.119*Math.abs(i/20),.145,.0025);
    for(const s of [-1,1]){
      wire(wood,[[-.153,.38,.074*s],[-.139,.56,.074*s],[0,.624,.074*s],[.139,.56,.074*s],[.153,.38,.074*s]],.021);
      for(const x of [-.15,.15])hoop(gold,x,.407,.096*s,.036,.009);
      wire(gold,[[s*.25,.25,.137],[s*.25,.09,.118],[s*.214,.055,.117],[0,.055,.118]],.003);
    }
    box(gold,0,.235,.154,.097,.081,.023,.015);box(wood,0,.23,.17,.052,.009,.01,.004);
  }else if(kind==='ring'){
    hoop(gold,0,.285,0,.245,.042);
    // Stepped crown and faceted pavilion with a flat table.
    const cut=new T.LatheGeometry([[0,-.109],[.105,-.044],[.166,-.002],[.165,.016],[.142,.049],[.103,.076],[0,.076]]
      .map(([x,y])=>new T.Vector2(x,y)),10).toNonIndexed();
    cut.computeVertexNormals();
    const jewel=add(cut,tint,0,.595,0);
    jewel.scale.set(.91,1.11,1.16);jewel.rotation.y=.39;
    for(const s of [-1,1])for(const t of [-1,1]){
      wire(gold,[[s*.092,.518,t*.092],[s*.122,.606,t*.122],[s*.104,.641,t*.112]],.009);
      dot(gold,s*.104,.641,t*.112,.011);
    }
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      accent(.171*Math.sin(a),.56,.19*Math.cos(a),.023);
    }
    for(const s of [-1,1]){
      wire(gold,[[s*.227,.37,0],[s*.13,.474,0],[s*.138,.595,0]],.021);
      for(let i=0;i<6;i++){
        const a=.55+i*.174;accent(s*.25*Math.sin(a),.285+.25*Math.cos(a),.039,.018);
      }
    }
    hoop(gold,0,.535,0,.159,.019).rotation.x=1.57;
  }else{
    // Loft a trainer through heel, arch, forefoot and toe cross sections.
    const sections=[[-.49,.001,.34],[-.461,.124,.405],[-.39,.159,.424],[-.26,.165,.365],[-.139,.151,.45],[0,.16,.372],[.146,.185,.252],[.26,.199,.212],[.38,.18,.192],[.465,.112,.177],[.498,.001,.157]];
    function upper(c,base,top){
      const verts=[],faces=[];
      sections.forEach(([x,w,h],j)=>{
        for(let k=0;k<n;k++){
          const a=2*Math.PI*k/n,sy=Math.sin(a),sz=Math.cos(a),curve=x>.28?(x-.28)*.22:0;
          verts.push(x,curve+base+(top||h-base)*(.5+.5*Math.sign(sy)*Math.abs(sy)**.6),w*Math.sign(sz)*Math.abs(sz)**.71*(top?1.06:1));
          if(j){const a0=(j-1)*n+k,b0=(j-1)*n+(k+1)%n;faces.push(a0,a0+n,b0,b0,a0+n,b0+n);}
        }
      });
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);g.computeVertexNormals();
      add(g,c).material.side=T.DoubleSide;
    }
    upper(wood,.007,.036);upper(cream,.032,.077);upper(tint,.083);
    dot(ink,-.314,.396,0,.127).scale.set(1.107,.29,.84);
    hoop(tint,-.314,.413,0,.118,.026).scale.set(1.16,.834,1);
    root.children.at(-1).rotation.x=Math.PI/2;
    box(tint,-.132,.402,0,.124,.119,.172,.029,.49);
    // Sample the upper's superellipse at both ends and over the tongue.
    function vamp(x,z){
      const j=sections.findIndex(([p])=>p>x),a=sections[j-1],b=sections[j];
      const t=(x-a[0])/(b[0]-a[0]),w=a[1]+(b[1]-a[1])*t,h=a[2]+(b[2]-a[2])*t;
      return .083+(h-.083)*(.5+.5*Math.max(0,1-(Math.abs(z)/w)**(2/.71))**.3);
    }
    for(const s of [-1,1]){
      const edge=[];
      for(let i=0;i<6;i++){
        const x=-.122+i*.047,z=.104*s,y=vamp(x,z);
        edge.push([x,y-.012,z*1.14]);
        if(detail)hoop(wood,x,y+.003,z,.012,.003).rotation.set(1.57+s*.44,.63,0);
        if(i===5)continue;
        const lace=Array.from({length:9},(_,j)=>{
          const u=j/8,lx=x+u*.047,lz=z*(1-2*u);
          return [lx,vamp(lx,lz)+.005+Math.sin(Math.PI*u)*(.012+.007*s),lz];
        });
        wire(cream,lace,.007);
      }
      wire(tint,edge,.007);
      if(detail){
        for(let j=0;j<39;j++){
          const x=-.435+j*.022;
          const section=sections.findIndex(([p])=>p>x),a=sections[section-1],b=sections[section];
          const w=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
          dot('#ad885a',x,.079+Math.max(0,x-.28)*.22,w*1.049*s,.0037).scale.x=2.1;
        }
        for(let j=0;j<4;j++)for(let k=0;k<3;k++)dot(wood,.23+.026*j,vamp(.23+.026*j,.031*(k+.5))+Math.max(0,.026*j-.05)*.22,s*.031*(k+.5),.004);
      }
    }
    if(detail)for(let i=0;i<22;i++)box(wood,-.411+i*.04,.017+Math.max(0,i-17)*.009,0,.024,.032,.211,.009);
  }
  return root;
}
