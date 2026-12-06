import { expect, test } from "vitest";
import { toCanvas, type JobResponse, type OperationRow } from "@/lib/canvas";
import { LINE, lineDrift, stepIndex } from "@/lib/line";

test("d8aaf15 listed resolve on the canvas and not among the operations", () => {
  // graph.ts STEPS was parse, annotate, resolve. operations.ts keys were parse, annotate.
  expect(
    lineDrift(["parse", "annotate", "resolve"], ["parse", "annotate"]),
  ).toBe(
    "the canvas lists parse, annotate, resolve but the operations are keyed parse, annotate. Add the step to LINE in lib/line.ts; the canvas and the operations both read it.",
  );
});

test("the canvas nodes and the route order are LINE", () => {
  const operations: OperationRow[] = LINE.flatMap((step) =>
    step.operations.map((name, position) => ({
      step: step.id,
      name,
      position,
      status: "pending" as const,
      error: null,
    })),
  );
  const job: JobResponse = {
    id: "j",
    filename: "a.pdf",
    size: 1,
    status: "running",
    error: null,
    operations,
  };
  expect(toCanvas(job).nodes.map((node) => [node.id, node.data.label])).toEqual(
    LINE.map((step) => [step.id, step.label]),
  );
  const shuffled = [...operations].reverse();
  const ordered = shuffled
    .slice()
    .sort(
      (a, b) => stepIndex(a.step) - stepIndex(b.step) || a.position - b.position,
    );
  expect(ordered.map((row) => [row.step, row.name])).toEqual(
    operations.map((row) => [row.step, row.name]),
  );
});
