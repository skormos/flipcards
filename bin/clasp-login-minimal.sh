#!/usr/bin/env bash
#
# Log in to clasp with the minimum OAuth scopes this project needs, rather than
# the ten that plain `clasp login` requests. The default block includes
# cloud-platform — full read/write over every GCP resource on the account —
# which a flashcard app has no business holding.
#
# clasp has no "request exactly these scopes" flag. What it has is
# --use-project-scopes, which *replaces* its default block with the oauthScopes
# from a project manifest. That path asserts a configured project exists, so
# this builds a throwaway one in a temp dir whose only job is to carry the scope
# list, points clasp at it with -P, and deletes it on exit.
#
# Credentials still land in ~/.clasprc.json and apply to every clasp project;
# the temp project is not where you work.
#
# Usage: bin/clasp-login-minimal.sh [extra clasp login flags]
#   e.g. bin/clasp-login-minimal.sh --no-localhost
#        bin/clasp-login-minimal.sh --creds ~/client_secret.json

set -euo pipefail

# script.projects     create the script, `clasp push`
# script.deployments  `clasp deploy`, `clasp list-deployments`
# drive.file          create the bound Spreadsheet (per-file access to files
#                     this app created — NOT "see all of your Drive")
# userinfo.email      only so `clasp show-authorized-user` can name the account;
#                     delete the line for three scopes instead of four
SCOPES=(
  "https://www.googleapis.com/auth/script.projects"
  "https://www.googleapis.com/auth/script.deployments"
  "https://www.googleapis.com/auth/drive.file"
  "https://www.googleapis.com/auth/userinfo.email"
)

if ! command -v clasp >/dev/null 2>&1; then
  echo "clasp not found. Install it with: npm i -g @google/clasp" >&2
  exit 1
fi

workdir=$(mktemp -d)
trap 'rm -rf "$workdir"' EXIT
mkdir -p "$workdir/src"

cat > "$workdir/src/appsscript.json" <<JSON
{
  "timeZone": "America/New_York",
  "runtimeVersion": "V8",
  "oauthScopes": [
$(printf '    "%s",\n' "${SCOPES[@]}" | sed '$ s/,$//')
  ]
}
JSON

cat > "$workdir/.clasp.json" <<'JSON'
{
  "scriptId": "placeholder-not-a-real-script",
  "rootDir": "src"
}
JSON

echo "Requesting ${#SCOPES[@]} scopes:"
printf '  %s\n' "${SCOPES[@]}"
echo
echo "Sign in with the Google Workspace account that should own the Sheet."
echo "A personal @gmail.com cannot deploy with access: DOMAIN."
echo

clasp login -P "$workdir/.clasp.json" --use-project-scopes "$@"

echo
clasp show-authorized-user || true
