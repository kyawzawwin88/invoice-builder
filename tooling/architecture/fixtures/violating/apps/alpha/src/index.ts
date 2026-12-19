// Violates: app imports another app's files.
import { beta } from "../../beta/src/index";
// Violates: app reaches into packages/ by relative path.
import { lib } from "../../../packages/nextjs/lib/src/index";

export const alpha = `${beta}${lib}`;
