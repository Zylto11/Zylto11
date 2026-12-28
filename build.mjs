import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  cleanBuildOutputDir,
  writeAssets,
  writeRootConfig,
  writeWorkerConfig,
} from "@cloudflare/build-output-utils";

const root = path.dirname(fileURLToPath(import.meta.url));
const { default: config } = await import("./cloudflare.config.ts");

await cleanBuildOutputDir(root);
await writeRootConfig(root, undefined, { isPreview: false });
await writeWorkerConfig({ root, config: config.worker });
await writeAssets({ root, sourceDirectory: path.join(root, "public") });

console.log("Built static assets into .cloudflare/output/v0/");
