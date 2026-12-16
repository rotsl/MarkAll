#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0

set -euo pipefail

find_iphone_destination() {
  xcodebuild -project App/MarkAll.xcodeproj \
    -scheme MarkAll-iOS \
    -showdestinations 2>&1 | python3 -c '
import re
import sys

available = False
for line in sys.stdin:
    if "Available destinations for" in line or "Destinations compatible with" in line:
        available = True
    elif (
        "Ineligible destinations for" in line
        or "Destinations incompatible with" in line
    ):
        available = False
    if available and "platform:iOS Simulator" in line and "name:iPhone" in line:
        match = re.search(r"\bid:([^,}]+)", line)
        if match:
            print(match.group(1))
            sys.exit(0)
sys.exit(1)
'
}

simulator_id="$(find_iphone_destination || true)"

if [[ -z "$simulator_id" ]]; then
  temp_root="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
  runtime_dir="$(mktemp -d "$temp_root/markall-ios-runtime.XXXXXX")"
  trap 'rm -rf "$runtime_dir"' EXIT

  # Prime CoreSimulator before downloading a runtime on hosted runners.
  xcrun simctl list >/dev/null
  xcodebuild -downloadPlatform iOS -exportPath "$runtime_dir"
  xcodebuild -runFirstLaunch

  runtime_count=0
  while IFS= read -r -d '' runtime_image; do
    runtime_count=$((runtime_count + 1))
    xcodebuild -importPlatform "$runtime_image"
  done < <(find "$runtime_dir" -type f -name '*.dmg' -print0)

  if [[ "$runtime_count" -eq 0 ]]; then
    echo "No iOS simulator runtime image was downloaded." >&2
    exit 1
  fi

  simulator_id="$(find_iphone_destination || true)"
fi

if [[ -z "$simulator_id" ]]; then
  echo "No iPhone simulator destination is available for the selected Xcode." >&2
  exit 1
fi

printf '%s\n' "$simulator_id"
