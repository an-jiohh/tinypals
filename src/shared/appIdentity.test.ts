import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { APP_DISPLAY_NAME } from "./appIdentity";

const require = createRequire(import.meta.url);
const buildConfig = require("../../electron-builder.config.cjs");

describe("app identity", () => {
  it("uses TinyPals as the visible app name", () => {
    expect(APP_DISPLAY_NAME).toBe("TinyPals");
  });

  it("keeps package metadata aligned with the visible app name", () => {
    expect(buildConfig.productName).toBe(APP_DISPLAY_NAME);
    expect(buildConfig.mac.icon).toBe("build/icon.icns");
    expect(buildConfig.win.icon).toBe("build/icon.ico");
  });
});
