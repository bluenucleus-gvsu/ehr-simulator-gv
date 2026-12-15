import type { RowData } from "@tanstack/react-table";
import type { ImagingData, LabCellValue } from "@/app/simulation/[caseId]/[sessionId]/chart/labs/components/labsData";
import type { TableCellNavigator } from "@/lib/tableKeyboardNavigation";

declare module "@tanstack/react-table" {
  interface TableMeta<TData extends RowData> {
    updateData: (
      rowIndex: number,
      columnId: string,
      value: string | string[] | ImagingData | LabCellValue | Partial<TData>,
    ) => void;
    navigateCell?: TableCellNavigator;
  }
}
