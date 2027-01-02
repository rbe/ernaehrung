---
id: H-2027-01-02-settings-key
title: foodie sends the key of the Keychain to the AI service
adrs: [ADR-2026-12-28-qgc]
skills: [r-plan, r-develop, r-review, r-shell, r-security, r-privacy, r-observability, r-node]
roadmap: []
proposals: []
---

# foodie sends the key of the Keychain to the AI service

## Plan

On a Mac, each way of `foodie` to start the AI service also sends the settings key of the Keychain to it, because the service then encrypts the stored keys of the owner. `foodie` also names a locked key in German. Out of scope: every other change of the program, which never gets the key.

- Question of the owner, 2027-01-01: "can we store the password securely in macOS keychain, retrieving it via `security`- or use another vault like SOPS, age?" The answer covered the keys of `rbe/orgme-ai` with the same code, and the owner continued with "Continue with roadmap" on 2027-01-02.
- rules: [ADR-2026-12-28-qgc](../adr/ADR-2026-12-28-qgc.md).
- rule change: [ADR-2026-12-28-qgc](../adr/ADR-2026-12-28-qgc.md): "can we store the password securely in macOS keychain, retrieving it via `security`", 2027-01-01.
- size: normal, because it adds a command that runs on the Mac.
- boundary: `scripts/settings-key.sh` is the only place that knows the Keychain. The Makefile only calls it, and the service does the rest.
- security: the key goes only through a pipe into a tmpfs of the service. No argument, no variable, and no log line has it.
- privacy: nothing new is stored in this repository.
- observability: the script says on the terminal when it cannot read or send the key. It never stops the start.

## Develop

The script is the same as in `rbe/orgme`, and the test of this repository runs it with stand-ins for `security` and `podman`.

- Decided: a missing key never stops the start, because the local AI needs no key. If wrong: the owner sees the locked key only at the first question to the cloud.

## Review

- security: no secret in the diff, in a log, or in an argument. The agent `r-security-check` read all four repositories.
- privacy: no new personal data, and the stored secrets are better protected.
- ux-ui: one German text for a locked key.
- api-design: no route changed.
- observability: the script writes one line on stderr when it cannot read or send the key, without the key.
- performance: one small file is read when a key is needed. Not measured.
- r-reviewer and r-security-check: a locked key had no text in foodie, the ADR held one sentence twice, and the test did not see the arguments of podman. All three are fixed.
- Gates: all six passed with `TOOLS=host`, no skipped test. `make build` with its image did not run here as a target, and CI runs it.
- Not run: the real `security` of macOS. The owner tests it on the Mac before the merge.
- Left alone: earlier plain copies, such as `settings.json.before-names`, and the keys of TLS and the tokens.

- plan: proven: the key is in no argument and a failure stops no start, `scripts/settings-key.test.mjs`.
- plan: proven: make run sends the key to the service, I ran `make run` of `rbe/orgme` and of `rbe/orgme-ai`, the launcher of OrgMe, and the run recipes of `rbe/foodie` and `rbe/argos` with the launcher of argos, all with Podman 4.9 on Linux and stand-ins for `uname` and `security`.
- plan: proven: foodie names a locked key, `recipe-jobs.test.mjs`.
- regression: none, this change fixes no fault.
