import {mkdir,copyFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {resolve} from "node:path";
const require=createRequire(import.meta.url);
const dest=resolve("public/cursors/magnetic");
await mkdir(dest,{recursive:true});
await copyFile(require.resolve("paper/dist/paper-core.min.js"),resolve(dest,"paper-core.min.js"));
await copyFile(require.resolve("simplex-noise"),resolve(dest,"simplex-noise.js"));
console.log("Prepared Codrops browser-only cursor libraries.");
