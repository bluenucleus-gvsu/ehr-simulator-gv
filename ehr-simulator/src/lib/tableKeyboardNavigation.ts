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
  const editorSelector = "[data-keyboard-navigable-cell]:not(:disabled)";

  if (direction === "next" || direction === "previous") {
    const step = direction === "next" ? 1 : -1;
    for (let distance = 1; distance <= rows.length; distance++) {
      const targetRow = (rowIndex + step * distance + rows.length) % rows.length;
      const target = rows[targetRow]?.cells[cell.cellIndex]
        ?.querySelector<HTMLElement>(editorSelector);
      if (target) return target;
    }
    return null;
  }

  const isVertical = direction === "up" || direction === "down";
  if (isVertical) {
    const step = direction === "up" ? -1 : 1;
    for (let targetRow = rowIndex + step; targetRow >= 0 && targetRow < rows.length; targetRow += step) {
      const target = rows[targetRow]?.cells[cell.cellIndex]
        ?.querySelector<HTMLElement>(editorSelector);
      if (target) return target;
    }
    return null;
  }

  const step = direction === "left" ? -1 : 1;
  for (let targetColumn = cell.cellIndex + step;
    targetColumn >= 0 && targetColumn < row.cells.length;
    targetColumn += step) {
    const target = row.cells[targetColumn]
      ?.querySelector<HTMLElement>(editorSelector);
    if (target) return target;
  }

  return null;
}
