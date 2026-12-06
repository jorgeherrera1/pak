/** Station 1, in order. The canvas, the operation rows, and the job route read this. */
export const LINE = [
  { id: "parse", label: "Parse", operations: ["upload", "parse"] },
  { id: "engineer", label: "Engineer", operations: ["engineer", "check"] },
] as const;

export type StepName = (typeof LINE)[number]["id"];
export type OperationName = (typeof LINE)[number]["operations"][number];

export function stepIndex(id: string): number {
  return LINE.findIndex((step) => step.id === id);
}

/** A message when the canvas steps and the operation steps are not the same list. */
export function lineDrift(
  canvasStepIds: readonly string[],
  operationStepIds: readonly string[],
): string | undefined {
  const same =
    canvasStepIds.length === operationStepIds.length &&
    canvasStepIds.every((id, index) => id === operationStepIds[index]);
  if (same) return undefined;
  return `the canvas lists ${canvasStepIds.join(", ") || "(none)"} but the operations are keyed ${operationStepIds.join(", ") || "(none)"}. Add the step to LINE in lib/line.ts; the canvas and the operations both read it.`;
}
