import { getAlertFlag } from "@/lib/flexSheet/flexSheetHelpers";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import {
  Row,
  Column,
  Table
} from "@tanstack/react-table";
import { FlexSheetData } from "@/lib/flexSheet/flexSheetTypes";
import { handleTableCellKeyDown } from "@/hooks/useTableKeyboardNavigation";


export interface CellProps {
  getValue: () => string | number | boolean | string[] | { subsetId: string; label: string; }[] | { low: number; high: number; } | { assessment: string; description: string; }[] | undefined;
  row: Row<FlexSheetData>;
  column: Column<FlexSheetData, unknown>;
  table: Table<FlexSheetData>;
  readOnly?: boolean;
}

const TableInputCell = ({ getValue, row, column, table, readOnly = false }: CellProps) => {
  const initialValue = (getValue() as string) || "";
  const [value, setValue] = useState(initialValue);

  const alertFlag = getAlertFlag(row.original, value);

  const onBlur = () => {
    if (readOnly) return;
    if (value != initialValue) {
      table.options.meta?.updateData(row.index, column.id, value);
    }
  };

  if (readOnly) {
    return (
      <div className="flex items-center h-6">
        <p className={`w-full text-right pr-2 text-xs ${alertFlag ? "text-red-600 font-medium" : "text-neutral-700"}`}>
          {value}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-6 items-center w-full">
      <Input
        value={value}
        data-keyboard-navigable-cell
        onChange={(e) => setValue(e.target.value)}
        onBlur={onBlur}
        className={`w-full h-6 text-right md:text-xs border-0 rounded-none shadow-none focus-visible:ring-0 ${alertFlag ? "text-red-600 font-medium" : ""}`}
        onKeyDown={(event) => handleTableCellKeyDown(event, table.options.meta?.navigateCell)}
      />
    </div>
  );
};

export default TableInputCell;