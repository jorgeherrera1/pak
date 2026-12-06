import { eq } from "drizzle-orm";
import { db, isUuid, jobs, operations } from "@/lib/db";
import { stepIndex } from "@/lib/line";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  if (!isUuid(id))
    return Response.json({ error: "not found" }, { status: 404 });
  const [job] = await db().select().from(jobs).where(eq(jobs.id, id));
  if (!job) return Response.json({ error: "not found" }, { status: 404 });
  const ops = await db()
    .select()
    .from(operations)
    .where(eq(operations.jobId, id));
  ops.sort(
    (a, b) => stepIndex(a.step) - stepIndex(b.step) || a.position - b.position,
  );
  return Response.json({ ...job, operations: ops });
}
