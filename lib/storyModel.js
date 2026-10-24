// Keep only the active destination's bytes. GPU resources belong to its canvas.
let cached = null;
export function preloadStoryModel(url) {
  if (cached?.url === url) return cached.promise;
  cached?.controller.abort();
  const controller = new AbortController();
  const promise = fetch(url, { signal: controller.signal }).then(response => {
    if (!response.ok) throw new Error('No se pudo cargar el personaje');
    return response.arrayBuffer();
  });
  promise.catch(() => {});
  cached = { url, controller, promise };
  return promise;
}
export function disposeStoryModel(root) {
  const geometries = new Set(), materials = new Set(), textures = new Set(), skeletons = new Set();
  root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.skeleton) skeletons.add(object.skeleton);
    if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(m => materials.add(m));
  });
  materials.forEach(m => { Object.values(m).forEach(v => { if (v?.isTexture) textures.add(v); }); m.dispose(); });
  geometries.forEach(g => g.dispose()); textures.forEach(t => { t.dispose(); t.image?.close?.(); }); skeletons.forEach(s => s.dispose());
}
// These names were inspected in the supplied GLBs. No cross-character retargeting.
export const danceBones = {
  fiona: [['upperarm_l_21', 'z', .65], ['upperarm_r_42', 'z', -.65], ['lowerarm_l_19', 'y', .65], ['lowerarm_r_40', 'y', -.65], ['thigh_l_62', 'x', .35], ['thigh_r_71', 'x', -.35], ['calf_l_60', 'x', .2], ['calf_r_69', 'x', -.2], ['spine_01_53', 'z', .14], ['head_50', 'y', .25]],
  mongo: [['cc_armUpper_l_04', 'z', .8], ['cc_armUpper_r_06', 'z', -.8], ['cc_armLower_l_05', 'y', .5], ['cc_armLower_r_07', 'y', -.5], ['cc_spine01_02', 'z', .15], ['cc_head_08', 'y', .3]],
  dragon: [['Left_WingRoot_072', 'z', .25], ['Right_WingRoot_085', 'z', -.25], ['Left_Armpit_038', 'x', .3], ['Right_Armpit_054', 'x', -.3], ['Left_Upperleg_0111', 'x', .25], ['Right_Upperleg_0124', 'x', -.25], ['Neck1_06', 'z', .17], ['Jaw_09', 'x', .12], ['Tail1_0103', 'y', .3]],
};
