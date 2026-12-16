// Run with the directory of 1k Poly Haven Diffuse and nor_gl JPEGs.
import sharp from 'sharp';
const mats='american_walnut_veneer herringbone_parquet marble_01 marble_tiles knitted_fleece velour_velvet brown_leather quatrefoil_jacquard_fabric'.split(' ');
for(const kind of ['diff','nor_gl']){
  const parts=[];
  for(const [i,name] of mats.entries()){
    const file=sharp(process.argv[2]+'/'+name+'_'+kind+'_1k.jpg');
    const {channels}=await file.stats();
    const mean=channels.map(c=>Math.round(c.mean));
    console.log(name,mean);
    parts.push({input:await file.resize(512,512).png().toBuffer(),left:i%4*512,top:Math.floor(i/4)*512});
  }
  await sharp({create:{width:2048,height:1024,channels:3,background:'white'}}).composite(parts).webp({quality:kind==='diff'?88:77}).toFile('src/assets/showrooms/'+kind+'.webp');
}
