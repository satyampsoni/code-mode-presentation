import { McpApp, Module, CodeModeTransform } from "@nitrostack/core";
import { TravelController } from "./travel.tools.js";
import { TravelService } from "./travel.service.js";
import { SterlingController, SterlingService } from "./lifafa.tools.js";
/** Which tool catalog this server process exposes: the travel lab or the Sterling UPI ledger. */
export const domain = process.env.LAB_DOMAIN === "lifafa" ? "lifafa" : "travel";
export const mode = process.env.TRAVEL_MODE || "traditional";
export const sandboxOptions = {
  workerPoolSize: 1,
  memoryLimitMb: 64,
  // A Sterling script may follow up on a few hundred warehouse rows, one API call each.
  timeoutMs: domain === "lifafa" ? 8000 : 2000,
  maxToolCalls: domain === "lifafa" ? 400 : 40,
  allowDestructive: false,
  executeToolDescription:
    'Execute an ES2020 JavaScript async function BODY in QuickJS. The code string runs directly inside an async function. Use top-level await callTool(name, argsObject) and return the final JSON value. Do NOT submit a bare async arrow function or uninvoked function declaration; those do not execute. Do not use Markdown fences, TypeScript types or imports. Contract example: const result = await callTool("tool_name", {}); return result;',
};
@McpApp({
  module: AppModule,
  server: {
    name: `${domain}-${mode}`,
    version: "1.0.0",
    protocolVersion: "2025-06-18",
  },
  logging: { level: "error" },
  transport: { type: "stdio" },
  transforms: mode === "code" ? [new CodeModeTransform(sandboxOptions)] : [],
})
@Module({
  name: domain,
  controllers: [domain === "lifafa" ? SterlingController : TravelController],
  providers: [domain === "lifafa" ? SterlingService : TravelService],
})
export class AppModule {}
