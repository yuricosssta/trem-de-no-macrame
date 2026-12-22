#!/usr/bin/env bash
set -euo pipefail

TARGET="${1:-all}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$ROOT_DIR"

FAILURES=0

pass() { printf '  [OK] %s\n' "$1"; }
fail() { printf '  [FAIL] %s\n' "$1" >&2; FAILURES=$((FAILURES + 1)); }

run_guards() {
  echo "==> Running static guardrails"

  if [[ ! -f package.json ]]; then
    pass "No root package.json"
  else
    fail "Root package.json must not exist"
  fi

  local ui_hits
  ui_hits="$(grep -rnE '(gray|slate|zinc)-[0-9]{2,3}|#[0-9a-fA-F]{3,8}' Frontend/src --include='*.tsx' || true)"
  if [[ -z "$ui_hits" ]]; then
    pass "Zero static hex and gray/slate/zinc utilities in Frontend TSX"
  else
    fail "Forbidden hex or gray/slate/zinc found in Frontend TSX:"
    printf '%s\n' "$ui_hits" >&2
  fi

  local client_hits=""
  local client_files
  client_files="$(grep -rln "'use client'" Frontend/src --include='*.tsx' --include='*.ts' || true)"
  if [[ -n "$client_files" ]]; then
    client_hits="$(echo "$client_files" | xargs grep -nE 'INTERNAL_API_URL|http://|https://backend' || true)"
  fi
  if [[ -z "$client_hits" ]]; then
    pass "Zero external API calls in Client Components"
  else
    fail "External API call found inside Client Component:"
    printf '%s\n' "$client_hits" >&2
  fi

  local hard_del_hits
  hard_del_hits="$(grep -rnE '\.(deleteOne|deleteMany|findByIdAndDelete|findOneAndDelete)\s*\(' Backend/src --include='*.ts' --exclude='*.spec.ts' || true)"
  if [[ -z "$hard_del_hits" ]]; then
    pass "Zero hard deletes in Backend src"
  else
    fail "Forbidden hard delete found in Backend src (use softDelete with isActive: false):"
    printf '%s\n' "$hard_del_hits" >&2
  fi

  local svc_mongoose_hits
  svc_mongoose_hits="$(grep -rnE "from ['\"](mongoose|@nestjs/mongoose)['\"]" Backend/src --include='*.service.ts' || true)"
  if [[ -z "$svc_mongoose_hits" ]]; then
    pass "Zero mongoose imports in Backend Services"
  else
    fail "Forbidden mongoose/@nestjs/mongoose import in Service:"
    printf '%s\n' "$svc_mongoose_hits" >&2
  fi

  if command -v python3 >/dev/null 2>&1 && python3 -c "import yaml" >/dev/null 2>&1; then
    if python3 -c "import yaml; [yaml.safe_load(open(f)) for f in ['docker-compose.yml', 'docker-compose.override.example.yml']]" >/dev/null 2>&1; then
      pass "Docker Compose YAML syntax valid"
    else
      fail "Invalid YAML in docker-compose.yml or docker-compose.override.example.yml"
    fi
  else
    echo "  [SKIP] python3/pyyaml unavailable for Docker YAML check"
  fi
}

run_backend() {
  echo "==> Verifying Backend (lint, typecheck, build, test)"
  pnpm --dir Backend run lint
  pnpm --dir Backend run typecheck
  pnpm --dir Backend run build
  pnpm --dir Backend run test
}

run_frontend() {
  echo "==> Verifying Frontend (lint, typecheck, build)"
  pnpm --dir Frontend run lint
  pnpm --dir Frontend run typecheck
  pnpm --dir Frontend run build
}

case "$TARGET" in
  guards)
    run_guards
    ;;
  backend)
    run_guards
    if [[ "$FAILURES" -eq 0 ]]; then run_backend; fi
    ;;
  frontend)
    run_guards
    if [[ "$FAILURES" -eq 0 ]]; then run_frontend; fi
    ;;
  all)
    run_guards
    if [[ "$FAILURES" -eq 0 ]]; then
      run_backend
      run_frontend
    fi
    ;;
  *)
    echo "Usage: $0 [guards|backend|frontend|all]" >&2
    exit 2
    ;;
esac

if [[ "$FAILURES" -ne 0 ]]; then
  echo "==> Verification failed with $FAILURES guardrail error(s)." >&2
  exit 1
fi

echo "==> All requested checks passed."
