const numericIdentifier = "(?:0|[1-9]\\d*)";
const nonNumericIdentifier = "[0-9A-Za-z-]*[A-Za-z-][0-9A-Za-z-]*";
const prereleaseIdentifier = `(?:${numericIdentifier}|${nonNumericIdentifier})`;
const buildIdentifier = "[0-9A-Za-z-]+";
const semverPattern = new RegExp(
  `^${numericIdentifier}\\.${numericIdentifier}\\.${numericIdentifier}` +
    `(?:-${prereleaseIdentifier}(?:\\.${prereleaseIdentifier})*)?` +
    `(?:\\+${buildIdentifier}(?:\\.${buildIdentifier})*)?$`
);

export function resolvePackageVersion(upstreamVersion, requestedVersion = "") {
  const version = requestedVersion.trim() || upstreamVersion;

  if (!semverPattern.test(version)) {
    throw new Error(`Invalid npm version: ${version}`);
  }

  if (
    version !== upstreamVersion &&
    !version.startsWith(`${upstreamVersion}-`)
  ) {
    throw new Error(
      `npm_version must equal ${upstreamVersion} or add a prerelease suffix such as ${upstreamVersion}-npm.1`
    );
  }

  return version;
}
