interface FindArt {
  outline: string;
  color: string;
  detail: string;
}

const finds: Record<string, FindArt> = {
  elm_acorn: {
    color: '#dc8840',
    outline: 'M21 43Q10 44 15 31Q22 15 45 16L50 5L60 8L56 17Q84 20 86 40L80 46Q82 76 51 91Q16 74 21 43Z',
    detail: '<path d="M21 42Q8 40 18 27Q43 4 75 24Q92 42 79 46Z" fill="#9d5635"/><path d="M32 53Q31 63 42 70M32 30L39 35M48 26L54 31M63 31L69 36" stroke="#ffd787"/>',
  },
  garibaldi_button: {
    color: '#bc7942',
    outline: 'M50 13A37 37 0 1 1 49.9 13Z',
    detail: '<circle cx="49" cy="46" r="34" fill="#ffd681"/><circle cx="49" cy="46" r="24" fill="#df9c50"/><path d="M49 27L54 40L68 40L57 49L61 63L49 55L37 63L41 49L30 40L44 40Z" fill="#fff0ae" stroke-width="3"/>',
  },
  metrocard: {
    color: '#ffca40',
    outline: 'M6 21H94V79H14L6 71Z',
    detail: '<path d="M8 30H92V40H8Z" fill="#2e2a3a" stroke="none"/><path d="M11 46H89V69H11Z" stroke="none" fill="#2169ab"/><text x="50" y="65" text-anchor="middle" fill="#fff6ce" stroke="none" font-family="sans-serif" font-weight="900" font-style="italic" font-size="21">Metro</text>',
  },
  arch_key: {
    color: '#ffc766',
    outline: 'M51 39A22 22 0 1 1 62 50L47 65L57 75L49 83L40 74L34 80L40 86L32 94L15 78ZM65 27A8 8 0 1 0 81 27A8 8 0 1 0 65 27Z',
    detail: '<path d="M25 74L54 45M57 29Q58 16 71 12" stroke="#fff4b4" stroke-width="4"/>',
  },
  chess_pawn: {
    color: '#514a69',
    outline: 'M40 41A19 19 0 1 1 60 41L69 45V53L61 55Q62 68 78 75L82 87H18L22 75Q38 68 39 55L31 53V45Z',
    detail: '<path d="M40 55H60M25 75H75" stroke="#262031"/><path d="M39 27Q40 19 47 18M42 66L46 59M31 81H52" stroke="#cbbce1"/>',
  },
  bobst_bookmark: {
    color: '#ed6259',
    outline: 'M31 7H69V93L50 77L31 93Z',
    detail: '<path d="M38 14H62V68L50 60L38 68Z" fill="#943c65" stroke="none"/><path d="M42 33L50 23L58 33M43 39V49M51 39V49M59 39V49M41 54H60" stroke="#ffdb95" stroke-width="4"/>',
  },
  judson_rope: {
    color: '#efba78',
    outline: 'M37 12Q57 3 69 24Q99 28 82 60L94 78L81 86L66 71Q39 100 17 75Q0 52 21 36Q17 19 37 12Z',
    detail: '<path d="M22 60C26 29 68 25 69 48S36 86 35 58S67 12 75 43L64 62L48 37L24 24" fill="none" stroke-width="14"/><path d="M22 60C26 29 68 25 69 48S36 86 35 58S67 12 75 43L64 62L48 37L24 24" fill="none" stroke="#ffe29e" stroke-width="7" stroke-dasharray="5 4"/>',
  },
  potters_bone: {
    color: '#fff1ce',
    outline: 'M27 38H73C79 13 104 31 89 50C104 69 79 87 73 62H27C21 87 -4 69 11 50C-4 31 21 13 27 38Z',
    detail: '<path d="M16 62L23 55H78L84 62" stroke="#d9b894" stroke-width="6" fill="none"/>',
  },
};

export function packArt(id: string) {
  if (!finds[id]) return;
  const { outline, color, detail } = finds[id];
  return `<svg aria-hidden="true" viewBox="0 0 100 100" stroke="#2e2a3a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
    <path d="${outline}" fill="${color}" fill-rule="evenodd"/>${detail}</svg>`;
}
