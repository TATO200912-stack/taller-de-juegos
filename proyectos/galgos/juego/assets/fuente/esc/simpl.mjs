import {MeshoptSimplifier as S} from '../node_modules/meshoptimizer/index.js';import fs from 'fs';
await S.ready;const rd=(f,T)=>{const b=fs.readFileSync(f);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const V=rd('s_v.bin',Float32Array),N=rd('s_n.bin',Float32Array),I=rd('s_i.bin',Uint32Array);const n=+process.argv[2]*3,w=+(process.argv[3]||.5);
const L=fs.existsSync('s_l.bin')?new Uint8Array(fs.readFileSync('s_l.bin')):null;const [r,e]=S.simplifyWithAttributes(I,V,3,N,3,[w,w,w],L,n,.05,['LockBorder']);console.log('tri',I.length/3,'->',r.length/3,'err',e);fs.writeFileSync('s_o.bin',Buffer.from(r.buffer,r.byteOffset,r.byteLength));
