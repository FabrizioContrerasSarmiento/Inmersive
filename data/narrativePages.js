const make = (number, character, file, rig, top, height, yaw = 0) => ({ number, image: `/levels/${number}.png`, width: number === 3 ? 1673 : 1672, height: [2, 3].includes(number) ? 940 : 941, character, model: `/3d/${file}.glb`, rig, placement: { left: 66, top, width: 30, height }, yaw });
export const narrativePages = {
  luciernagas: make(1, 'Shrek', 'shrek', 'static', 60, 35),
  pantano: make(2, 'Burro', 'donkey_pocket_shrek_and_animations', 'donkey', 40, 54, 2.4),
  bosque: make(3, 'Gato con Botas', 'puss_in_boots_no_rig_pocket_shrek', 'static', 52, 43),
  guardias: make(4, 'Mongo', 'mongo_shrek', 'mongo', 53, 42),
  duloc: make(5, 'Pinocho', 'shrek_super_slam_pinocchio', 'static', 49, 46),
  torre: make(6, 'Dragona', 'henrys_shrek_dragon_free_download', 'dragon', 50, 45, 1.2),
  castillo: make(7, 'Fiona', 'fiona_shrek_without_the_car_thing', 'fiona', 53, 42),
};
