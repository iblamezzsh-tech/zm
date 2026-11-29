declare module "simplex-noise" { export default class SimplexNoise { constructor(randomOrSeed?: (()=>number)|string|number); noise2D(x:number,y:number):number; } }
