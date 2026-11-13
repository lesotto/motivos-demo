import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

const SKELETON_ROW_COUNT = 8;

function WorkflowPipelineSkeleton(): React.JSX.Element {
  return (
    <div className="flex items-center justify-start gap-0.5" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center">
          <Skeleton className="h-5 w-5 rounded-full bg-muted" />
          {index < 3 && <Skeleton className="mx-0.5 h-0.5 w-2 bg-muted/60" />}
        </div>
      ))}
    </div>
  );
}

export function WorkflowRunsTableRowsSkeleton(): React.JSX.Element {
  return (
    <>
      {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
        <TableRow key={index} className="border-border" aria-hidden="true">
          <TableCell className="px-2.5 py-2.5 text-left align-middle">
            <Skeleton className="h-4 w-20 bg-muted" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-left align-middle">
            <Skeleton className="h-4 w-28 bg-muted" />
            <Skeleton className="mt-1.5 h-3 w-24 bg-muted/60" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-left align-middle">
            <Skeleton className="h-6 w-16 rounded-full bg-muted" />
          </TableCell>
          <TableCell className="px-2.5 py-2.5 text-left align-middle">
            <Skeleton className="h-3 w-full bg-muted/60" />
            <Skeleton className="mt-1.5 h-3 w-[80%] bg-muted/60" />
          </TableCell>
          <TableCell className="px-2 py-2.5 text-left align-middle">
            <div className="flex flex-col items-start justify-center gap-1">
              <WorkflowPipelineSkeleton />
              <Skeleton className="h-3 w-20 bg-muted" />
            </div>
          </TableCell>
          <TableCell className="px-2 py-2.5 text-left align-middle">
            <div className="flex justify-start">
              <Skeleton className="h-8 w-8 rounded-lg bg-muted" />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

export function WorkflowRunsTablePaginationSkeleton(): React.JSX.Element {
  return (
    <div className="mt-4 flex items-center justify-between px-2" aria-hidden="true">
      <Skeleton className="h-4 w-48 bg-muted" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-8 rounded-full bg-muted" />
        <Skeleton className="h-8 w-8 rounded-full bg-muted" />
      </div>
    </div>
  );
}

export function WorkflowDetailsPanelSkeleton(): React.JSX.Element {
  return (
    <div
      className="flex h-full flex-col bg-card"
      aria-busy="true"
      aria-label="Loading audit log details"
    >
      <div className="flex items-center justify-between border-b border-border p-4">
        <Skeleton className="h-5 w-40 bg-muted" />
        <Skeleton className="h-9 w-9 rounded-lg bg-muted/60" />
      </div>

      <div className="flex-1 px-4 py-5">
        <ol className="relative m-0 list-none space-y-8 p-0">
          {Array.from({ length: 4 }, (_, index) => (
            <li key={index} className="relative pl-8">
              {index < 3 && (
                <span
                  className="absolute top-3 bottom-0 left-[7px] w-px bg-border"
                  aria-hidden="true"
                />
              )}
              <Skeleton className="absolute top-2 left-0 h-3.5 w-3.5 rounded-full bg-muted" />
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-24 bg-muted" />
                  <Skeleton className="h-5 w-16 rounded-full bg-muted/60" />
                </div>
                <Skeleton className="h-3 w-48 bg-muted/60" />
                {index === 1 && (
                  <div className="mt-4 space-y-4 pl-1">
                    <Skeleton className="h-4 w-40 bg-muted" />
                    <Skeleton className="h-3 w-full bg-muted/60" />
                    <Skeleton className="h-3 w-16 bg-muted/60" />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
