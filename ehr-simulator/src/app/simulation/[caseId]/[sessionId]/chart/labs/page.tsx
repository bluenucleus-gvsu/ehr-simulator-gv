'use client'

import { useState, useEffect, useMemo } from "react";
import { useReactTable, getCoreRowModel, flexRender, createColumnHelper } from "@tanstack/react-table";
import { Tooltip, TooltipTrigger, TooltipContent, } from "@/components/ui/tooltip";
import { TriangleAlert } from "lucide-react";
import { formatTimeFromOffset, getPinnedStyles } from "@/lib/flexSheet/flexSheetHelpers";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TableFooter
} from "@/components/ui/table";
import { type LabTableData, labTemplate, getResultStatus, LabSeverityLevel, } from "./components/labsData"
import { buildLabRowsFromBundle } from "./components/labsFromBundle";
import { useSimulationCase } from "@/context/SimulationCaseContext";
import { useSimSessionContext } from "@/context/SimSessionContext";
import { isVisibleInSim, resolveDisplayOffset, displayOffsetFor } from "@/lib/item-release/itemRelease";
import { LabColumn, toSimReleaseItem } from "@/lib/labTypes";
import {
  handleTableCellKeyDown,
  useTableKeyboardNavigation,
} from "@/hooks/useTableKeyboardNavigation";

const columnHelper = createColumnHelper<LabTableData>();

function LabPage() {
  const { caseBundle } = useSimulationCase();
  const { isPresim, simStartTime, releasedItems, isAdminPreview } = useSimSessionContext();
  const [labTableData, setLabTableData] = useState<LabTableData[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<{ column: LabColumn; displayOffset: number }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { containerRef, navigateCell } = useTableKeyboardNavigation();

  useEffect(() => {
    setIsLoading(true);
    const { rows, columns } = buildLabRowsFromBundle(caseBundle?.labResults ?? [], labTemplate);

    setLabTableData(rows);

    const releasedIds = releasedItems.lab_result_releases;
    const releasedSet = new Set(releasedIds.keys());
    const visible = columns
      .map(column => {
        const item = toSimReleaseItem(column);
        const displayOffset = isVisibleInSim(item, Boolean(isPresim), releasedSet)
          ? resolveDisplayOffset(displayOffsetFor(column.phase, column.time_offset), releasedIds.get(column.id), simStartTime)
          : null;
        return { column, displayOffset };
      })
      .filter((entry): entry is { column: LabColumn; displayOffset: number } => entry.displayOffset !== null)
      .sort((a, b) => a.displayOffset - b.displayOffset);

    setVisibleColumns(visible);
    setIsLoading(false);
  }, [caseBundle, isPresim, simStartTime, releasedItems]);


  const columns = useMemo(() => [
    columnHelper.accessor("field", {
      id: 'pinned',
      header: () => <h1 className="w-full h-full bg-gray-50"></h1>,
      cell: info => {
        const rowType = info.row.original.rowType;
        const field = info.row.original.field
        if (rowType === "divider") {
          return (
            <p className="text-left text-xs py-0 px-2 font-medium text-blue-900">
              {field}
            </p>
          );
        }
        else {
          const labRange = info.row.original?.normalRange;
          if (labRange) {
            const unit = info.row.original?.unit || ''
            return (
              <Tooltip>
                <TooltipTrigger className="w-full font-normal text-xs text-neutral-700 shadow-none rounded-none">
                  <div className="flex justify-end w-full">
                    <p className="text-right font-normal px-2 text-xs text-neutral-700">{field}</p>
                    {unit && <p className="text-right font-normal pr-2 text-xs tracking-tight text-neutral-400">{unit}</p>}
                  </div>
                </TooltipTrigger>
                <TooltipContent className="bg-white shadow border border-gray-200 rounded-xl ml-4 z-10">
                  <h1 className="text-md font-semibold text-black">{field}</h1>
                  <div className="">
                    <div className="text-xs">
                      <p className="pl-2 text-gray-800 text-xs font-medium">
                        <span className="font-normal">Low: </span>
                        &#60;{labRange.low}
                      </p>
                      <p className="pl-2 text-gray-800 text-xs font-medium">
                        <span className="font-normal">High: </span>
                        &#62;{labRange.high}</p>
                    </div>
                  </div>
                </TooltipContent>
              </Tooltip>
            );
          }
          return (
            <p className="text-right font-normal px-2 text-xs text-neutral-700">
              {field}
            </p>
          );
        }
      }
    }),

    // Dynamic Lab Columns
    ...visibleColumns.map(({ column, displayOffset }) => {
      const isFacultyReleased = isAdminPreview && column.phase > 1;
      const displayData = isFacultyReleased ? null : formatTimeFromOffset(displayOffset, simStartTime);
      const displayDate = displayData?.date || "";
      const displayTime = displayData?.time || "";

      return columnHelper.accessor(row => row[column.id], {
        id: column.id,
        header: () => (
          <div className="flex flex-col justify-center items-center">
            {isFacultyReleased ? (
              <h2 className="my-1 text-neutral-500 text-xs font-light">Phase {column.phase}</h2>
            ) : (
              <>
                <h2 className="my-1 text-neutral-500 text-xs font-light">{displayDate}</h2>
                <p className="mb-1 text-sm">{displayTime}</p>
              </>
            )}
          </div>
        ),
        cell: ({ row, column, getValue }) => {
          const rowType = row.original.rowType;

          if (rowType === "results") {
            const initialValue = (getValue() as string) || '';
            const abnormalRange = row.original?.normalRange
            const criticalRange = row.original?.criticalRange

            const resultStatus = getResultStatus(initialValue, abnormalRange, criticalRange);
            const isCritical = resultStatus === LabSeverityLevel.CRITICAL;
            const isAbnormal = resultStatus === LabSeverityLevel.ABNORMAL

            return (
              <div
                key={`${row.id}-${column.id}-${row.original.field}`}
                data-keyboard-navigable-cell
                tabIndex={0}
                onKeyDown={(event) => handleTableCellKeyDown(event, navigateCell)}
                className="flex items-center w-full px-2"
              >
                {isCritical && <TriangleAlert color="#e7000b" size={18} />}
                <p className={`w-full text-right text-xs ${(isAbnormal || isCritical) && "text-red-600 font-medium"}`}>{initialValue}</p>
              </div>
            );
          }
        }
      })
    })
  ],
    [visibleColumns, simStartTime, isAdminPreview, navigateCell]
  );

  const ptTable = useReactTable({
    data: labTableData,
    columns,
    enablePinning: true,
    initialState: {
      columnPinning: {
        left: ['pinned']
      },
    },
    getCoreRowModel: getCoreRowModel(),
  });


  if (isLoading) {
    return (
      <div className="flex h-full min-h-0 w-full max-w-full items-center justify-center bg-gray-100">
        <p className="text-gray-500 animate-pulse">Loading Labs...</p>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 w-full max-w-full flex-col bg-gray-100 px-4 pt-4">
      <div ref={containerRef} className="flex min-h-0 flex-1 w-full flex-col overflow-auto rounded-t-lg border border-gray-200">
        <Table className="w-full overflow-x-auto">
          <TableHeader className=" bg-gray-50">
            {ptTable.getHeaderGroups().map(headerGroup => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <TableHead
                    style={getPinnedStyles(header.column, 240, true)}
                    key={header.id}
                    className="bg-gray-50 p-0 shadow-[inset_0_-1px_0_0_#e5e7eb]"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>

          <TableBody>
            {ptTable.getRowModel().rows.map(row => (
              <TableRow key={row.id} className="h-6">
                {row.getVisibleCells().map(cell => {
                  const rowType = row.original.rowType

                  return (
                    <TableCell
                      style={getPinnedStyles(cell.column, 240)}
                      key={`${cell.id}-${row.original.field}`}
                      className={`keyboard-navigable-cell p-0 min-w-24 border-separate border-gray-200 border-b ${rowType === "divider" ? "bg-blue-50" : "bg-white border-r border-separate"}`}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>

          <TableFooter className="bg-gray-100">
            {ptTable.getFooterGroups().map(footerGroup => (
              <TableRow key={footerGroup.id}>
                {footerGroup.headers.map(header => (
                  <TableHead
                    key={header.id}
                    className="h-6 p-0 text-left text-gray-700 border-gray-300">
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                        header.column.columnDef.footer,
                        header.getContext()
                      )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableFooter>
        </Table>
      </div>
    </div>
  );
}

export default LabPage;