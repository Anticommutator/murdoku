# Murdoku Builder

A puzzle editor for designing your own Murdoku cases. It runs entirely in the browser: open `index.html`. No install or internet connection is needed.

## Workflow

1. **Grid**: set rows × columns in the top bar and press *Resize*. Rectangular grids work.
2. **Walls** (W): click near a grid line to toggle one wall segment, or drag from corner to corner to draw or erase a straight wall. Areas are recognised automatically. Name them in the *Areas* tab, or double-click a square. Drag a label to move it.
3. **Objects** (O): pick an object in the palette, then drag a rectangle on the grid. Shift-drag adds squares to the selected object, for L-shaped carpets or tables. You can also drag a chip onto a square. Blocking objects (“cannot be occupied”) get a hatch pattern. Manage object types in the *Objects* tab: emoji, colour, whether they block a square, and the phrase used in clue text (“sitting in a chair”).
4. **People**: add people in the *People & clues* tab. Mark one as the victim. Gender sets the pronoun and the sets M and W. Groups (e.g. `Elf`) become sets too.
5. **Clues**: use *＋ Clue from template* for the clue types found in the published Murdoku cases, or write your own. Every clue has a **human text** (printed on the puzzle) and a **math version** (used by the solver).
6. **Intended solution** (P): place everyone where you want them to be. Each clue then shows ✓ or ✗ against your solution.
7. **Solver tab**:
   - *Check existence & uniqueness* searches for solutions and reports 0, 1 or ≥2. If there are several, you can step through them on the grid.
   - *Which clues are needed?* removes clues one at a time and reports which ones the puzzle can do without.
8. **Export PDF**: opens the print dialog; choose “Save as PDF”. You can add a solution page and an appendix with every clue in math notation.

Your work autosaves in the browser. Use *Save* / *Open…* for `.murdoku.json` files.

## Solving and sharing online

- **▶ Solve mode** lets you fill in the board yourself, as a player would: click a square for a pencil mark, press and hold (or Shift-click) to place a person.
- **🔗 Share online** makes a link that opens the puzzle in a player-only view, with the board, rules, clues and an optional “Who is who” block. The whole puzzle is packed into the link after `#`, so no server or database is needed and nothing is uploaded. The link does not contain your intended solution. Players' progress is saved in their own browser, and the page tells them when everything is placed correctly.
- The links point at the online copy of this folder (GitHub Pages). You can change that address in the Share dialog.

## Rule language

| Write | or ASCII | Meaning |
|---|---|---|
| `∀ x ∈ A: …`, `∃ x ∈ A: …`, `∃! x ∈ A: …` | `forall`, `exists`, `exists!`, `in` | quantifiers |
| `∧ ∨ ¬ ⇒ ⇔` | `and or not => <=>` | logic |
| `= ≠ < ≤ > ≥`, `∈ ∉ ⊆` | `!= <= >=`, `in notin subset` | comparisons / membership |
| `∪ ∩ ∖ ∅`, `|A|`, `{p ∈ P : …}`, `{a, b}`, `(r, c)` | `union inter \ empty` | sets |
| `row(X)`, `col(X)` | | row 1 = north, column 1 = west |
| `room(X)` | `area(X)` | the area (set of squares) X is in |
| `beside(X, A)`, `nbeside(X, A)` | | orthogonally next to A, in the same area |
| `above/below/left/right(X)`, `shift(X, dr, dc)` | | neighbouring square |
| `row_cells(i)`, `col_cells(j)`, `num(area)`, `inst(Type)`, `people(A)`, `dist(X, Y)` | | helpers |

**Standard names**

- `P`: all people. `S`: suspects. `M` / `W`: men / women. `Victim`: the victim.
- `R_i` / `C_j`: the squares of row i / column j.
- `Rooms`: all areas. `Cells`, `Free`, `Blocked`: all squares, squares that can be occupied, squares that cannot.
- `nrows`, `ncols`: the grid size.
- Every area, object type, person, group and user-defined set can be used by name. Spaces become `_`, or put the name in quotes: `"Waiting Area"`.

Example: “There is a person exactly one row north of Susanne” becomes `∃ p ∈ P: row(p) = row(Susanne) − 1`.

Built-in rules: at most one person per row and per column, nobody stands on a blocked square, and (switchable) *the killer was alone with the victim, in the same area*: `|{p ∈ P : p ∈ room(Victim)}| = 2`.
