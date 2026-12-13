import * as T from 'three';

// Hand-lettered for the arched wall. The rising W and the long tail on
// the y echo the restaurant's logo. Fixed outlines keep the same weight
// and spacing on a phone without waiting for web fonts in the city scene.
const bowl=tail=>'M36 46 Q39 39 52 45 Q40 80 46 82 '+tail+' C12 106 -8 94 2 66 C8 48 27 31 36 46 Z M32 54 C29 48 21 55 17 69 C10 94 28 82 32 54 Z';
const strokes={
  W:'M4 36 C-9 17 14 7 30 10 Q40 11 38 23 L29 72 Q48 33 57 22 C61 17 72 19 71 26 L64 71 C75 36 91 7 107 5 Q118 4 116 13 Q100 12 89 34 Q74 60 68 88 C65 99 46 99 46 87 Q47 64 54 44 Q37 72 30 89 C27 99 8 97 9 88 L21 22 Q12 21 9 36 Q7 40 4 36 Z',
  a:bowl('Q49 84 58 73 L61 78 C53 97 31 101 29 87'),
  last:bowl('C58 81 69 64 74 53 Q80 50 78 58 C71 87 40 113 29 87'),
  k:'M1 90 Q6 54 20 16 C24 8 40 6 39 15 L25 58 C50 26 67 53 39 69 L33 72 C38 87 46 87 56 72 L59 78 C47 103 25 101 20 76 Q17 83 16 93 Q8 99 1 90 Z M20 69 C34 65 45 41 31 53 Q24 58 20 69 Z',
  y:'M8 47 Q12 39 25 44 C9 98 25 93 37 47 Q44 38 55 45 L41 102 C34 143 -33 140 -55 104 Q-56 100 -51 100 C-18 129 23 124 25 98 L27 87 C11 105 -10 96 8 47 Z',
  e:'M17 76 C19 94 43 82 54 66 L58 70 C46 102 -11 112 2 67 C14 29 60 36 41 63 Q33 74 17 76 Z M17 68 C29 64 36 48 29 51 Q22 53 17 68 Z',
  u:'M10 44 Q17 39 26 44 C10 91 22 99 39 46 Q47 39 55 46 C45 81 45 96 62 71 L66 76 C57 100 33 102 32 86 C16 105 -11 100 10 44 Z',
  r:'M1 90 L14 46 Q21 40 29 46 L26 57 C46 28 56 43 46 59 Q37 54 29 66 Q21 78 17 93 Q7 99 1 90 Z',
};
const letters=[['W',0],['a',84],['a',134],['k',184],['y',234],['e',285],['W',355],['u',436],['r',486],['last',529]];

export function wuraWordmark(){
  const canvas=document.createElement('canvas');
  canvas.width=1240;canvas.height=288;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);ctx.translate(8,4);
  const paths=letters.map(([glyph,x])=>[new Path2D(strokes[glyph]),x]);
  for(const [dy,ink] of [[3,'#701023'],[1.5,'#d89556'],[0,'#fffcf1']]){
    ctx.fillStyle=ink;
    for(const [path,x] of paths){
      ctx.save();ctx.translate(x,dy);
      ctx.fill(path,'evenodd');ctx.restore();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
}
