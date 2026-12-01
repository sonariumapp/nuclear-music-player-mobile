# contributing

small, reviewable changes only - one logical change per pull request. split anything that grows into a story. read README.md first; it covers the project and how it builds.

## commits

short lowercase summaries with a prefix: `fix:`, `feat:`, `docs:`, `tests:`, `chore:` - e.g. `fix: stop mini player overlap on small screens`

sign off every commit (`git commit -s` appends it): `Signed-off-by: Your Name <you@example.com>` - the developer's certificate of origin, your word that you may contribute it.

bug fixes name what they fix: `Fixes: #123` or `Closes: #123`

## before opening anything

- run checks/tests relevant to your change and paste output in the pull request
- CI must be green before review - a green run on your machine is the start, not the finish
- no personal data anywhere
- keep it mobile-first, fast, and light

## know your patch

know what every line does. if you can't explain it, don't send it.

basic linux/android dev basics expected: terminal, git, permissions, adb/android tooling. not an expert, but this app runs on other people's phones, so guessing isn't contributing.

reviewers here are people, not bots: expect to answer questions about your patch, and don't open one you can't back up. unattended drive-by or bot PRs get closed.

## ai / vibe-coded contributions

no AI-agent contributions from new contributors. no vibe-coded PRs. every patch must be written and understood by the contributor personally. if you can't explain your patch, don't send it.

## issues

use the bug report template with the diagnostics it asks for, minus anything personal. "it doesn't work" with no detail gets closed with a pointer back here.

behavior: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) (technical scope only, no politics, stay neutral).
