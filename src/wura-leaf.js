import * as T from 'three';

// A cut plantain leaf. Continuous bands run out from the midrib, with
// occasional browned edges, tiny scratches and variation along each fold.
let texture;
export function plantainLeaf(){
  if(texture)return texture;
  const n=512,data=new Uint8Array(n*n*4);
  const fract=x=>x-Math.floor(x);
  const hash=x=>fract(Math.sin(18.32*x+7.82)*42231.93);
  const noise=x=>T.MathUtils.lerp(hash(Math.floor(x)),hash(Math.floor(x)+1),fract(x));
  let seed=87;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const z=2*j/n-1,x=2*i/n-1+.064*Math.sin(z*3),r=Math.abs(x),k=(j*n+i)*4;
    const u=(z-.57*r+.23*x*x+.018*Math.sin(z*22)*r)*77;
    const rib=Math.max(0,1-r/(.012+.005*z));
    const streak=noise(u*.12)*.39+noise(u*.9)*.24+noise(u*4)*.21;
    seed=seed*16807%2147483647;
    const v=.42+streak+.23*r+.13*Math.cos(u*2.82)+seed/2147483647*.14;
    data[k]=v*47+rib*94;data[k+1]=v*81+rib*79;data[k+2]=v*34+rib*24;data[k+3]=255;
  }
  texture=new T.DataTexture(data,n,n);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.anisotropy=4;texture.needsUpdate=true;
  return texture;
}
