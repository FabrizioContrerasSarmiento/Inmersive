const make = (number, character, file, rig, top, height, yaw = 0) => ({ number, image: `/levels/${number}.png`, width: number === 3 ? 1673 : 1672, height: [2, 3].includes(number) ? 940 : 941, character, model: `/3d/${file}.glb`, rig, placement: { left: 66, top, width: 30, height }, yaw });
const donkey = (number, top, height) => make(number, 'Burro', 'donkey_pocket_shrek_and_animations', 'donkey', top, height, 2.4);

export const narrativePages = {
  luciernagas: donkey(1, 60, 35),
  pantano: donkey(2, 40, 54),
  bosque: donkey(3, 52, 43),
  guardias: donkey(4, 53, 42),
  duloc: donkey(5, 49, 46),
  torre: donkey(6, 50, 45),
  castillo: donkey(7, 53, 42),
};
