/* Example puzzle shown on first start (and via the "Example" button). */
window.MurdokuExample = (function () {
  const map = [
    'KKKMMM',
    'KKKMMM',
    'OOOMMM',
    'OOOLLL',
    'OOOLLL',
    'OOOCCL'
  ];
  const R = map.length, C = map[0].length, walls = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (r > 0 && map[r][c] !== map[r - 1][c]) walls.push('h,' + r + ',' + c);
    if (c > 0 && map[r][c] !== map[r][c - 1]) walls.push('v,' + r + ',' + c);
  }
  const k = (r, c) => r * C + c;
  let n = 0;
  const ob = (type, ...cells) => ({ id: 'ex' + (n++), type, cells: cells.map(([r, c]) => k(r, c)) });
  return {
    version: 1, title: 'Death at the Christmas Party', author: '', difficulty: 'easy', intro: '',
    rows: R, cols: C, walls,
    roomLabels: [
      { id: 'L1', name: 'Kitchen', num: '', color: '#f6d9ae', r: 0, c: 0 },
      { id: 'L2', name: 'Meeting Room', num: '', color: '#c9dcf0', r: 0, c: 3 },
      { id: 'L3', name: 'Open Office', num: '', color: '#cfe6c8', r: 2, c: 0 },
      { id: 'L4', name: 'Lounge', num: '', color: '#f4cbd3', r: 3, c: 3 },
      { id: 'L5', name: 'Copy Room', num: '', color: '#e2d6f1', r: 5, c: 3 }
    ],
    objects: [
      ob('coffee', [0, 0]), ob('table', [1, 1], [1, 2]), ob('chair', [0, 2]),
      ob('tv', [0, 5]), ob('table', [1, 4], [2, 4]), ob('chair', [1, 3]), ob('chair', [1, 5]),
      ob('plant', [2, 2]), ob('desk', [3, 0], [3, 1]), ob('desk', [5, 1], [5, 2]), ob('chair', [4, 1]),
      ob('xmastree', [3, 5]), ob('carpet', [3, 3], [3, 4], [4, 3]), ob('sofa', [4, 4], [4, 5]), ob('present', [5, 5]),
      ob('printer', [5, 4])
    ],
    people: [
      { id: 'pV', name: 'Victor', gender: 'm', role: 'victim', emoji: '', color: '#455a64', groups: [], clues: [
        { id: 'c0', text: 'He was sitting on a sofa.', math: 'Victor ∈ Sofa', enabled: true } ] },
      { id: 'pA', name: 'Alice', gender: 'f', role: 'suspect', emoji: '', color: '#d7263d', groups: [], clues: [
        { id: 'c1', text: 'She was sitting in a chair.', math: 'Alice ∈ Chair', enabled: true } ] },
      { id: 'pB', name: 'Bruno', gender: 'm', role: 'suspect', emoji: '', color: '#2e5eaa', groups: [], clues: [
        { id: 'c2', text: 'He was beside a TV.', math: 'beside(Bruno, TV)', enabled: true } ] },
      { id: 'pC', name: 'Clara', gender: 'f', role: 'suspect', emoji: '', color: '#7b2cbf', groups: [], clues: [
        { id: 'c3', text: 'She was on a carpet.', math: 'Clara ∈ Carpet', enabled: true } ] },
      { id: 'pD', name: 'Dmitri', gender: 'm', role: 'suspect', emoji: '', color: '#1b998b', groups: [], clues: [
        { id: 'c4', text: 'He was beside a plant.', math: 'beside(Dmitri, Plant)', enabled: true } ] },
      { id: 'pE', name: 'Elena', gender: 'f', role: 'suspect', emoji: '', color: '#f46036', groups: [], clues: [
        { id: 'c5', text: 'She was in the bottom row.', math: 'Elena ∈ R_6', enabled: true } ] }
    ],
    sets: [],
    rules: [],
    settings: { murderRule: true },
    solution: { pA: k(0, 2), pB: k(1, 5), pD: k(2, 1), pC: k(3, 3), pV: k(4, 4), pE: k(5, 0) }
  };
})();
