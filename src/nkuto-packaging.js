import * as THREE from 'three';
import { brandImage } from './accra-brand-media.js';

// Scale and silhouettes are based on Nkuto Haven’s public product photographs.
export function createNkutoPackaging(mesh) {
  const finish = (color, roughness) => new THREE.MeshStandardMaterial({color, roughness});
  const amber = finish(0x522b14, .25);
  const amberRim = finish(0x7b4827, .31);
  const black = finish(0x191615, .25);
  const dropperRubber = finish(0x1c1b1a, .74);
  const balm = finish(0xe6ce80, .43);
  const cream = finish(0xf0e8d7, .66);
  const clearCap = finish(0xbbae92, .29);
  const oak = finish(0xcc9a63, .64);
  const oakEdge = finish(0xae7c49, .62);
  const lining = finish(0xb79665, .92);
  const yellow = finish(0xe5ba3b, .57);
  const logo = new Image();
  const textures = [];
  const face = -Math.PI / 2;

  function label(lines, background, color, border) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 352;
    const context = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const draw = () => {
      context.fillStyle = background;
      context.fillRect(0,0,384,352);
      context.strokeStyle = border;
      context.lineWidth = 3;
      context.strokeRect(11,11,362,330);
      context.fillStyle = color;
      context.textAlign = 'center';
      if (logo.naturalWidth && color === '#fff5de') context.drawImage(logo,74,34,236,123);
      else {
        context.font = '700 49px Georgia, serif';
        context.fillText('NKŪTO',192,106);
        context.font = '700 20px Arial, sans-serif';
        context.fillText('H A V E N',192,134);
      }
      context.font = '700 29px Arial, sans-serif';
      lines.forEach((text,i) => context.fillText(text,192,194+i*34,344));
      context.font = '600 17px Arial, sans-serif';
      context.fillText('MADE IN GHANA',192,307);
      texture.needsUpdate = true;
    };
    draw();
    textures.push(draw);
    return new THREE.MeshStandardMaterial({map:texture, color:0xffffff, roughness:.53, polygonOffset:true, polygonOffsetFactor:-1});
  }
  const ready=new Promise(resolve=>{
    logo.onload=()=>{textures.forEach(draw=>draw());resolve();};
    logo.onerror=resolve; // Printed fallback is already drawn.
  });
  logo.src = brandImage('nkuto-logo-dark');

  const jarLabels = [
    label(['WHIPPED SHEA','500 g'],'#462411','#fff5de','#a68a6a'),
    label(['BALANCE WITH','WILD HONEY'],'#462411','#fff5de','#a68a6a'),
    label(['GLO WITH VIRGIN','COCONUT OIL'],'#42200f','#fff5de','#a68a6a'),
    label(['SWEET ALMOND &','VITAMIN E OIL'],'#472512','#fff5de','#a68a6a'),
    label(['HONEY &','TEA TREE OIL'],'#452711','#fff5de','#a68a6a'),
  ];
  const dropperLabels = [
    label(['OIL BLENDS','50 mL'],'#4a260e','#fff5de','#9d7a55'),
    label(['LUXE SHIMMER','50 mL'],'#522b14','#fff5de','#a68a6a'),
  ];
  const lipLabel = label(['LIP BALM'],'#e6bb42','#211911','#a97526');
  const giftLabel = label(['SHEA CARE','GIFT SET'],'#e5ba3b','#211911','#9f6c22');

  const revolve = (profile, segments = 24) => new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)),segments);
  const jarBody = revolve([[0,0],[.068,0],[.075,.007],[.077,.015],[.077,.142],[.071,.153],[.057,.158],[0,.158]]);
  const jarFoot = revolve([[.069,.004],[.075,.006],[.078,.012],[.077,.019]]);
  const jarLid = revolve([[0,.151],[.074,.151],[.080,.156],[.080,.182],[.075,.19],[0,.19]],32);
  const jarBand = new THREE.CylinderGeometry(.0775,.0775,.102,18,1,true,face-.89,1.78);
  const dropperBody = revolve([[0,0],[.032,0],[.038,.006],[.04,.019],[.04,.128],[.037,.14],[.028,.15],[.023,.16],[.023,.18],[0,.18]]);
  const collar = revolve([[0,.165],[.026,.165],[.028,.169],[.028,.197],[.025,.201],[0,.201]]);
  const bulb = revolve([[.018,.195],[.019,.204],[.017,.228],[.014,.24],[.007,.245],[0,.246]],20);
  const dropperBand = new THREE.CylinderGeometry(.0405,.0405,.10,16,1,true,face-.95,1.9);
  const lipTube = revolve([[0,0],[.018,0],[.019,.005],[.019,.079],[.017,.083],[0,.083]],16);
  const lipCap = revolve([[.018,.078],[.019,.080],[.019,.122],[.016,.126],[0,.126]],16);
  const lipBand = new THREE.CylinderGeometry(.0195,.0195,.046,12,1,true,face-1,2);

  // Store geometry is merged by material. Repeat the silhouettes without retaining scene nodes.
  const jarParts = [jarBody,jarFoot,jarLid,jarBand];
  const put = (geometry, u, h, v, material, rotation, scale) =>
    mesh(geometry.clone().scale(...scale),u,h,v,material,rotation);
  function jar(u,h,v,index,turn=0) {
    const rotation = [0,turn,0];
    const scale = index === 0 ? [.73,.78,.73] : [.65,.63,.65];
    [amber,amberRim,black,jarLabels[index]].forEach((mat,i) =>
      put(jarParts[i],u,h+(i===3 ? .081*scale[1] : 0),v,mat,rotation,scale));
  }

  function dropper(u,h,v,index,turn=0) {
    const rotation = [0,turn,0];
    const scale = [.57,.56,.57];
    put(dropperBody,u,h,v,index===0?amber:amberRim,rotation,scale);
    put(collar,u,h,v,black,rotation,scale);
    put(bulb,u,h,v,dropperRubber,rotation,scale);
    put(dropperBand,u,h+.072*scale[1],v,dropperLabels[index],rotation,scale);
  }

  function lip(u,h,v,index=0) {
    const rotation = [0,index*.12,0];
    const scale = [.59,.63,.59];
    put(lipTube,u,h,v,index?black:balm,rotation,scale);
    put(lipCap,u,h,v,index?black:clearCap,rotation,scale);
    put(lipBand,u,h+.047*scale[1],v,lipLabel,rotation,scale);
  }

  function gift(u,h,v,mini,open) {
    const width = mini ? .23 : .36;
    const depth = mini ? .17 : .31;
    const height = mini ? .066 : .12;
    const box = (x,y,z,w,tall,d,mat) => mesh(new THREE.BoxGeometry(w,tall,d),x,y,z,mat);
    box(u,h+.009,v,depth,.018,width,oakEdge);
    box(u,h+.020,v,depth-.029,.013,width-.029,lining);
    for (const side of [-1,1]) {
      box(u+side*(depth/2-.009),h+height/2,v,.018,height,width,oak);
      box(u,h+height/2,v+side*(width/2-.009),depth-.036,height,.018,oak);
    }
    if (open && !mini) {
      box(u+.033,h+.067,v+.083,.13,.10,.145,cream);
      box(u+.033,h+.116,v+.083,.133,.014,.147,yellow);
      for (const d of [-.057,.057]) {
        const roll = new THREE.CylinderGeometry(.049,.049,.104,16).rotateZ(Math.PI/2);
        mesh(roll,u-.084,h+.07,v+d,cream);
      }
      box(u+.041,h+.055,v-.085,.134,.062,.104,yellow);
    } else if(!open) {
      box(u,h+height-.008,v,depth-.012,.014,width-.012,oak);
      const tag = new THREE.PlaneGeometry(width*.52, height*.53);
      mesh(tag,u-depth/2-.001,h+height*.51,v,giftLabel,[0,face,0]);
      box(u,h+height+.001,v-width*.29,depth+.001,.006,.014,yellow);
    }
  }
  return {jar,dropper,lip,gift,ready};
}
