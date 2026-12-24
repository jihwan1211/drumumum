import type { Difficulty } from "@drumrumrum/contracts";
import type { ArrangementsRepository } from "./arrangements.repository";
export async function currentArrangement(
  repo: ArrangementsRepository,
  id: string,
  grade: Difficulty,
  revision: number,
) {
  const row = await repo.current(id, grade);
  if (!row) return { status: 404 } as const;
  if (row.revision !== revision) return { status: 409 } as const;
  return { status: 200, data: row } as const;
}
