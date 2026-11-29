// Re-packs the people models from their originals: WebP textures at most 512 px (plenty at street
// distance, and a quarter of the graphics memory) and meshopt-compressed geometry,
// but with vertex positions kept as exact floats (normals, UVs and weights are still quantized). Quantized positions broke the code that reads
// each body's shape to fit hair, glasses, bags and aprons.
//   node tools/pack-people.mjs <original.glb> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, resample, textureCompress, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const [input, output] = process.argv.slice(2);
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);
await doc.transform(dedup(), resample(), prune(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD|JOINTS|WEIGHTS)/ }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512] }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(output, doc);
