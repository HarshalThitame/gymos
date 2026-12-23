#!/bin/bash
set -eu
[[ ${APP_ENV:-} == staging ]] || exit 1
case "$1" in
  billing|renewals) exec /usr/bin/node "jobs/$1.ts" ;;
  monitor|settlement) exec /usr/bin/node jobs/automation.ts "$1" ;;
  *) exit 1 ;;
esac
