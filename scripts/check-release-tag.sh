#!/usr/bin/env bash
set -euo pipefail

tag=${1:?Missing release tag}
module=${tag%%/*}
version=${tag#*/v}
case "$module" in
    muonica-core|muonica-openapi|muonica-ui|muonica-spring) ;;
    *) echo "Invalid release module: $module" >&2; exit 1 ;;
esac
if [[ $tag != "$module/v$version" || ! $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ || $version == *-SNAPSHOT ]]; then
    echo "Invalid release tag: $tag" >&2
    exit 1
fi
expected=$(sed -n "s/^${module}\.version=//p" gradle.properties)
if [[ $version != "$expected" ]]; then
    echo "Tag version $version does not match $module.version=$expected" >&2
    exit 1
fi
printf '%s\n' "$module"
