/* Clue & rule templates, distilled from the published Murdoku cases.
 * Each template produces a human sentence AND the formal (math) version.
 * Param types: room, room2, type, person, num, dir, dir8, gender, rowcol, parity, cmp, extreme, roomset, pset
 */
window.MurdokuTemplates = (function () {
  const ord = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const word = n => WORDS[n] || String(n);
  const DIR = {
    N: { w: 'north', row: '<', axis: 'row', sign: '−', near: 'below' },
    S: { w: 'south', row: '>', axis: 'row', sign: '+', near: 'above' },
    W: { w: 'west', axis: 'col', sign: '−', near: 'right' },
    E: { w: 'east', axis: 'col', sign: '+', near: 'left' }
  };
  const cmpOf = d => (d === 'N' || d === 'W') ? '<' : '>';
  const axisOf = d => DIR[d].axis;
  const art = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
  const G = { m: { set: 'M', noun: 'man', nouns: 'men' }, f: { set: 'W', noun: 'woman', nouns: 'women' }, p: { set: 'P', noun: 'person', nouns: 'people' } };

  // c = context for the person the clue belongs to: {X, name, He, he, His, his, him, was}
  const person = [
    // ---------------- Location
    { id: 'in-room', group: 'Location', label: 'was in area …', params: ['room'],
      text: (c, v) => `${c.He} ${c.was} in the ${v.room.name}.`, math: (c, v) => `${c.X} ∈ ${v.room.id}` },
    { id: 'in-room2', group: 'Location', label: 'was in area … or area …', params: ['room', 'room2'],
      text: (c, v) => `${c.He} ${c.was} in the ${v.room.name} or in the ${v.room2.name}.`, math: (c, v) => `${c.X} ∈ ${v.room.id} ∪ ${v.room2.id}` },
    { id: 'not-room', group: 'Location', label: 'was not in area …', params: ['room'],
      text: (c, v) => `${c.He} ${c.was} not in the ${v.room.name}.`, math: (c, v) => `${c.X} ∉ ${v.room.id}` },
    { id: 'in-line', group: 'Location', label: 'was in row/column k', params: ['rowcol', 'num'],
      text: (c, v, W) => {
        if (v.rowcol === 'row' && v.num === 1) return `${c.He} ${c.was} in the top row.`;
        if (v.rowcol === 'row' && v.num === W.rows) return `${c.He} ${c.was} in the bottom row.`;
        return `${c.He} ${c.was} in the ${ord(v.num)} ${v.rowcol}.`;
      },
      math: (c, v) => `${c.X} ∈ ${v.rowcol === 'row' ? 'R' : 'C'}_${v.num}` },
    { id: 'not-line', group: 'Location', label: 'was not in row/column k', params: ['rowcol', 'num'],
      text: (c, v) => `${c.He} ${c.was} not in the ${ord(v.num)} ${v.rowcol}.`,
      math: (c, v) => `${c.X} ∉ ${v.rowcol === 'row' ? 'R' : 'C'}_${v.num}` },
    { id: 'not-edge-cols', group: 'Location', label: 'was not in the first or last column', params: [],
      text: c => `${c.He} ${c.was} not in the first or the last column.`, math: (c, v, W) => `${c.X} ∉ C_1 ∪ C_${W.cols}` },
    { id: 'on-edge', group: 'Location', label: 'was on the edge of the grid', params: [],
      text: c => `${c.He} ${c.was} on the edge of the crime scene.`,
      math: c => `row(${c.X}) = 1 ∨ row(${c.X}) = nrows ∨ col(${c.X}) = 1 ∨ col(${c.X}) = ncols` },
    { id: 'room-parity', group: 'Location', label: 'was in an odd/even-numbered area', params: ['parity'],
      text: (c, v) => `${c.He} ${c.was} in an ${v.parity}-numbered area.`,
      math: (c, v) => `num(room(${c.X})) mod 2 = ${v.parity === 'odd' ? 1 : 0}` },
    { id: 'room-num-cmp', group: 'Location', label: 'area number higher/lower than …', params: ['cmp', 'person'],
      text: (c, v) => `${c.His} area number was ${v.cmp} than ${v.person.name}’s.`,
      math: (c, v) => `num(room(${c.X})) ${v.cmp === 'higher' ? '>' : '<'} num(room(${v.person.id}))` },

    // ---------------- Objects
    { id: 'on', group: 'Objects', label: 'was on/in an object (e.g. sitting in a chair)', params: ['type'],
      text: (c, v) => `${c.He} ${c.was} ${v.type.phrase}.`, math: (c, v) => `${c.X} ∈ ${v.type.id}` },
    { id: 'not-on', group: 'Objects', label: 'was not on an object', params: ['type'],
      text: (c, v) => `${c.He} ${c.was} not ${v.type.phrase}.`, math: (c, v) => `${c.X} ∉ ${v.type.id}` },
    { id: 'on-in', group: 'Objects', label: 'was on an object in area …', params: ['type', 'room'],
      text: (c, v) => `${c.He} ${c.was} ${v.type.phrase} in the ${v.room.name}.`, math: (c, v) => `${c.X} ∈ ${v.type.id} ∩ ${v.room.id}` },
    { id: 'only-on', group: 'Objects', label: 'was the only person on an object type', params: ['type'],
      text: (c, v) => `${c.He} ${c.was} the only person ${v.type.phrase}.`,
      math: (c, v) => `${c.X} ∈ ${v.type.id} ∧ |{p ∈ P : p ∈ ${v.type.id}}| = 1` },
    { id: 'only-g-on', group: 'Objects', label: 'was the only man/woman on an object type', params: ['gender', 'type'],
      text: (c, v) => `${c.He} ${c.was} the only ${G[v.gender].noun} ${v.type.phrase}.`,
      math: (c, v) => `${c.X} ∈ ${v.type.id} ∧ ∀ p ∈ ${G[v.gender].set}: p ∈ ${v.type.id} ⇒ p = ${c.X}` },
    { id: 'beside', group: 'Objects', label: 'was beside an object', params: ['type'],
      text: (c, v) => `${c.He} ${c.was} beside ${art(v.type.lname)}.`, math: (c, v) => `beside(${c.X}, ${v.type.id})` },
    { id: 'not-beside', group: 'Objects', label: 'was not beside any …', params: ['type'],
      text: (c, v) => `${c.He} ${c.was} not beside any ${v.type.lname}.`, math: (c, v) => `¬beside(${c.X}, ${v.type.id})` },
    { id: 'beside-k', group: 'Objects', label: 'was beside exactly k squares of an object', params: ['type', 'num'],
      text: (c, v) => `${c.He} ${c.was} beside exactly ${word(v.num)} ${v.num === 1 ? v.type.lname : v.type.plural}.`,
      math: (c, v) => `nbeside(${c.X}, ${v.type.id}) = ${v.num}` },
    { id: 'beside-dir', group: 'Objects', label: 'was beside an object, directly N/S/E/W of it', params: ['type', 'dir'],
      text: (c, v) => `${c.He} ${c.was} beside ${art(v.type.lname)}, directly ${DIR[v.dir].w} of it.`,
      math: (c, v) => `${DIR[v.dir].near}(${c.X}) ∈ ${v.type.id} ∧ beside(${c.X}, ${DIR[v.dir].near}(${c.X}))` },
    { id: 'beside-empty', group: 'Objects', label: 'was beside an empty object (nobody on it)', params: ['type'],
      text: (c, v) => `${c.He} ${c.was} beside an empty ${v.type.lname}.`,
      math: (c, v) => `∃ b ∈ inst(${v.type.id}): beside(${c.X}, b) ∧ |{p ∈ P : p ∈ b}| = 0` },
    { id: 'type-in-area', group: 'Objects', label: 'there was an object in their area', params: ['type'],
      text: (c, v) => `There was ${art(v.type.lname)} in ${c.his} area.`, math: (c, v) => `room(${c.X}) ∩ ${v.type.id} ≠ ∅` },
    { id: 'no-type-in-area', group: 'Objects', label: 'there was no object … in their area', params: ['type'],
      text: (c, v) => `There was no ${v.type.lname} in ${c.his} area.`, math: (c, v) => `room(${c.X}) ∩ ${v.type.id} = ∅` },
    { id: 'type-in-line', group: 'Objects', label: 'there was an object in their row/column', params: ['type', 'rowcol'],
      text: (c, v) => `There was ${art(v.type.lname)} in ${c.his} ${v.rowcol}.`,
      math: (c, v) => v.rowcol === 'row' ? `row_cells(row(${c.X})) ∩ ${v.type.id} ≠ ∅` : `col_cells(col(${c.X})) ∩ ${v.type.id} ≠ ∅` },
    { id: 'someone-on-in-area', group: 'Objects', label: 'there was a man/woman on an object in their area', params: ['gender', 'type'],
      text: (c, v) => `There was ${art(G[v.gender].noun)} ${v.type.phrase} in ${c.his} area.`,
      math: (c, v) => `∃ p ∈ ${G[v.gender].set}: p ≠ ${c.X} ∧ p ∈ ${v.type.id} ∩ room(${c.X})` },
    { id: 'someone-beside-in-area', group: 'Objects', label: 'someone else was beside an object in their area', params: ['type'],
      text: (c, v) => `Someone else was beside ${art(v.type.lname)} in ${c.his} area.`,
      math: (c, v) => `∃ p ∈ P: p ≠ ${c.X} ∧ p ∈ room(${c.X}) ∧ beside(p, ${v.type.id})` },

    // ---------------- Company
    { id: 'alone', group: 'Company', label: 'was alone (only person in the area)', params: [],
      text: c => `${c.He} ${c.was} alone.`, math: c => `|{p ∈ P : p ∈ room(${c.X})}| = 1` },
    { id: 'alone-in', group: 'Company', label: 'was alone in area …', params: ['room'],
      text: (c, v) => `${c.He} ${c.was} alone in the ${v.room.name}.`,
      math: (c, v) => `${c.X} ∈ ${v.room.id} ∧ |{p ∈ P : p ∈ ${v.room.id}}| = 1` },
    { id: 'alone-with', group: 'Company', label: 'was alone with person …', params: ['person'],
      text: (c, v) => `${c.He} ${c.was} alone with ${v.person.name}.`,
      math: (c, v) => `${v.person.id} ∈ room(${c.X}) ∧ |{p ∈ P : p ∈ room(${c.X})}| = 2` },
    { id: 'alone-with-g', group: 'Company', label: 'was alone with a man/woman', params: ['gender'],
      text: (c, v) => `${c.He} ${c.was} alone with ${art(G[v.gender].noun)}.`,
      math: (c, v) => `|{p ∈ P : p ∈ room(${c.X})}| = 2 ∧ ∃ p ∈ ${G[v.gender].set}: p ≠ ${c.X} ∧ p ∈ room(${c.X})` },
    { id: 'with', group: 'Company', label: 'was with person … (same area)', params: ['person'],
      text: (c, v) => `${c.He} ${c.was} with ${v.person.name}.`, math: (c, v) => `${v.person.id} ∈ room(${c.X})` },
    { id: 'with-in', group: 'Company', label: 'was with person … in area …', params: ['person', 'room'],
      text: (c, v) => `${c.He} ${c.was} with ${v.person.name} in the ${v.room.name}.`,
      math: (c, v) => `${c.X} ∈ ${v.room.id} ∧ ${v.person.id} ∈ ${v.room.id}` },
    { id: 'not-with', group: 'Company', label: 'was not with person …', params: ['person'],
      text: (c, v) => `${c.He} ${c.was} not with ${v.person.name}.`, math: (c, v) => `${v.person.id} ∉ room(${c.X})` },
    { id: 'count-area', group: 'Company', label: 'exactly k people in their area', params: ['num'],
      text: (c, v) => `There were exactly ${word(v.num)} people in ${c.his} area (${c.him}self included).`,
      math: (c, v) => `|{p ∈ P : p ∈ room(${c.X})}| = ${v.num}` },
    { id: 'count-g', group: 'Company', label: 'was with exactly k men/women', params: ['num', 'gender'],
      text: (c, v) => `${c.He} ${c.was} with exactly ${word(v.num)} ${v.num === 1 ? G[v.gender].noun : G[v.gender].nouns}.`,
      math: (c, v) => `|{p ∈ ${G[v.gender].set} : p ≠ ${c.X} ∧ p ∈ room(${c.X})}| = ${v.num}` },
    { id: 'no-g-in-area', group: 'Company', label: 'there was no man/woman in their area', params: ['gender'],
      text: (c, v) => `There was no other ${G[v.gender].noun} in ${c.his} area.`,
      math: (c, v) => `∀ p ∈ ${G[v.gender].set}: p ≠ ${c.X} ⇒ p ∉ room(${c.X})` },
    { id: 'beside-person', group: 'Company', label: 'was beside person …', params: ['person'],
      text: (c, v) => `${c.He} ${c.was} beside ${v.person.name}.`, math: (c, v) => `beside(${c.X}, ${v.person.id})` },

    // ---------------- Relative position
    { id: 'dir', group: 'Position', label: 'was north/south/east/west of …', params: ['dir', 'person'],
      text: (c, v) => `${c.He} ${c.was} ${DIR[v.dir].w} of ${v.person.name}.`,
      math: (c, v) => `${axisOf(v.dir)}(${c.X}) ${cmpOf(v.dir)} ${axisOf(v.dir)}(${v.person.id})` },
    { id: 'dir-k', group: 'Position', label: 'was exactly k rows/columns north/south/… of …', params: ['num', 'dir', 'person'],
      text: (c, v) => `${c.He} ${c.was} exactly ${word(v.num)} ${axisOf(v.dir) === 'row' ? 'row' : 'column'}${v.num === 1 ? '' : 's'} ${DIR[v.dir].w} of ${v.person.name}.`,
      math: (c, v) => `${axisOf(v.dir)}(${c.X}) = ${axisOf(v.dir)}(${v.person.id}) ${DIR[v.dir].sign} ${v.num}` },
    { id: 'directly', group: 'Position', label: 'was directly north/south/… of … (same column/row)', params: ['dir', 'person'],
      text: (c, v) => `${c.He} ${c.was} directly ${DIR[v.dir].w} of ${v.person.name}.`,
      math: (c, v) => {
        const other = axisOf(v.dir) === 'row' ? 'col' : 'row';
        return `${other}(${c.X}) = ${other}(${v.person.id}) ∧ ${axisOf(v.dir)}(${c.X}) ${cmpOf(v.dir)} ${axisOf(v.dir)}(${v.person.id})`;
      } },
    { id: 'diag', group: 'Position', label: 'was northwest/northeast/… of …', params: ['dir8', 'person'],
      text: (c, v) => `${c.He} ${c.was} ${{ NW: 'northwest', NE: 'northeast', SW: 'southwest', SE: 'southeast' }[v.dir8]} of ${v.person.name}.`,
      math: (c, v) => `row(${c.X}) ${v.dir8[0] === 'N' ? '<' : '>'} row(${v.person.id}) ∧ col(${c.X}) ${v.dir8[1] === 'W' ? '<' : '>'} col(${v.person.id})` },
    { id: 'dir-same-area', group: 'Position', label: 'was north/south/… of …, in the same area', params: ['dir', 'person'],
      text: (c, v) => `${c.He} ${c.was} ${DIR[v.dir].w} of ${v.person.name}, in the same area.`,
      math: (c, v) => `${axisOf(v.dir)}(${c.X}) ${cmpOf(v.dir)} ${axisOf(v.dir)}(${v.person.id}) ∧ ${v.person.id} ∈ room(${c.X})` },
    { id: 'count-dir', group: 'Position', label: 'exactly k people were north/south/… of them', params: ['num', 'dir'],
      text: (c, v) => `Exactly ${word(v.num)} ${v.num === 1 ? 'person was' : 'people were'} ${DIR[v.dir].w} of ${c.him}.`,
      math: (c, v) => `|{p ∈ P : ${axisOf(v.dir)}(p) ${cmpOf(v.dir)} ${axisOf(v.dir)}(${c.X})}| = ${v.num}` },
    { id: 'extreme-in', group: 'Position', label: 'was the northmost/southmost/… person in area …', params: ['extreme', 'room'],
      text: (c, v) => `${c.He} ${c.was} the ${v.extreme}most person in the ${v.room.name}.`,
      math: (c, v) => {
        const d = { north: ['row', '>'], south: ['row', '<'], west: ['col', '>'], east: ['col', '<'] }[v.extreme];
        return `${c.X} ∈ ${v.room.id} ∧ ∀ p ∈ P: p ∈ ${v.room.id} ∧ p ≠ ${c.X} ⇒ ${d[0]}(p) ${d[1]} ${d[0]}(${c.X})`;
      } },
    { id: 'dist', group: 'Position', label: 'was exactly k steps away from … (|Δrow|+|Δcol|)', params: ['num', 'person'],
      text: (c, v) => `${c.He} ${c.was} exactly ${word(v.num)} step${v.num === 1 ? '' : 's'} away from ${v.person.name} (walking along rows and columns).`,
      math: (c, v) => `dist(${c.X}, ${v.person.id}) = ${v.num}` },

    { id: 'custom', group: 'Custom', label: 'Blank rule — write your own', params: [],
      text: c => `${c.He} ${c.was} …`, math: c => `${c.X} ∈ ` }
  ];

  const global = [
    { id: 'room-count', group: 'Areas', label: 'exactly k people were in area …', params: ['num', 'room'],
      text: (c, v) => `Exactly ${word(v.num)} ${v.num === 1 ? 'person was' : 'people were'} in the ${v.room.name}.`,
      math: (c, v) => `|{p ∈ P : p ∈ ${v.room.id}}| = ${v.num}` },
    { id: 'room-empty', group: 'Areas', label: 'nobody was in area …', params: ['room'],
      text: (c, v) => `Nobody was in the ${v.room.name}.`, math: (c, v) => `|{p ∈ P : p ∈ ${v.room.id}}| = 0` },
    { id: 'room-atleast', group: 'Areas', label: 'at least k people were in area …', params: ['num', 'room'],
      text: (c, v) => `At least ${word(v.num)} ${v.num === 1 ? 'person was' : 'people were'} in the ${v.room.name}.`,
      math: (c, v) => `|{p ∈ P : p ∈ ${v.room.id}}| ≥ ${v.num}` },
    { id: 'unique-counts', group: 'Areas', label: 'every area had a unique number of people', params: [],
      text: () => `Every area had a unique number of people (0 is possible).`,
      math: () => `∀ r, s ∈ Rooms: r ≠ s ⇒ |{p ∈ P : p ∈ r}| ≠ |{p ∈ P : p ∈ s}|` },
    { id: 'parity', group: 'Areas', label: 'odd-numbered areas: odd occupants, even: even', params: [],
      text: () => `Odd-numbered areas had an odd number of occupants; even-numbered areas had an even number (zero included).`,
      math: () => `∀ r ∈ Rooms: |{p ∈ P : p ∈ r}| mod 2 = num(r) mod 2` },
    { id: 'all-occupied', group: 'Areas', label: 'every area had at least one person', params: [],
      text: () => `Every area had at least one person in it.`, math: () => `∀ r ∈ Rooms: ∃ p ∈ P: p ∈ r` },
    { id: 'group-each', group: 'Groups', label: 'every area of a set had at least one person from a group', params: ['pset', 'roomset'],
      text: (c, v) => `Every one of ${v.roomset.name} had at least one of ${v.pset.name} in it.`,
      math: (c, v) => `∀ r ∈ ${v.roomset.id}: ∃ p ∈ ${v.pset.id}: p ∈ r` },
    { id: 'group-only', group: 'Groups', label: 'only people from a group could be in a set of areas', params: ['pset', 'roomset'],
      text: (c, v) => `Only ${v.pset.name} could be in ${v.roomset.name}.`,
      math: (c, v) => `∀ p ∈ P ∖ ${v.pset.id}: ∀ r ∈ ${v.roomset.id}: p ∉ r` },
    { id: 'group-apart', group: 'Groups', label: 'no two people of a group were in the same area', params: ['pset'],
      text: (c, v) => `No two of ${v.pset.name} were in the same area.`,
      math: (c, v) => `∀ p, q ∈ ${v.pset.id}: p ≠ q ⇒ q ∉ room(p)` },
    { id: 'nobody-on', group: 'Objects', label: 'nobody was on an object type', params: ['type'],
      text: (c, v) => `Nobody was ${v.type.phrase}.`, math: (c, v) => `|{p ∈ P : p ∈ ${v.type.id}}| = 0` },
    { id: 'count-on', group: 'Objects', label: 'exactly k people were on an object type', params: ['num', 'type'],
      text: (c, v) => `Exactly ${word(v.num)} ${v.num === 1 ? 'person was' : 'people were'} ${v.type.phrase}.`,
      math: (c, v) => `|{p ∈ P : p ∈ ${v.type.id}}| = ${v.num}` },
    { id: 'count-g-on', group: 'Objects', label: 'exactly k men/women were on an object type', params: ['num', 'gender', 'type'],
      text: (c, v) => `Exactly ${word(v.num)} ${v.num === 1 ? G[v.gender].noun + ' was' : G[v.gender].nouns + ' were'} ${v.type.phrase}.`,
      math: (c, v) => `|{p ∈ ${G[v.gender].set} : p ∈ ${v.type.id}}| = ${v.num}` },
    { id: 'custom', group: 'Custom', label: 'Blank rule — write your own', params: [],
      text: () => `…`, math: () => `∀ p ∈ P: ` }
  ];

  return { person, global, ord, word, DIR, G, art };
})();
