#!/usr/bin/env bash
# Check the CraftIT TLA+ specs in both of their configurations:
#
#   FIXED  (specs/<Name>.cfg)       every invariant and the temporal property must hold
#   BUGGY  (specs/<Name>_Buggy.cfg) at least one must fail - that is the counterexample
#                                   showing the spec can still see the real bug
#
# A spec that passes FIXED but also passes BUGGY has lost its power, and one that fails
# both has lost its meaning: both are errors here.
#
# Uses tlaplusplus (the Rust checker) when it is available:
#   TLAPLUSPLUS=/path/to/tlaplusplus scripts/verify.sh
# and falls back to Java TLC otherwise:
#   JAVA=/path/to/java TLC_JAR=/path/to/tla2tools.jar scripts/verify.sh -java
#
#   scripts/verify.sh                     all five specs
#   scripts/verify.sh FilmStageLifecycle  one spec
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)
cd "$repo"

all=(FilmStageLifecycle EditionStorageIsolation MobileMapSheetVisibility
     AdaptiveJourneyRouting ResourceRankingDeterminism
     MaxScoreReachability)
java_only=0
want=()

for arg in "$@"; do
  case "$arg" in
    -java) java_only=1 ;;
    -h|--help) sed -n '2,20p' "$0"; exit 0 ;;
    *) want+=("$arg") ;;
  esac
done
((${#want[@]} > 0)) || want=("${all[@]}")

secs=${SECS:-120}
tmo=; command -v timeout > /dev/null && tmo="timeout $secs"

# --- which checker -------------------------------------------------------------
rust_bin=""
if ((java_only == 0)); then
  if [[ -n "${TLAPLUSPLUS:-}" ]] && [[ -x "$TLAPLUSPLUS" ]]; then
    rust_bin="$TLAPLUSPLUS"
  elif command -v tlaplusplus > /dev/null 2>&1; then
    rust_bin=$(command -v tlaplusplus)
  fi
fi

java_bin="${JAVA:-java}"
tlc_jar="${TLC_JAR:-$HOME/tools/tla/tla2tools.jar}"
java_ok=0
if command -v "$java_bin" > /dev/null 2>&1 && [[ -f "$tlc_jar" ]]; then
  java_ok=1
fi

if [[ -z "$rust_bin" ]] && ((java_ok == 0)); then
  echo "no checker: set TLAPLUSPLUS, or JAVA and TLC_JAR (see the header)" > /dev/stderr
  exit 2
fi

if [[ -n "$rust_bin" ]]
then checker="tlaplusplus"
else checker="java tlc2.TLC"
fi

# --- one model check -----------------------------------------------------------
# Sets OUT (the checker's report) and CODE (its exit status).
run() { # $1 module  $2 config
  if [[ -n "$rust_bin" ]]; then
    OUT=$($tmo "$rust_bin" run-tla --module "$1" --config "$2" \
            --allow-deadlock --skip-system-checks --queue-memory-ceiling-pct 80 2>&1)
  else
    OUT=$($tmo "$java_bin" -cp "$tlc_jar" tlc2.TLC -deadlock -config "$2" "$1" 2>&1)
  fi
  CODE=$?
}

# pass, violation or error - read from the report, with the exit status as the last resort.
# The violation wording is checked first: Java TLC announces an invariant violation with
# "Error: Invariant X is violated.", which is a finding and not a tool failure.
verdict() {
  local out="$1" code="$2"
  if grep -qE 'violation=true|is violated|Counterexample:|violates the property' <<< "$out"
  then echo violation; return
  fi
  if grep -qE 'violation=false|No error has been found|Model checking completed|has been proven|has passed' <<< "$out"
  then echo pass; return
  fi
  if grep -qE 'Attempted to recover|Missing binding|Invalid |not well-formed|syntax error|Exception|Error: ' <<< "$out"
  then echo error; return
  fi
  if ((code == 0)); then echo pass; else echo error; fi
}

check() { # $1 module  $2 config -> sets RES, and leaves OUT for the report below
  run "$1" "$2"
  RES=$(verdict "$OUT" "$CODE")
  if [[ "$RES" == "error" ]] && [[ -n "$rust_bin" ]] && ((java_ok == 1)); then
    echo "  tlaplusplus could not run this; retrying with Java TLC"
    rust_bin=""
    run "$1" "$2"
    RES=$(verdict "$OUT" "$CODE")
  fi
}

clean() { # TLC's and tlaplusplus' own scratch files must never reach git
  rm -rf states specs/states 2> /dev/null
  rm -f ./*_TTrace_* ./specs/*_TTrace_* ./states 2> /dev/null
}

# --- the two runs per spec -----------------------------------------------------
rows=()
fail=0
for name in "${want[@]}"; do
  tla="specs/$name.tla"
  if [[ ! -f "$tla" ]]; then
    rows+=("| $name | no module | no module | FAIL |")
    fail=1
    continue
  fi

  check "$tla" "specs/$name.cfg"
  fixed=$RES
  printf '%-28s FIXED  %s\n' "$name" "$fixed"
  [[ "$fixed" != "pass" ]] && printf '%s\n' "$OUT" | tail -25

  check "$tla" "specs/${name}_Buggy.cfg"
  buggy=$RES
  printf '%-28s BUGGY  %s\n' "$name" "$buggy"
  [[ "$buggy" == "pass" || "$buggy" == "error" ]] && printf '%s\n' "$OUT" | tail -25

  case "$fixed/$buggy" in
    pass/violation) state="ok" ;;
    *)              state="FAIL"; fail=1 ;;
  esac
  rows+=("| $name | $fixed | $buggy | $state |")
done
clean

echo
echo "| spec | FIXED (want pass) | BUGGY (want violation) | result |"
echo "| --- | --- | --- | --- |"
for r in "${rows[@]}"; do echo "$r"; done

if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  {
    echo "### TLA+ specs ($checker)"
    echo
    echo "| spec | FIXED (want pass) | BUGGY (want violation) | result |"
    echo "| --- | --- | --- | --- |"
    for r in "${rows[@]}"; do echo "$r"; done
  } >> "$GITHUB_STEP_SUMMARY"
fi

if ((fail == 0))
then echo "every spec passes fixed and fails buggy"; else echo "at least one spec is wrong"; fi
exit "$fail"
