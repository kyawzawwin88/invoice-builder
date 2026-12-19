// Violates: import cycle a -> b -> a.
import { b } from "./b";

export const a = `a${b}`;
