import type { PluginServerContext } from "@getpaseo/plugin/server";
import { registerBoard } from "./server/board";
export default function contribute(server: PluginServerContext) {
  registerBoard(server);
  return () => {};
}
