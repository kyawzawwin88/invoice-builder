import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), "src", path), "utf8");
// styles.css is an ordered list of partial imports; inline them to test the effective cascade.
export const css = read("styles.css").replace(/@import "\.\/([^"]+)";/g, (_, part: string) => read(part));

export const rule = (selector: string, source = css) =>
  new RegExp(`${selector.replace(/[.>()[\]|:]/g, "\\$&")} \\{([^}]*)\\}`).exec(source)?.[1] ?? "";
