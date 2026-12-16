import { nanoid } from "nanoid";
export const newId = (prefix: string, n = 8) => `${prefix}_${nanoid(n)}`;
