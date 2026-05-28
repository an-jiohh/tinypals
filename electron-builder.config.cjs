const requireSigning = process.env.TINYPALS_REQUIRE_SIGNING === "true";
const releasePlatform = process.env.TINYPALS_RELEASE_PLATFORM;

function hasValue(value) {
  return typeof value === "string" && value.length > 0;
}

function requireEnv(names, label) {
  const missing = names.filter((name) => !hasValue(process.env[name]));
  if (missing.length > 0) {
    throw new Error(
      `Missing required ${label} environment variables: ${missing.join(", ")}`
    );
  }
}

function createWindowsAzureSignOptions() {
  const endpoint = process.env.AZURE_TRUSTED_SIGNING_ENDPOINT;
  const codeSigningAccountName =
    process.env.AZURE_TRUSTED_SIGNING_ACCOUNT_NAME;
  const certificateProfileName =
    process.env.AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME;
  const publisherName = process.env.AZURE_TRUSTED_SIGNING_PUBLISHER_NAME;

  const values = [
    endpoint,
    codeSigningAccountName,
    certificateProfileName,
    publisherName,
  ];

  if (values.every(hasValue)) {
    return {
      endpoint,
      codeSigningAccountName,
      certificateProfileName,
      publisherName,
      timestampRfc3161: "http://timestamp.acs.microsoft.com",
      timestampDigest: "SHA256",
    };
  }

  if (values.some(hasValue)) {
    requireEnv(
      [
        "AZURE_TRUSTED_SIGNING_ENDPOINT",
        "AZURE_TRUSTED_SIGNING_ACCOUNT_NAME",
        "AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE_NAME",
        "AZURE_TRUSTED_SIGNING_PUBLISHER_NAME",
      ],
      "Windows Azure"
    );
  }

  return undefined;
}

if (requireSigning && releasePlatform === "macos") {
  requireEnv(["CSC_LINK", "CSC_KEY_PASSWORD"], "macOS code");
  requireEnv(
    ["APPLE_API_KEY", "APPLE_API_KEY_ID", "APPLE_API_ISSUER"],
    "macOS notarization"
  );
}

const windowsAzureSignOptions = createWindowsAzureSignOptions();
const hasWindowsCertificate =
  hasValue(process.env.WIN_CSC_LINK) &&
  hasValue(process.env.WIN_CSC_KEY_PASSWORD);

if (
  requireSigning &&
  releasePlatform === "windows" &&
  windowsAzureSignOptions != null
) {
  requireEnv(
    ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"],
    "Windows Azure authentication"
  );
}

if (
  requireSigning &&
  releasePlatform === "windows" &&
  windowsAzureSignOptions == null &&
  !hasWindowsCertificate
) {
  throw new Error(
    "Windows signing is required but neither Azure Artifact Signing nor WIN_CSC_LINK/WIN_CSC_KEY_PASSWORD is configured"
  );
}

module.exports = {
  appId: "com.tinypals.desktoppet",
  productName: "TinyPals",
  files: ["out/**", "package.json"],
  mac: {
    icon: "build/icon.icns",
    category: "public.app-category.productivity",
    target: ["dmg", "zip"],
    entitlements: "build/entitlements.mac.plist",
    entitlementsInherit: "build/entitlements.mac.inherit.plist",
    hardenedRuntime: true,
    forceCodeSigning: requireSigning && releasePlatform === "macos",
  },
  win: {
    icon: "build/icon.ico",
    target: ["nsis"],
    forceCodeSigning: requireSigning && releasePlatform === "windows",
    ...(windowsAzureSignOptions
      ? { azureSignOptions: windowsAzureSignOptions }
      : {}),
  },
};
