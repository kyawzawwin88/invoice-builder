// Violates: a domain imports another domain.
import { util } from "../../util";
import { two } from "../two/index";
import { own } from "./own";

export const one = `${two}${own}${util}`;
