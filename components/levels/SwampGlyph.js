const paths = {
  hoja: "M12 36 Q5 13 36 6 Q42 32 12 36 M10 39 L32 13 M18 29 L15 20 M23 24 L32 24",
  luna: "M32 5 A18 18 0 1 0 34 39 A20 20 0 0 1 32 5Z",
  raiz: "M23 5 L23 22 M23 20 L12 28 L7 39 M23 22 L33 28 L39 37 M23 22 L23 40 M12 28 L5 28 M33 28 L39 23",
  gota: "M23 5 Q17 17 10 25 A15 15 0 1 0 36 25 Q28 15 23 5Z M16 29 Q13 35 21 37",
  sol: "M32 23 A9 9 0 1 0 14 23 A9 9 0 1 0 32 23 M23 3 L23 9 M23 37 L23 43 M3 23 L9 23 M37 23 L43 23 M8 8 L12 12 M34 34 L39 39 M8 39 L12 34 M34 12 L39 8",
  espina: "M26 4 L12 24 L24 22 L18 42 L36 17 L24 20Z",
  corona: "M8 34 L4 13 L15 23 L23 7 L31 23 L42 13 L38 34Z M9 40 L37 40",
  llama: "M24 4 Q36 19 31 26 L37 22 Q44 42 23 42 Q4 41 10 24 L16 31 Q10 17 24 4Z",
  ojo: "M3 23 Q23 1 43 23 Q23 45 3 23Z M29 23 A6 6 0 1 0 17 23 A6 6 0 1 0 29 23",
  "hoja-eco": "M12 36 Q5 13 36 6 Q42 32 12 36 M10 39 L32 13 M18 29 L15 20 M23 24 L32 24 M27 9 L35 17",
  "luna-eco": "M32 5 A18 18 0 1 0 34 39 A20 20 0 0 1 32 5Z M19 10 L25 15",
  "gota-eco": "M23 40 Q17 28 10 20 A15 15 0 1 1 36 20 Q28 30 23 40Z M16 18 Q13 12 21 10",
  "sol-eco": "M32 23 A9 9 0 1 0 14 23 A9 9 0 1 0 32 23 M23 3 L23 9 M23 37 L23 43 M3 23 L9 23 M37 23 L43 23 M8 8 L12 12 M34 34 L39 39 M8 39 L12 34 M34 12 L39 8 M18 23 L28 23",
};
export default function SwampGlyph({ id }) {
  return <svg viewBox="0 0 46 46" aria-hidden="true"><path d={paths[id]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
