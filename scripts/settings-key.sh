#!/bin/sh
# Sends the settings key of the macOS Keychain to a container, which encrypts the
# stored passwords with it (ADR-2027-01-02-wce of rbe/orgme). On another system it
# does nothing. It never stops the start of a program: without the key, the program
# says itself what is locked. rbe/orgme holds the source and checks it. rbe/orgme-ai,
# rbe/foodie, and rbe/argos have a copy.
#
# Use: sh scripts/settings-key.sh CONTAINER. The container has a tmpfs at
# /run/orgme-key. The key goes only through pipes, so no process list shows it.
set -eu

SERVICE=orgme-settings-key
ACCOUNT=orgme
ITEM_NOT_FOUND=44
TRIES=30

say() {
  printf 'settings key: %s\n' "$1" >&2
}

read_key() {
  security find-generic-password -s "$SERVICE" -a "$ACCOUNT" -w 2>/dev/null
}

# security -i reads the command from its input. It does not replace an item, and
# its status is not reliable, so the caller reads the item again.
make_key() {
  new_key=$(od -An -v -N32 -tx1 /dev/urandom | tr -d ' \n')
  printf 'add-generic-password -s %s -a %s -w %s\n' "$SERVICE" "$ACCOUNT" "$new_key" |
    security -i >/dev/null 2>&1 || true
}

is_key() {
  [ "${#1}" -eq 64 ] || return 1
  case "$1" in *[!0-9a-f]*) return 1 ;; esac
}

# The container can still be starting, so this tries again each second.
send_key() {
  tries=0
  until printf '%s' "$key" | podman exec -i "$1" sh -c \
    'umask 077 && cat >/run/orgme-key/new && mv /run/orgme-key/new /run/orgme-key/key' 2>/dev/null; do
    tries=$((tries + 1))
    [ "$tries" -lt "$TRIES" ] || return 1
    sleep 1
  done
}

[ "$(uname -s)" = Darwin ] || exit 0

status=0
key=$(read_key) || status=$?
if [ "$status" -eq "$ITEM_NOT_FOUND" ]; then
  make_key
  status=0
  key=$(read_key) || status=$?
fi
if [ "$status" -ne 0 ] || ! is_key "$key"; then
  say "the Keychain gave no key for $1 (item $SERVICE, status $status). Stored passwords stay locked."
  exit 0
fi
send_key "$1" || say "the container $1 did not take the key. Stored passwords stay locked."
