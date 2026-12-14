import { useRef } from "react";
import { Select, SelectContent, SelectTrigger, SelectItem, SelectGroup, SelectValue } from "@/components/ui/select"
import { ChartingOptions } from "@/lib/flexSheet/flexSheetTypes";
import { cn, } from "@/lib/utils"
import type { TableNavigationDirection } from "@/lib/tableKeyboardNavigation";


interface AssessmentSelectProps {
  options: ChartingOptions[];
  value: string;
  onValueChange: (newValue: string) => void;
  rowId: string;
  columnId: string;
  className?: string;
  onNavigate?: (element: HTMLElement, direction: TableNavigationDirection) => void;
}
export default function AssessmentSelect({
  options,
  value,
  onValueChange,
  className,
  onNavigate,
}: Readonly<AssessmentSelectProps>) {
  const triggerRef = useRef<HTMLButtonElement>(null);

  const navigateFromTrigger = (direction: TableNavigationDirection) => {
    if (triggerRef.current) onNavigate?.(triggerRef.current, direction);
  };

  return (
    <div className={cn("flex items-center h-6 w-full", className)}>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger
          ref={triggerRef}
          data-keyboard-navigable-cell
          className="h-6 w-full focus-visible:ring-0 py-0 px-2 justify-end text-xs rounded-none shadow-none border-0"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              navigateFromTrigger("next");
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              navigateFromTrigger("previous");
            }

            if (event.key === "Tab") {
              event.preventDefault();
              navigateFromTrigger(event.shiftKey ? "previous" : "next");
            }
          }}
        >
          <SelectValue className="text-xs w-full">
            {value}
          </SelectValue>
        </SelectTrigger>
        <SelectContent
          className=""
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Tab") {
              if (event.key === "Tab") event.preventDefault();
              const direction = event.key === "Tab" && event.shiftKey ? "previous" : "next";
              window.setTimeout(() => navigateFromTrigger(direction), 0);
            }
          }}
        >
          <SelectGroup className="p-0 ">
            {options.map((option) => (
              <SelectItem
                key={option.subsetId}
                value={option.subsetId}
                className="w-full text-xs h-6 m-0 border-b first:focus:rounded-2xl last:border-b-0 rounded-none"
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}