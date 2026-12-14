import { useCallback, useRef } from "react";
import {
  findTableNavigationTarget,
  type TableCellNavigator,
  type TableNavigationDirection,
} from "@/lib/tableKeyboardNavigation";

function scrollCellIntoView(container: HTMLElement, cell: HTMLElement) {
  const containerRect = container.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();
  const visibleTop = containerRect.top + container.clientTop;

  let stickyHeaderHeight = 0;
  const headerCell = container.querySelector<HTMLElement>("thead th");
  if (headerCell && getComputedStyle(headerCell).position === "sticky") {
    const headerRect = headerCell.getBoundingClientRect();
    if (headerRect.top <= visibleTop && headerRect.bottom > visibleTop) {
      stickyHeaderHeight = headerRect.bottom - visibleTop;
    }
  }

  const block = cellRect.top < visibleTop + stickyHeaderHeight ? "start" : "nearest";
  const previousScrollMarginTop = cell.style.scrollMarginTop;

  if (stickyHeaderHeight > 0) {
    cell.style.scrollMarginTop = `${stickyHeaderHeight}px`;
  }
  cell.scrollIntoView({ block, inline: "nearest" });
  cell.style.scrollMarginTop = previousScrollMarginTop;
}

export function useTableKeyboardNavigation() {
  const containerRef = useRef<HTMLDivElement>(null);

  const navigateCell = useCallback<TableCellNavigator>((current, direction) => {
    const container = containerRef.current;
    if (!container) return false;

    const next = findTableNavigationTarget(container, current, direction);
    if (!next) return false;

    if (current instanceof HTMLInputElement) current.blur();
    next.focus();
    if (next instanceof HTMLInputElement) next.select();

    const scrollAfterLayout = () => {
      if (document.activeElement === next && next.isConnected) {
        scrollCellIntoView(container, next);
      }
    };

    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(scrollAfterLayout);
    } else {
      window.setTimeout(scrollAfterLayout, 0);
    }

    return true;
  }, []);

  return { containerRef, navigateCell };
}

export function handleTableCellKeyDown<T extends HTMLElement>(
  event: React.KeyboardEvent<T>,
  navigateCell?: TableCellNavigator,
) {
  const { key, currentTarget, shiftKey } = event;

  if (key === "Tab" || key === "Enter") {
    if (!navigateCell) return;
    event.preventDefault();
    navigateCell(currentTarget, key === "Tab" && shiftKey ? "previous" : "next");
    return;
  }

  let direction: TableNavigationDirection | null = null;
  if (key === "ArrowUp") direction = "up";
  if (key === "ArrowDown") direction = "down";

  const input = currentTarget instanceof HTMLInputElement ? currentTarget : null;
  if (key === "ArrowLeft" && (!input || (input.selectionStart === 0 && input.selectionEnd === 0))) {
    direction = "left";
  }
  if (
    key === "ArrowRight" &&
    (!input || (input.selectionStart === input.value.length && input.selectionEnd === input.value.length))
  ) {
    direction = "right";
  }

  if (direction && navigateCell?.(currentTarget, direction)) {
    event.preventDefault();
  }
}
