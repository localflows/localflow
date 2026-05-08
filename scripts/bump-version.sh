#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/bump-version.sh <major|minor|patch>
# Or:    ./scripts/bump-version.sh 1.2.3

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# Get current version from package.json
CURRENT=$(node -p "require('$ROOT/package.json').version")
echo "Current version: $CURRENT"

# Parse current version
IFS='.' read -r MAJOR MINOR PATCH <<< "$CURRENT"

# Determine new version
case "${1:-}" in
  major) MAJOR=$((MAJOR + 1)); MINOR=0; PATCH=0 ;;
  minor) MINOR=$((MINOR + 1)); PATCH=0 ;;
  patch) PATCH=$((PATCH + 1)) ;;
  [0-9]*) IFS='.' read -r MAJOR MINOR PATCH <<< "$1" ;;
  *)
    echo "Usage: $0 <major|minor|patch|x.y.z>"
    exit 1
    ;;
esac

NEW="$MAJOR.$MINOR.$PATCH"
echo "New version:     $NEW"

# Update package.json
node -e "
  const fs = require('fs');
  const pkg = JSON.parse(fs.readFileSync('$ROOT/package.json', 'utf8'));
  pkg.version = '$NEW';
  fs.writeFileSync('$ROOT/package.json', JSON.stringify(pkg, null, 2) + '\n');
"

# Update tauri.conf.json
node -e "
  const fs = require('fs');
  const conf = JSON.parse(fs.readFileSync('$ROOT/src-tauri/tauri.conf.json', 'utf8'));
  conf.version = '$NEW';
  fs.writeFileSync('$ROOT/src-tauri/tauri.conf.json', JSON.stringify(conf, null, 2) + '\n');
"

# Update Cargo.toml
sed -i "s/^version = \".*\"/version = \"$NEW\"/" "$ROOT/src-tauri/Cargo.toml"

echo ""
echo "Updated to $NEW in:"
echo "  - package.json"
echo "  - src-tauri/tauri.conf.json"
echo "  - src-tauri/Cargo.toml"
echo ""
echo "Next steps:"
echo "  git add -A"
echo "  git commit -m \"release: v$NEW\""
echo "  git tag v$NEW"
echo "  git push origin main --tags"
