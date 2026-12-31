# Branch rulesets

`protect-main-and-release.json` is the ruleset that protects `main` and the
`release/*` branches:

- blocks branch deletion and force pushes;
- requires a pull request to merge changes (with no required approvals, so a
  solo maintainer can work);
- requires the `Client` and `Server` checks, the result jobs that always report
  (`client.yml` and `server.yml`).

It does not require linear history because pull requests are merged with merge
commits.

## Apply it

You need a token with **Administration: read and write** permission on the
repository; the Actions `GITHUB_TOKEN` cannot manage rulesets.

```sh
GH_TOKEN=... .github/scripts/apply_rulesets.sh
```

The script detects the repository from `origin` (or receives `owner/repo` as an
argument) and creates or updates the ruleset by name.
