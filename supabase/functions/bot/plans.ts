// Чертежи: какие клетки поля 8×8×6 надо заполнить. Материал любой.
// Клетка = y * 64 + z * 8 + x, y — этаж снизу вверх.

export interface Plan {
  key: string;
  level: number; // с какого уровня доступен
  cells: number[];
}

type Test = (x: number, y: number, z: number) => boolean;

const cells = (test: Test) => {
  const out: number[] = [];
  for (let y = 0; y < 6; y++) for (let z = 0; z < 8; z++) for (let x = 0; x < 8; x++) if (test(x, y, z)) out.push(y * 64 + z * 8 + x);
  return out;
};
const within = (v: number, a: number, b: number) => v >= a && v <= b;
const square = (x: number, z: number, a: number, b: number) => within(x, a, b) && within(z, a, b);
// Контур квадрата от a до b.
const ring = (x: number, z: number, a: number, b: number) => square(x, z, a, b) && (x === a || x === b || z === a || z === b);
const corner = (x: number, z: number, a: number, b: number) => (x === a || x === b) && (z === a || z === b);

export const PLANS: Plan[] = [
  // Колодец: кольцо, два столба и перекладина.
  { key: "well", level: 1, cells: cells((x, y, z) => (y === 0 && ring(x, z, 2, 4)) || (z === 3 && ((within(y, 1, 2) && (x === 2 || x === 4)) || (y === 3 && within(x, 2, 4))))) },
  // Ворота: две опоры и балка.
  { key: "gate", level: 4, cells: cells((x, y, z) => within(z, 3, 4) && ((y < 3 && (within(x, 1, 2) || within(x, 5, 6))) || (y === 3 && within(x, 1, 6)))) },
  // Домик: стены с дверью и крыша.
  { key: "house", level: 6, cells: cells((x, y, z) => (y < 2 && ring(x, z, 2, 5) && !(x === 3 && z === 5)) || (y === 2 && square(x, z, 2, 5))) },
  // Мост: опоры, настил и перила.
  { key: "bridge", level: 8, cells: cells((x, y, z) => within(z, 2, 4) && ((y < 2 && (x < 1 || x > 6)) || (y === 2) || (y === 3 && z !== 3 && x % 2 === 0))) },
  // Башня: четыре этажа стен и зубцы.
  { key: "tower", level: 10, cells: cells((x, y, z) => (y < 4 && ring(x, z, 2, 5) && !(y === 0 && x === 3 && z === 5)) || (y === 4 && corner(x, z, 2, 5))) },
  // Пирамида: три ступени.
  { key: "pyramid", level: 12, cells: cells((x, y, z) => (y === 0 && square(x, z, 1, 6) && !square(x, z, 3, 4)) || (y === 1 && square(x, z, 2, 5)) || (y === 2 && square(x, z, 3, 4))) },
  // Корабль: корпус, мачта и парус.
  { key: "ship", level: 13, cells: cells((x, y, z) => (y === 0 && within(x, 1, 6) && within(z, 3, 4)) || (y === 1 && within(x, 0, 7) && within(z, 2, 5) && (z === 2 || z === 5 || x === 0 || x === 7 || (x === 3 && z === 3))) || (within(y, 2, 5) && x === 3 && z === 3) || (within(y, 3, 5) && z === 3 && within(x, 4, 5))) },
  // Замок: стены, угловые башни и зубцы.
  { key: "castle", level: 14, cells: cells((x, y, z) => (y === 0 && ring(x, z, 0, 7) && !(z === 7 && within(x, 3, 4))) || (y === 1 && ring(x, z, 0, 7) && (x + z) % 2 === 0 && !(z === 7 && x === 3)) || (within(y, 1, 3) && corner(x, z, 0, 7))) },
];
