import type { Difficulty } from "@drumrumrum/contracts";
import type { GradeResponse } from "@drumrumrum/contracts/api";
export interface ArrangementsRepository {
  current(
    id: string,
    difficulty: Difficulty,
  ): Promise<GradeResponse | undefined>;
}
