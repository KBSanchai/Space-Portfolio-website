# Compresses the Sketchfab models in "space 3d model" into web-sized files in public/models.
# 1. Optional geometry pre-pass (scripts/reduce-geometry.mjs): strip unused UV sets,
#    weld, simplify with seams unlocked, optionally drop a mesh layer.
# 2. gltf-transform optimize: textures -> WebP (resized), meshopt geometry compression.
# Re-run after replacing a source model:  powershell -ExecutionPolicy Bypass -File scripts/optimize-models.ps1

$root = Join-Path $PSScriptRoot '..'
$src = Join-Path $root 'space 3d model'
$out = Join-Path $root 'public\models'
$tmp = Join-Path $env:TEMP 'sanchai-models'
New-Item -ItemType Directory -Force $out, $tmp | Out-Null

# source, output, texture size, simplify ratio (1 = keep), simplify error, drop-mesh regex, simplify mode
# ('permissive' also collapses across UV seams: for seam-dense scans like the mech)
$models = @(
  @('light_fighter_spaceship_-_free_-.glb',  'fighter.glb',      2048, 0.6,  0.005, ''),
  @('spaceship32_8k_resolution.glb',         'gunship.glb',      512,  0.15, 0.01,  ''),
  # Object_11-14 are the rock ground the mech stands on; it floats in space here.
  @('graviom.glb',                           'mech.glb',         1024, 0.02, 0.04,  '^Object_1[1-4]$', 'permissive'),
  @('desert_planet_colony._day_1.glb',       'colony.glb',       512,  1,    0,     ''),
  @('earth-like_planet.glb',                 'earth.glb',        1024, 1,    0,     ''),
  @('fire_planet.glb',                       'fire-planet.glb',  1024, 1,    0,     ''),
  @('pixel_planet_wise_0855-0714.glb',       'pixel-planet.glb', 256,  1,    0,     ''),
  @('pbr_barren_planet_6.glb',               'moon-barren.glb',  512,  0.05, 0.05,  '^clouds_clouds'),
  @('pbr_dark_planet_4.glb',                 'moon-dark.glb',    512,  0.05, 0.05,  '^clouds_clouds'),
  @('pbr_desert_planet.glb',                 'moon-desert.glb',  512,  0.05, 0.05,  '^clouds_clouds'),
  @('pbr_desert_planet_3_-_8k_textures.glb', 'moon-sand.glb',    512,  0.05, 0.05,  '^clouds_clouds'),
  @('theia_prime_f_-_the_black_hole.glb',    'black-hole.glb',   1024, 1,    0,     ''),
  @('space_station.glb',                     'station.glb',      1024, 1,    0,     ''),
  @('ufo_flying_saucer_spaceship_ovni.glb',  'ufo.glb',          512,  0.15, 0.01,  ''),
  @('scifi_drone.glb',                       'drone.glb',        512,  0.5,  0.005, ''),
  @('space_maintenance_robot.glb',           'guide-robot.glb',  512,  0.25, 0.004, '')
)

foreach ($m in $models) {
  $in = Join-Path $src $m[0]
  $dst = Join-Path $out $m[1]
  Write-Host "-> $($m[1])"
  # Old spec-gloss materials (three.js no longer reads them): convert to metal-rough.
  if ($m[0] -like 'theia_prime*') {
    $mr = Join-Path $tmp ('mr-' + $m[1])
    npx gltf-transform metalrough $in $mr
    $in = $mr
  }
  if ($m[3] -lt 1 -or $m[5]) {
    $pre = Join-Path $tmp $m[1]
    $mode = if ($m.Count -gt 6) { $m[6] } else { '' }
    node (Join-Path $PSScriptRoot 'reduce-geometry.mjs') $in $pre $m[3] $m[4] $m[5] $mode
    $in = $pre
  }
  npx gltf-transform optimize $in $dst --texture-compress webp --texture-size $m[2] --compress meshopt --simplify false
}
