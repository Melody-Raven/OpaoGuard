var r = await fetch("/rw-pc/lwjgl/libraries/liblwjgl.so");
var buf = await r.arrayBuffer();
export default { wasmModule: buf };
