import { positions } from "../constants";
import type { DrumCode } from "../types";

export function drumCode(code: string): DrumCode {
  if (!Object.hasOwn(positions, code))
    throw new Error("잘못된 악기 코드 " + code);
  return code as DrumCode;
}
