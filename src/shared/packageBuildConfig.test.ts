import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import packageJson from "../../package.json";

const require = createRequire(import.meta.url);
const configPath = require.resolve("../../electron-builder.config.cjs");

const envKeys = [
  "TINYPALS_REQUIRE_SIGNING",
  "TINYPALS_RELEASE_PLATFORM",
  "CSC_LINK",
  "CSC_KEY_PASSWORD",
  "APPLE_API_KEY",
  "APPLE_API_KEY_ID",
  "APPLE_API_ISSUER",
  "AZURE_TRUSTED_SIGNING_ENDPOINT",
  "AZURE_TRUSTED_SIGNING_ACCOUNT_NAME",
  "AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME",
  "AZURE_TRUSTED_SIGNING_PUBLISHER_NAME",
  "AZURE_TENANT_ID",
  "AZURE_CLIENT_ID",
  "AZURE_CLIENT_SECRET",
  "WIN_CSC_LINK",
  "WIN_CSC_KEY_PASSWORD",
] as const;

function loadBuildConfig() {
  delete require.cache[configPath];
  return require(configPath);
}

function withBuildEnv<T>(
  env: Partial<Record<(typeof envKeys)[number], string>>,
  callback: () => T
): T {
  const previous = new Map(
    envKeys.map((key) => [key, process.env[key]] as const)
  );

  for (const key of envKeys) {
    delete process.env[key];
  }

  Object.assign(process.env, env);

  try {
    return callback();
  } finally {
    for (const [key, value] of previous) {
      if (value == null) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    delete require.cache[configPath];
  }
}

describe("package build config", () => {
  it("builds a macOS zip alongside the dmg for auto updates", () => {
    const buildConfig = withBuildEnv({}, loadBuildConfig);

    expect(buildConfig.mac.target).toContain("dmg");
    expect(buildConfig.mac.target).toContain("zip");
  });

  it("keeps GitHub publishing scoped to release scripts", () => {
    expect(packageJson.scripts["dist:mac"]).toContain("--publish never");
    expect(packageJson.scripts["dist:win"]).toContain("--publish never");
    expect(packageJson.scripts["release:mac"]).toContain("--publish always");
    expect(packageJson.scripts["release:win"]).toContain("--publish always");
    expect(packageJson.scripts["release:mac"]).toContain(
      "-c.publish.provider=github"
    );
    expect(packageJson.scripts["release:win"]).toContain(
      "-c.publish.provider=github"
    );
  });

  it("uses the shared electron-builder config for package commands", () => {
    expect(packageJson.scripts["dist:mac"]).toContain(
      "--config electron-builder.config.cjs"
    );
    expect(packageJson.scripts["dist:win"]).toContain(
      "--config electron-builder.config.cjs"
    );
    expect(packageJson.scripts["release:mac"]).toContain(
      "--config electron-builder.config.cjs"
    );
    expect(packageJson.scripts["release:win"]).toContain(
      "--config electron-builder.config.cjs"
    );
  });

  it("keeps release signing optional until explicitly required", () => {
    const buildConfig = withBuildEnv({}, loadBuildConfig);

    expect(buildConfig.mac.forceCodeSigning).toBe(false);
    expect(buildConfig.win.forceCodeSigning).toBe(false);
  });

  it("enables macOS force signing when release signing is required", () => {
    const buildConfig = withBuildEnv(
      {
        TINYPALS_REQUIRE_SIGNING: "true",
        TINYPALS_RELEASE_PLATFORM: "macos",
        CSC_LINK: "base64-p12",
        CSC_KEY_PASSWORD: "password",
        APPLE_API_KEY: "/tmp/AuthKey_TEST.p8",
        APPLE_API_KEY_ID: "KEYID",
        APPLE_API_ISSUER: "issuer-id",
      },
      loadBuildConfig
    );

    expect(buildConfig.mac.forceCodeSigning).toBe(true);
    expect(buildConfig.mac.hardenedRuntime).toBe(true);
    expect(buildConfig.mac.entitlements).toBe("build/entitlements.mac.plist");
    expect(buildConfig.mac.entitlementsInherit).toBe(
      "build/entitlements.mac.inherit.plist"
    );
  });

  it("fails required macOS release signing when credentials are missing", () => {
    expect(() =>
      withBuildEnv(
        {
          TINYPALS_REQUIRE_SIGNING: "true",
          TINYPALS_RELEASE_PLATFORM: "macos",
        },
        loadBuildConfig
      )
    ).toThrow(/CSC_LINK/);
  });

  it("configures Windows Azure Artifact Signing when values are present", () => {
    const buildConfig = withBuildEnv(
      {
        AZURE_TRUSTED_SIGNING_ENDPOINT: "https://example.codesigning.azure.net",
        AZURE_TRUSTED_SIGNING_ACCOUNT_NAME: "tinypals-signing",
        AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME: "tinypals-profile",
        AZURE_TRUSTED_SIGNING_PUBLISHER_NAME: "TinyPals",
      },
      loadBuildConfig
    );

    expect(buildConfig.win.target).toContain("nsis");
    expect(buildConfig.win.azureSignOptions).toMatchObject({
      endpoint: "https://example.codesigning.azure.net",
      codeSigningAccountName: "tinypals-signing",
      certificateProfileName: "tinypals-profile",
      publisherName: "TinyPals",
    });
  });

  it("enables Windows force signing with Azure authentication when required", () => {
    const buildConfig = withBuildEnv(
      {
        TINYPALS_REQUIRE_SIGNING: "true",
        TINYPALS_RELEASE_PLATFORM: "windows",
        AZURE_TENANT_ID: "tenant-id",
        AZURE_CLIENT_ID: "client-id",
        AZURE_CLIENT_SECRET: "client-secret",
        AZURE_TRUSTED_SIGNING_ENDPOINT: "https://example.codesigning.azure.net",
        AZURE_TRUSTED_SIGNING_ACCOUNT_NAME: "tinypals-signing",
        AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME: "tinypals-profile",
        AZURE_TRUSTED_SIGNING_PUBLISHER_NAME: "TinyPals",
      },
      loadBuildConfig
    );

    expect(buildConfig.win.forceCodeSigning).toBe(true);
    expect(buildConfig.win.azureSignOptions.publisherName).toBe("TinyPals");
  });

  it("fails required Windows Azure signing when authentication is missing", () => {
    expect(() =>
      withBuildEnv(
        {
          TINYPALS_REQUIRE_SIGNING: "true",
          TINYPALS_RELEASE_PLATFORM: "windows",
          AZURE_TRUSTED_SIGNING_ENDPOINT:
            "https://example.codesigning.azure.net",
          AZURE_TRUSTED_SIGNING_ACCOUNT_NAME: "tinypals-signing",
          AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME: "tinypals-profile",
          AZURE_TRUSTED_SIGNING_PUBLISHER_NAME: "TinyPals",
        },
        loadBuildConfig
      )
    ).toThrow(/AZURE_TENANT_ID/);
  });

  it("fails required Windows release signing when no signing provider is configured", () => {
    expect(() =>
      withBuildEnv(
        {
          TINYPALS_REQUIRE_SIGNING: "true",
          TINYPALS_RELEASE_PLATFORM: "windows",
        },
        loadBuildConfig
      )
    ).toThrow(/Windows signing is required/);
  });
});
