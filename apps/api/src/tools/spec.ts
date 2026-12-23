import {
  apiError,
  catalog,
  detail,
  gradeParams,
  gradeQuery,
  gradeResponse,
  listQuery,
  songParams,
} from "@drumrumrum/contracts/api";
import { z } from "zod";

function params(schema: z.ZodObject, location: "query" | "path") {
  const json = z.toJSONSchema(schema, { io: "input" });
  return Object.entries(json.properties ?? {}).map(([name, field]) => ({
    name,
    in: location,
    required: json.required?.includes(name) ?? false,
    schema: field,
  }));
}
function response(schema: z.ZodType, description: string) {
  return {
    description,
    content: { "application/json": { schema: z.toJSONSchema(schema) } },
  };
}
function get(
  summary: string,
  parameters: unknown[],
  output: z.ZodType,
  errors: number[],
) {
  return {
    get: {
      summary,
      parameters,
      responses: {
        200: response(output, "OK"),
        ...Object.fromEntries(
          [...errors, 405, 500].map((status) => [
            status,
            response(apiError, String(status)),
          ]),
        ),
      },
    },
  };
}
export function openApi() {
  return {
    openapi: "3.1.0",
    info: { title: "Drumly", version: "1.0.0" },
    paths: {
      "/api/v1/songs": get(
        "공개 곡 검색",
        params(listQuery, "query"),
        catalog,
        [400],
      ),
      "/api/v1/songs/{id}": get(
        "공개 곡 정보",
        params(songParams, "path"),
        detail,
        [400, 404],
      ),
      "/api/v1/songs/{id}/arrangements/{difficulty}": get(
        "현재 버전의 난이도별 악보",
        [...params(gradeParams, "path"), ...params(gradeQuery, "query")],
        gradeResponse,
        [400, 404, 409],
      ),
    },
  };
}
