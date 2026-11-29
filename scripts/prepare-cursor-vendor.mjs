import {mkdir,copyFile} from "node:fs/promises";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const dir=new URL("../public/cursors/magnetic-noise/",import.meta.url);
await mkdir(dir,{recursive:true});
await copyFile(require.resolve("paper/dist/paper-core.min.js"),new URL("paper-core.min.js",dir));
await copyFile(require.resolve("simplex-noise"),new URL("simplex-noise.js",dir));
console.log("Prepared local Paper.js and Simplex Noise browser distributions.");
