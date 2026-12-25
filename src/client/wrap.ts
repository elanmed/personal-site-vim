import { assertAtBuildtime } from "#src/shared/asserts.ts";
import type { Char, Line } from "#src/shared/types.ts";

export interface WrappedRow {
  startCol: number;
  cells: Char[];
  length: number;
}

const dummyCell: Char = {
  ch: " ",
  group: "text",
};

function buildDummyCells(length: number) {
  return Array.from({ length }, () => dummyCell);
}

export function wrap(line: Line, cols: number): WrappedRow[] {
  const wrappedRows: WrappedRow[] = [];

  let lastSpaceIdx = -1;
  let currRowCells: Char[] = [];

  for (let charIdx = 0; charIdx < line.length; charIdx++) {
    if (currRowCells.length === cols) {
      const nextChar = line.at(charIdx + 1);
      let wrappedRow: WrappedRow | undefined;

      if (
        nextChar === undefined ||
        nextChar.ch === " " ||
        lastSpaceIdx === -1
      ) {
        wrappedRow = {
          startCol: charIdx - currRowCells.length,
          cells: [
            ...currRowCells,
            ...buildDummyCells(cols - currRowCells.length),
          ],
          length: currRowCells.length,
        };
        currRowCells = [];
        lastSpaceIdx = -1;
      } else {
        const charsIncludingSpace = currRowCells.slice(0, lastSpaceIdx + 1);
        const charsAfterSpace = currRowCells.slice(lastSpaceIdx + 1);
        lastSpaceIdx = -1;

        wrappedRow = {
          startCol: charIdx - currRowCells.length,
          cells: [
            ...charsIncludingSpace,
            ...buildDummyCells(cols - charsIncludingSpace.length),
          ],
          length: charsIncludingSpace.length,
        };
        currRowCells = [...charsAfterSpace];
      }

      wrappedRows.push(wrappedRow);
    }

    const char = line.at(charIdx);
    assertAtBuildtime(char !== undefined);
    currRowCells.push(char);
    if (char.ch === " ") {
      lastSpaceIdx = currRowCells.length - 1;
    }
  }

  if (currRowCells.length > 0) {
    const wrappedRow: WrappedRow = {
      startCol: line.length - currRowCells.length,
      cells: [...currRowCells, ...buildDummyCells(cols - currRowCells.length)],
      length: currRowCells.length,
    };
    wrappedRows.push(wrappedRow);
  }

  if (wrappedRows.length === 0) {
    const wrappedRow: WrappedRow = {
      startCol: 0,
      cells: [...buildDummyCells(cols)],
      length: 0,
    };
    wrappedRows.push(wrappedRow);
  }

  return wrappedRows;
}
