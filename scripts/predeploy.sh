# shellcheck shell=bash
# The pre-deploy gate, shared by every client site. deploy.sh sources this file
# after its own argument checks, calls predeploy_gate between the build and the
# upload, and preview_parity after a preview upload. Not run on its own.
#
# What refuses, and what only reports:
#                     preview                 production --confirm   production, typed domain
#   site-check        reports                 refuses                reports
#   same commit on    -                       refuses                -
#   preview
#   layout gate       refuses on an ERROR     refuses, also when     refuses, also when
#                                             it could not run       it could not run
#   scanner gate      refuses only with       not run (scanned on    not run
#                     .scan-enforce           its preview)
#   preview parity    reports, after upload   -                      -
# Whatever only reports leaves a [tag] in the ledger note, so a deploy that
# went out without a check, or with failures, can be found afterwards.
#
# This file has NO site settings and is byte-identical in every repo: change it
# in restaurant-template and copy it whole. Anything about one site (its
# domain, its slug, an extra step) stays in that site's deploy.sh.
#
# The caller provides:
#   refuse "<why>"        prints, records the ledger result, exits 1
#   tree_state            prints "<sha> <tree>" of what ships
#   read_preview_mark     prints the preview server's record; fails when ssh does
#   ENV                   preview | production
#   SITE_NAME, PREVIEW_HOST
#   PREVIEW_WEB_HOST      the preview's web host (preview_parity only)
#   CONFIRM_SET, SKIP_VISUAL, SKIP_SCAN, SKIP_PARITY   the flags, empty when not given
#   NOTE                  the ledger note; the gate appends tags to it
#   BUILD_DIR             the build folder, the one deploy.sh uploads
#   SITE_CHECK_BASELINE   empty, or a file of known legacy site-check ERROR lines,
#                         as a path from the site's root: only an ERROR that is not
#                         in it refuses. Read from the commit, never from disk, so
#                         the list cannot change without one. A site opts in from
#                         its own deploy.sh.
# deploy.sh assigns the last two itself, so neither can come from the shell.
# It sets SHIP on the --confirm door. bash 3.2 only.

SITE_CHECK="${SITE_CHECK:-$HOME/.claude/skills/site-check/check.js}"
VISUAL_CHECK="${VISUAL_CHECK:-$HOME/.claude/skills/site-check/visual-check.mjs}"
SCAN_CHECK="${SCAN_CHECK:-$HOME/.claude/skills/site-check/scan-check.mjs}"
PREVIEW_GATE="${PREVIEW_GATE:-$HOME/.claude/skills/site-check/preview-gate.mjs}"

gate_tag() { NOTE="${NOTE:+$NOTE }[$1]"; }

# site-check on the build. Prints the report and returns 0 only when it ran to
# the end with no ERROR (beyond the baseline, when the site has one). A crash
# is a failure, never a pass: it leaves no ERROR line to find.
site_check_build() {
  local out rc errors baseline known
  out="$(mktemp)"
  set +e
  if [[ "$ENV" == "preview" ]]; then
    node "$SITE_CHECK" "$BUILD_DIR" --prefix "$SITE_NAME" > "$out" 2>&1
  else
    node "$SITE_CHECK" "$BUILD_DIR" > "$out" 2>&1
  fi
  rc=$?
  set -e
  errors="$(grep 'ERROR' "$out" || true)"
  cat "$out"
  rm -f "$out"
  [[ $rc -ne 0 ]] || return 0
  [[ $rc -eq 1 && -n "$errors" && -n "${SITE_CHECK_BASELINE:-}" ]] || return 1
  # From HEAD: an ignored file, or one outside the repo, passes the clean-tree guard.
  if ! baseline="$(git show "HEAD:./${SITE_CHECK_BASELINE}" 2>/dev/null)"; then
    echo "The list of known errors, ${SITE_CHECK_BASELINE}, is not in this commit: not used."
    return 1
  fi
  known="$(printf '%s\n' "$baseline" | grep -v '^#' | grep .)" || return 1
  # grep: 0 = some ERROR is not listed, 1 = all are listed, above 1 = it broke, which is never a pass.
  rc=0
  errors="$(printf '%s\n' "$errors" | grep -vxF -e "$known")" || rc=$?
  if [[ $rc -eq 1 ]]; then
    echo "Every ERROR above is a known one, listed in ${SITE_CHECK_BASELINE}."
    gate_tag "site-check: known errors"
    return 0
  fi
  echo "Not in ${SITE_CHECK_BASELINE}:"
  printf '%s\n' "$errors"
  return 1
}

predeploy_gate() {
  [[ -n "$BUILD_DIR" && -d "$BUILD_DIR" ]] || refuse "no build folder to check (BUILD_DIR='${BUILD_DIR}' in deploy.sh)"
  # The --confirm door, guards 3 and 4, on the build that is about to ship.
  if [[ "$ENV" == "production" && -n "$CONFIRM_SET" ]]; then
    [[ -z "$(git status --porcelain)" ]] \
      || refuse "the build changed tracked files (see git status): commit them, deploy preview, then retry"
    echo "Running site-check on this build..."
    site_check_build || refuse "site-check failed on this build (ERRORs above)"
    SHIP="$(tree_state)"
    ON_PREVIEW="$(read_preview_mark)" || refuse "could not read the preview record from ${PREVIEW_HOST}"
    if [[ "${ON_PREVIEW%% *}" != "${SHIP%% *}" ]]; then
      HINT=""
      case "${ON_PREVIEW%% *}" in
        *-dirty) HINT="; preview was deployed from uncommitted work: run ./deploy.sh preview on main, then retry" ;;
        *) [[ -n "$ON_PREVIEW" && "${ON_PREVIEW#* }" == "${SHIP#* }" ]] \
             && HINT="; same files, different commit: run ./deploy.sh preview on main, then retry" ;;
      esac
      refuse "commit ${SHIP:0:12} is not on preview (preview has: ${ON_PREVIEW:-no record})${HINT}"
    fi
    echo "✅ All four --confirm guards passed (preview has ${ON_PREVIEW:0:12})."
  elif [[ ! -f "$SITE_CHECK" ]]; then
    echo "⚠️  site-check not run: not found at ${SITE_CHECK}."
    gate_tag "site-check not run: no script"
  else
    # Reported, not refused: production --confirm refuses on the same ERRORs, and a
    # person at the typed-domain door may be shipping a legacy page that has some.
    echo "Running site-check on this build..."
    if site_check_build; then
      echo "✅ site-check passed."
    else
      echo "⚠️  site-check found ERRORs (list above). This ${ENV} deploy goes on; production --confirm refuses until they are fixed."
      gate_tag "site-check: errors, report-only"
    fi
  fi

  # The layout gate: three window sizes, measured, plus a sheet to look at. Runs on
  # the exact build about to ship. Exit 0 clean, 1 a measured ERROR, 3 could not run.
  if [[ -n "$SKIP_VISUAL" ]]; then
    echo "⚠️  Layout gate skipped (--skip-visual-check)."
    gate_tag "visual-check skipped"
  elif [[ ! -f "$VISUAL_CHECK" ]]; then
    [[ "$ENV" != "production" ]] \
      || refuse "layout gate not found at ${VISUAL_CHECK}: restore it, or re-run with --skip-visual-check"
    echo "⚠️  Layout gate not run: visual-check not found at ${VISUAL_CHECK}."
    gate_tag "visual-check not run: no script"
  else
    echo "Running the layout gate (375 / 768 / 1280 px)..."
    VC_ARGS=("$BUILD_DIR")
    [[ "$ENV" == "preview" ]] && VC_ARGS+=(--prefix "$SITE_NAME")
    VC_OUT="$(mktemp)"
    set +e
    node "$VISUAL_CHECK" "${VC_ARGS[@]}" 2>&1 | tee "$VC_OUT"
    vc=${PIPESTATUS[0]}
    set -e
    VC_SHEET="$(sed -n 's/^SHEET: //p' "$VC_OUT" | tail -1)"
    VC_TRUNC="$(sed -n 's/^TRUNCATED: //p' "$VC_OUT" | tail -1)"
    rm -f "$VC_OUT"
    [[ -z "$VC_TRUNC" ]] || echo "⚠️  Layout gate did not reach every page: ${VC_TRUNC}"
    [[ -z "$VC_SHEET" ]] || echo "Sheet to look at: ${VC_SHEET}"
    case "$vc" in
      0) echo "✅ Layout gate passed." ;;
      1) refuse "layout gate found ERRORs on this build (list above${VC_SHEET:+, sheet ${VC_SHEET}}); fix them, or re-run with --skip-visual-check" ;;
      3) [[ "$ENV" != "production" ]] \
           || refuse "layout gate could not run (no Chrome, no pages, or timeout; output above): fix that, or re-run with --skip-visual-check"
         echo "⚠️  Layout gate could not run (no Chrome, no pages, or timeout): this preview goes on without it."
         gate_tag "visual-check not run: could not" ;;
      *) refuse "layout gate failed to start (exit ${vc})" ;;
    esac
  fi

  # The scanner gate (preview only). Exit 0 clean, 1 failures, 3 could not run. Failures refuse
  # the preview only on a site that has the .scan-enforce file (written by new-site.sh).
  if [[ "$ENV" == "preview" ]]; then
    if [[ -n "$SKIP_SCAN" ]]; then
      echo "⚠️  Scanner gate skipped (--skip-scan)."
      gate_tag "scan skipped"
    elif [[ ! -f "$SCAN_CHECK" ]]; then
      echo "⚠️  Scanner gate not run: scan-check not found at ${SCAN_CHECK}."
      gate_tag "scan not run: no script"
    else
      echo "Running the scanner gate (axe on every page, Lighthouse mobile on the home page, internal links)..."
      set +e
      node "$SCAN_CHECK" "$BUILD_DIR" --prefix "$SITE_NAME" 2>&1
      sc=$?
      set -e
      case "$sc" in
        0) echo "✅ Scanner gate passed." ;;
        1) if [[ -f .scan-enforce ]]; then
             refuse "scanner gate found failures on this build (list above); fix them, or re-run with --skip-scan"
           fi
           echo "⚠️  Scanner gate found failures (list above). This site is report-only until it has a .scan-enforce file: the preview goes on."
           gate_tag "scan: failures, report-only" ;;
        3) echo "⚠️  Scanner gate could not run fully (no Chrome, Lighthouse unavailable, or timeout): this preview goes on without it."
           gate_tag "scan not run: could not" ;;
        *) echo "⚠️  Scanner gate failed to start (exit ${sc}): this preview goes on without it."
           gate_tag "scan not run: exit ${sc}" ;;
      esac
    fi
  fi
}

# After a preview upload: the preview as served, against the live site or the last
# set the owner approved (preview-gate.mjs, 375 and 1440 px). It names images that
# changed, vanished or broke, and sideways scroll. Reported only: the preview is
# already up, and a redesign or a first go-live is meant to differ. The verdict
# goes in the ledger. --skip-parity is for a caller that runs preview-gate itself
# with --intended.
preview_parity() {
  local out rc compared
  if [[ -n "${SKIP_PARITY:-}" ]]; then
    echo "Preview parity skipped (--skip-parity)."
    gate_tag "parity skipped"
    return 0
  fi
  if [[ "${PREVIEW_WEB_HOST:-}" != "preview.88restaurants.com" ]]; then
    echo "Preview parity not run: preview-gate reads preview.88restaurants.com only, and this preview is on ${PREVIEW_WEB_HOST:-another host}."
    gate_tag "parity not run: other host"
    return 0
  fi
  if [[ ! -f "$PREVIEW_GATE" ]]; then
    echo "⚠️  Preview parity not run: preview-gate not found at ${PREVIEW_GATE}."
    gate_tag "parity not run: no script"
    return 0
  fi
  echo "Comparing the preview with the live site (preview-gate)..."
  out="$(mktemp)"
  set +e
  node "$PREVIEW_GATE" --site "$SITE_NAME" > "$out" 2>&1
  rc=$?
  set -e
  grep -E '^- |^GATE: |^BLOCK: |^COULD NOT RUN|^SKIP: ' "$out" || tail -5 "$out"
  # preview-gate passes a page it had nothing to hold against (no live domain yet, or a page live has not got).
  compared=""
  grep -qE '\(baseline: (live|approved);' "$out" && compared=1
  rm -f "$out"
  case "$rc" in
    0) if [[ -n "$compared" ]]; then
         echo "✅ Preview parity: no difference that nobody asked for."
       else
         echo "⚠️  Preview parity had nothing to compare with: no live page and no approved set. Only broken images and sideways scroll were checked."
         gate_tag "parity: nothing to compare"
       fi ;;
    1) echo "⚠️  Preview parity found differences (list above). Check each one was asked for before the link goes out."
       gate_tag "parity: differences, report-only" ;;
    *) echo "⚠️  Preview parity could not run (exit ${rc})."
       gate_tag "parity not run: could not" ;;
  esac
  return 0
}
