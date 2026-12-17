import fs from 'fs';
for (const f of process.argv.slice(2)) {
  const b = fs.readFileSync(f); const len = b.readUInt32LE(12);
  const j = JSON.parse(b.slice(20, 20 + len).toString());
  const mins=[1e9,1e9,1e9], maxs=[-1e9,-1e9,-1e9];
  for (const m of j.meshes||[]) for (const p of m.primitives) { const a=j.accessors[p.attributes.POSITION]; if(a.min) for(let i=0;i<3;i++){mins[i]=Math.min(mins[i],a.min[i]);maxs[i]=Math.max(maxs[i],a.max[i]);} }
  console.log(f, 'nodes', j.nodes?.length, 'meshes', (j.meshes||[]).map(m=>m.name).join(','), '| mats', (j.materials||[]).map(m=>m.name).join(','), '| imgs', (j.images||[]).length, '| anims', (j.animations||[]).map(a=>a.name).join(','), '| skins', (j.skins||[]).length, '| local bbox', mins.map(v=>v.toFixed(2)), maxs.map(v=>v.toFixed(2)));
  console.log('  node scales:', (j.nodes||[]).filter(n=>n.scale||n.rotation).slice(0,4).map(n=>JSON.stringify({n:n.name,s:n.scale,r:n.rotation})).join(' '));
}
