#!/bin/sh
# Asserts the published package installs nothing with it, which also keeps copyleft code out. Not
# `npm audit --omit=dev`: that walks the example apps' Expo tooling, which no consumer installs.

set -e

node -e '
  const manifest = require("./packages/core/package.json");
  const fields = ["dependencies", "optionalDependencies", "bundleDependencies", "bundledDependencies"];
  const found = fields.flatMap((field) => {
    const value = manifest[field] ?? {};
    return (Array.isArray(value) ? value : Object.keys(value)).map((name) => `${field}: ${name}`);
  });
  if (found.length > 0) {
    console.error("The package now installs these with it:\n  " + found.join("\n  "));
    console.error("Audit them and check their licenses, then update this gate.");
    process.exit(1);
  }
  if (manifest.license !== "MIT") {
    console.error(`The package license reads ${manifest.license}, not MIT.`);
    process.exit(1);
  }
'

printf 'react-native-pose-detection declares no runtime dependencies, so a consumer installs none.\n'
