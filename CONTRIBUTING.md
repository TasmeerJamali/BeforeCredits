# Contributing to BeforeCredits

If a post gets covered by mistake, open an issue with the site, browser, extension version and a short example of the caption that triggered it. A made-up caption that reproduces the problem is ideal. Crop usernames, private chats and account details out of screenshots.

## Send a change

1. Fork this repository and create a branch from `main`.
2. Make the change and test it. For a filter change, try a matching post **and** an ordinary post on the same page. A cover must leave search fields and message composers usable.
3. Open a pull request. Describe what someone using the app will see and which tests you ran. For a layout change, include a cropped screenshot or a short recording if you have one.

Run the basic checks from the repository root:

```sh
node --test tests/matcher.test.cjs tests/policy.test.cjs
```

[VERIFICATION.md](VERIFICATION.md) explains the browser, Android and Windows tests. Keep the filter local. A change that needs a network request, new browser permission or access to other apps’ content should explain the need before someone installs it.

## Review and merge

Anyone can open a pull request or leave feedback. Changes to `main` go through a pull request and the `Browser checks` job. A code owner reviews the current changes before a maintainer merges them. New commits dismiss stale approvals. An author cannot approve their own pull request.

The owner list lives in [.github/CODEOWNERS](.github/CODEOWNERS). To add a maintainer, the repository owner grants them write access in GitHub and an existing owner approves the change to that file. Public contributors do not need write access to send a patch.
