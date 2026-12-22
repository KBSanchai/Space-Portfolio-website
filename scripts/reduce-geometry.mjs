// Geometry pre-pass for heavy models: drops unused vertex attributes, welds
// seams, then simplifies with borders unlocked so seam-heavy meshes still reduce.
// Usage: node scripts/reduce-geometry.mjs <in.glb> <out.glb> <ratio> <error> [dropMeshRegex] [permissive]
// dropMeshRegex removes meshes whose name matches (e.g. a dense clouds layer).
// permissive: also collapse across UV/normal seams (meshoptimizer 'Permissive'),
// weighting normals and UVs so textures still line up. For seam-dense scans
// that the normal simplifier cannot reduce.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { compactPrimitive, dedup, prune, weld, simplify } from '@gltf-transform/functions'
import { MeshoptSimplifier } from 'meshoptimizer'

const [, , input, output, ratio = '0.1', error = '0.02', drop, mode] = process.argv
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(input)

if (drop) {
  const re = new RegExp(drop)
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh()
    if (mesh && re.test(mesh.getName())) {
      console.log('dropping mesh', mesh.getName())
      node.setMesh(null)
    }
  }
}

// Keep only TEXCOORD_0: none of these materials use the extra UV sets.
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives())
    for (const sem of prim.listSemantics())
      if (/^TEXCOORD_[1-9]/.test(sem)) prim.setAttribute(sem, null)

await MeshoptSimplifier.ready
if (mode === 'permissive') {
  await doc.transform(dedup(), prune({ keepAttributes: false }), weld())
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION')
      const idx = prim.getIndices()
      if (!pos || !idx) continue
      const n = pos.getCount()
      const positions = new Float32Array(n * 3)
      const attrs = new Float32Array(n * 5)
      const nrm = prim.getAttribute('NORMAL')
      const uv = prim.getAttribute('TEXCOORD_0')
      const v = [0, 0, 0]
      for (let i = 0; i < n; i++) {
        pos.getElement(i, v)
        positions.set(v, i * 3)
        if (nrm) attrs.set(nrm.getElement(i, [0, 0, 0]), i * 5)
        if (uv) attrs.set(uv.getElement(i, [0, 0]), i * 5 + 3)
      }
      const indices = new Uint32Array(idx.getArray())
      const target = Math.floor((indices.length * Number(ratio)) / 3) * 3
      const [out] = MeshoptSimplifier.simplifyWithAttributes(
        indices, positions, 3, attrs, 5, [0.5, 0.5, 0.5, 1, 1], null, target, Number(error), ['Permissive', 'Prune'],
      )
      idx.setArray(out)
      compactPrimitive(prim)
      console.log(`  ${mesh.getName()}: ${indices.length / 3} -> ${out.length / 3} triangles`)
    }
  await doc.transform(prune())
} else {
  await doc.transform(
    dedup(),
    prune({ keepAttributes: false }),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: Number(ratio), error: Number(error), lockBorder: false }),
    prune(),
  )
}
await io.write(output, doc)
console.log('reduced', input, '->', output)
