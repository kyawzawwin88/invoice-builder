import { proxy } from "./domains/identity/proxy";

export { proxy };

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*[.].*).*)"],
};
