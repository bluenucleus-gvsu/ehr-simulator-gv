import AssessmentSelect from "@/app/simulation/[caseId]/[sessionId]/chart/charting/components/assessmentSelector";
import { getAlertFlag } from "@/lib/flexSheet/flexSheetHelpers";
import { Input } from "@/components/ui/input";
import { useEffect, useState } from "react";
import {
  Row,
  Column,
  Table
} from "@tanstack/react-table";

import { getCellColor } from "../../labs/components/labTableInputCell";
import { ChartingOptions, FlexSheetData } from "@/lib/flexSheet/flexSheetTypes";
import { handleTableCellKeyDown } from "@/hooks/useTableKeyboardNavigation";

interface CellProps {
  getValue: () => string | number | boolean | string[] | { subsetId: string; label: string; }[] | { low: number; high: number; } | { assessment: string; description: string; }[] | undefined;
  row: Row<FlexSheetData>;
  column: Column<FlexSheetData, unknown>;
  table: Table<FlexSheetData>;
  visibleInPresim: boolean
}
export const TableInputFormCell = ({ getValue, row, column, table, visibleInPresim }: CellProps) => {
  const initialValue = (getValue() as string) ?? "";
  const [value, setValue] = useState(initialValue);


  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  const alertFlag = getAlertFlag(row.original, value);

  const onBlur = () => {
    if (value != initialValue) {
      table.options.meta?.updateData(row.index, column.id, value);
    }
  };

  return (
    <div className={`flex h-6 items-center w-full ${getCellColor(visibleInPresim, value)}`}>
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

export const TableAssessmentSelectFormCell = ({ getValue, row, column, table, visibleInPresim }: CellProps) => {
  const initialData = (getValue() as string) ?? "";
  const [selectedValue, setSelectedValue] = useState(initialData);
  const chartingOptions = (row.original.chartingOptions || []) as ChartingOptions[];


  useEffect(() => {
    setSelectedValue(initialData);
  }, [initialData]);

  const handleComponentChange = (newValue: string) => {
    setSelectedValue(newValue);
    table.options.meta?.updateData(row.index, column.id, newValue);
  };

  return (
    <div className={`h-6 flex items-center ${getCellColor(visibleInPresim, selectedValue)}`}>
      <AssessmentSelect
        options={chartingOptions}
        value={selectedValue}
        rowId={row.original.id}
        columnId={column.id}
        onValueChange={handleComponentChange}
        onNavigate={(element, direction) => table.options.meta?.navigateCell?.(element, direction)}
        className={`p-0 h-6 hover:bg-muted/30 `}
      />
    </div>
  );
};