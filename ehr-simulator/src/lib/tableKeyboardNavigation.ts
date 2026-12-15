export type TableNavigationDirection =
  | "next"
  | "previous"
  | "up"
  | "down"
  | "left"
  | "right";

export type TableCellNavigator = (
  current: HTMLElement,
  direction: TableNavigationDirection,
) => boolean;

function getTableCell(editor: HTMLElement) {
  const cell = editor.closest("td");
  const row = cell?.parentElement;
  const body = row?.parentElement;

  if (
    !(cell instanceof HTMLTableCellElement) ||
    !(row instanceof HTMLTableRowElement) ||
    !(body instanceof HTMLTableSectionElement)
  ) {
    return null;
  }

  return { cell, row, body };
}

export function findTableNavigationTarget(
  root: HTMLElement,
  current: HTMLElement,
  direction: TableNavigationDirection,
): HTMLElement | null {
  const position = getTableCell(current);
  if (!position || !root.contains(current)) return null;
  const { cell, row, body } = position;
  const rows = Array.from(body.rows);
  const rowIndex = rows.indexOf(row);
  if (rowIndex === -1) return null;
  const editorAt = (targetRow: number, targetColumn: number) =>
    rows[targetRow]?.cells[targetColumn]
      ?.querySelector<HTMLElement>("[data-keyboard-navigable-cell]:not(:disabled)") ?? null;

  const findInRows = (step: number, wrap: boolean, includeCurrent = false) => {
    const maxDistance = includeCurrent ? rows.length : rows.length - 1;
    for (let distance = 1; distance <= maxDistance; distance++) {
      let targetRow = rowIndex + step * distance;
      if (wrap) {
        targetRow = (targetRow + rows.length) % rows.length;
      } else if (targetRow < 0 || targetRow >= rows.length) {
        break;
      }

      const target = editorAt(targetRow, cell.cellIndex);
      if (target) return target;
    }
    return null;
  };

  if (direction === "next" || direction === "previous") {
    return findInRows(direction === "next" ? 1 : -1, true, true);
  }

  if (direction === "up") return findInRows(-1, true);
  if (direction === "down") return findInRows(1, false);

  const step = direction === "left" ? -1 : 1;
  for (let targetColumn = cell.cellIndex + step;
    targetColumn >= 0 && targetColumn < row.cells.length;
    targetColumn += step) {
    const target = editorAt(rowIndex, targetColumn);
    if (target) return target;
  }

  return null;
}
