import type { Difficulty } from "@drumrumrum/contracts";
export const gradeLabel: Record<Difficulty, string> = {
  beginner: "초급",
  middle: "중급",
  advanced: "고급",
};
export class CatalogError extends Error {
  constructor(readonly status: number) {
    super(
      status === 404
        ? "공개된 악보를 찾을 수 없어요."
        : status === 409
          ? "악보가 변경됐어요. 다시 불러와 주세요."
          : "악보를 불러오지 못했어요.",
    );
  }
}
export async function readCatalog<T>(
  path: string,
  schema: { parse: (input: unknown) => T },
  signal: AbortSignal,
) {
  const response = await fetch(`/api/v1/songs${path}`, {
    signal,
    cache: "no-store",
  });
  if (!response.ok) throw new CatalogError(response.status);
  return schema.parse(await response.json());
}
