import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Each design stands on Y=0. The gallery and viewer share the same silhouettes.
export function pieceModel(piece,detail=false){
  const [kind,,,tint]=piece;
  const root=new T.Group(),cache=new Map(),n=detail?48:18;
  function material(color){
    if(cache.has(color))return cache.get(color);
    const metal=color===gold;
    const m=new T.MeshStandardMaterial({color,roughness:metal?.22:kind==='ring'?.17:.65,metalness:metal?.58:0});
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
  // Radial fabric sections, with folds strongest near the hem.
  function fabric(rows,pleat=false){
    const p=[],indices=[],steps=pleat?(detail?144:56):n;
    rows.forEach(([y,w,d,ripple=0],i)=>{
      for(let k=0;k<steps;k++){
        const a=k*Math.PI*2/steps,f=1+ripple*Math.cos(14*a);
        p.push(w*Math.sin(a)*f,y+.12*ripple*Math.cos(14*a),d*Math.cos(a)*f);
        if(i){const b=(i-1)*steps+k,c=(i-1)*steps+(k+1)%steps;indices.push(b,c,b+steps,b+steps,c,c+steps);}
      }
    });
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();
    const o=add(g,tint);o.material.side=T.DoubleSide;
  }
  if(kind==='dress'){
    fabric([[.03,.525,.4,.07],[.06,.52,.4,.07],[.43,.37,.31,.08],[.76,.27,.19,.045],[.93,.166,.112],[1.07,.156,.12],[1.24,.223,.163],[1.31,.225,.15],[1.41,.146,.08],[1.45,.085,.063]],true);
    const skirt=piece[1]==='Vesper'?.63:piece[1]==='Paloma'?1.17:1;
    const pos=root.children[0].geometry.attributes.position;
    for(let j=0;j<pos.count;j++)if(pos.getY(j)<.9){
      const v=1+(skirt-1)*(1-pos.getY(j)/.9);
      pos.setX(j,pos.getX(j)*v);pos.setZ(j,pos.getZ(j)*v);
    }
    root.children[0].geometry.computeVertexNormals();
    if(piece[1]==='Paloma')for(const s of [-1,1])dot(tint,.232*s,1.332,0,.127).scale.y=1.17;
    for(const s of [-1,1]){
      wire(gold,[[s*.19,1.31,.081],[s*.11,1.28,.14],[0,1.21,.167]],.007);
      wire(tint,[[s*.05,1.4,0],[s*.21,1.42,0],[s*.245,1.36,.045],[s*.2,1.3,.082]],.042);
    }
    add(new T.CylinderGeometry(.16,.164,.05,n),gold,0,1.015).scale.z=.76;
    box(ink,0,1.017,.128,.081,.043,.011);
    dot(gold,0,1.018,.141,.016);
    for(let i=0;i<11;i++)dot(gold,(i-5)*.014,1.402+.0018*(i-5)**2,.088,.008);
  }else if(kind==='knit'){
    box(tint,0,.36,0,.52,.68,.22,.085);
    for(const s of [-1,1]){
      box(tint,s*.318,.347,0,.17,.686,.187,.07,s*.246);
      box(cream,s*.39,.069,0,.155,.087,.175,.034,s*.246);
      wire(cream,[[s*.1,.711,-.04],[s*.116,.67,.095],[s*.072,.55,.12],[0,.448,.117]],.024);
      if(detail)for(let k=1;k<12;k++)wire(tint,[[s*k*.019,.081,.11],[s*k*.019,.35,.112],[s*k*.017,.60,.11]],.003);
    }
    box(cream,0,.059,0,.514,.077,.219,.035);
    box(cream,0,.244,.11,.043,.39,.02,.009);
    for(let i=0;i<5;i++)dot(wood,0,.104+i*.077,.127,.014);
    for(const x of [-.147,.147])box(tint,x,.20,.12,.138,.136,.025,.018);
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
    for(let i=0;i<18;i++)dot(cream,.074*Math.sin(i*Math.PI/9),.284+.09*Math.cos(i*Math.PI/9),.234,.009);
  }else if(kind==='chair'){
    for(const s of [-1,1]){
      for(const z of [-.29,.29])box(wood,s*.33,.158,z,.06,.32,.068,.017,s*.12);
      box(wood,s*.358,.34,0,.064,.086,.77);
      box(tint,s*.373,.535,0,.147,.44,.77,.072);
      wire(tint,[[s*.37,.44,.385],[s*.37,.735,.35],[s*.37,.755,.18],[s*.37,.755,-.32]],.009);
    }
    box(wood,0,.296,0,.82,.099,.72,.048);
    box(tint,0,.435,.05,.65,.20,.697,.086);
    box(tint,0,.715,-.282,.79,.684,.22,.109).rotation.x=-.147;
    box(cream,-.086,.663,-.063,.40,.339,.167,.082,-.13).rotation.x=-.21;
    for(let i=-2;i<=2;i++)dot(tint,i*.126,.842,-.153,.011);
    wire(cream,[[-.28,.49,.387],[0,.49,.402],[.28,.49,.387]],.004);
  }else if(kind==='bag'){
    box(tint,0,.215,0,.592,.40,.236,.068);
    box(wood,0,.312,.12,.556,.17,.032,.033);
    for(const s of [-1,1]){
      wire(wood,[[-.153,.38,.074*s],[-.139,.56,.074*s],[0,.624,.074*s],[.139,.56,.074*s],[.153,.38,.074*s]],.021);
      for(const x of [-.15,.15])hoop(gold,x,.407,.096*s,.036,.009);
      wire(gold,[[s*.25,.25,.137],[s*.25,.09,.118],[s*.214,.055,.117],[0,.055,.118]],.003);
    }
    box(gold,0,.235,.154,.097,.081,.023,.015);box(wood,0,.23,.17,.052,.009,.01,.004);
  }else if(kind==='ring'){
    hoop(gold,0,.285,0,.245,.042);
    // Stepped crown and faceted pavilion with a flat table.
    const cut=new T.LatheGeometry([[.001,-.106],[.105,-.044],[.166,-.002],[.165,.016],[.142,.049],[.103,.076],[0,.076]]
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
      dot(cream,.171*Math.sin(a),.56,.19*Math.cos(a),.023);
    }
    for(const s of [-1,1]){
      wire(gold,[[s*.227,.37,0],[s*.13,.474,0],[s*.138,.595,0]],.021);
      for(let i=0;i<6;i++){
        const a=.55+i*.174;dot(cream,s*.25*Math.sin(a),.285+.25*Math.cos(a),.039,.018);
      }
    }
    hoop(gold,0,.535,0,.159,.019).rotation.x=1.57;
  }else{
    // Loft a trainer through heel, arch, forefoot and toe cross sections.
    const sections=[[-.49,.04,.34],[-.461,.124,.405],[-.39,.159,.424],[-.26,.165,.365],[-.139,.151,.45],[0,.16,.372],[.146,.185,.252],[.26,.199,.212],[.38,.18,.192],[.465,.112,.177],[.498,.026,.157]];
    function upper(c,base,top){
      const verts=[],faces=[];
      sections.forEach(([x,w,h],j)=>{
        for(let k=0;k<n;k++){
          const a=2*Math.PI*k/n,sy=Math.sin(a),sz=Math.cos(a),curve=x>.28?(x-.28)*.22:0;
          verts.push(x,curve+base+(top||h-base)*(.5+.5*Math.sign(sy)*Math.abs(sy)**.6),w*Math.sign(sz)*Math.abs(sz)**.71*(top?1.06:1));
          if(j){const a0=(j-1)*n+k,b0=(j-1)*n+(k+1)%n;faces.push(a0,b0,a0+n,b0,b0+n,a0+n);}
        }
      });
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);g.computeVertexNormals();
      add(g,c).material.side=T.DoubleSide;
    }
    upper(wood,.007,.052);upper(cream,.055,.091);upper(tint,.104);
    dot(ink,-.314,.373,0,.127).scale.set(1.14,.38,.84);
    box(tint,-.132,.403,0,.117,.121,.186,.04,.49);
    for(let i=0;i<5;i++){
      const x=-.117+i*.057,y=.441-i*.04;
      wire(cream,[[x,y-.049,-.108],[x+.018,y,.001],[x,y-.049,.108]],.012);
    }
    for(const s of [-1,1])for(let i=0;i<2;i++)wire(cream,[[-.301+i*.104,.189,.153*s],[-.164+i*.105,.215,.158*s],[-.052+i*.1,.317,.15*s]],.018);
    for(let i=0;i<10;i++)box(wood,-.399+i*.083,.027+Math.max(0,i-8)*.012,0,.048,.045,.235,.012);
  }
  return root;
}
