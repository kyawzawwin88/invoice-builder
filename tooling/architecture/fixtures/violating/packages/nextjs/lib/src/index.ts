// Violates: shared package imports an app.
import { alpha } from "../../../../apps/alpha/src/index";
// Violates: shared Next.js package imports the Go foundation.
import { worker } from "../../../go/worker/src/index";
import { a } from "./a";

export const lib = `${alpha}${worker}${a}`;
