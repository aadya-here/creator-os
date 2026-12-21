// Lets `node --test` load app code that imports "@/..." without extensions (as Next does).
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = ${JSON.stringify(new URL("../", import.meta.url).href)};
export async function resolve(spec, ctx, next) {
  let url = spec.startsWith("@/") ? new URL(spec.slice(2), root).href : null;
  if (!url && spec.startsWith(".") && ctx.parentURL?.startsWith(root) && !/\\.[cm]?[jt]sx?$/.test(spec)) url = new URL(spec, ctx.parentURL).href;
  if (url) {
    const path = fileURLToPath(url);
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (existsSync(path + ext) && (ext || /\\.[cm]?[jt]sx?$/.test(path))) return next(pathToFileURL(path + ext).href, ctx);
  }
  return next(spec, ctx);
}`));
