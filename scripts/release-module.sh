#!/usr/bin/env bash
set -euo pipefail

module=${1:-}
case "$module" in
    muonica-core|muonica-openapi|muonica-ui|muonica-spring) ;;
    *) echo 'Use -Pmodule=muonica-core, muonica-openapi, muonica-ui, or muonica-spring' >&2; exit 1 ;;
esac

version=$(sed -n "s/^${module}\.version=//p" gradle.properties)
if [[ ! $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ || $version == *-SNAPSHOT ]]; then
    echo "Invalid release version for $module: $version" >&2
    exit 1
fi
if [[ -n $(git status --porcelain) ]]; then
    echo 'Commit all changes before creating a release tag.' >&2
    exit 1
fi
tag="$module/v$version"
git tag -a "$tag" -m "Release $module $version"
echo "Created $tag. Push it with: git push origin $tag"
