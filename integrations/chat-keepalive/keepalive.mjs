// Preloaded into herdr-chat's host only (NODE_OPTIONS=--import=..., set by the patched connection.js). Other node processes
// that inherit the option (a Pi agent, say) do nothing here.
import { register } from "node:module";
if (/[\\/]host[\\/]main\.(ts|js)$/.test(process.argv[1] ?? "") && process.argv.includes("serve")) {
  register("./keepalive-hooks.mjs", import.meta.url);
}
