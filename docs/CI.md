# Continuous integration checks

The same checks run in this order:

```bash
npm ci
npm run format:check
npm run build
npm run test:coverage
npx playwright install --with-deps chromium
npm run test:e2e
```

`playwright-report/` and `coverage/` are the artifacts worth keeping for a review.

## GitHub Actions

A ready-to-use workflow is kept here instead of in `.github/workflows/` because the GitHub App connection used to push this branch does not have permission to create workflow files. To enable it, add `.github/workflows/ci.yml` with the content below and push from an account with workflow permission:

```yaml
name: Check Encore
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
      - run: npm ci
      - run: npm run format:check
      - run: npm run build
      - run: npm run test:coverage
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: test-reports
          path: |
            coverage/
            playwright-report/
          retention-days: 7
```

The workflow has **not** been executed on GitHub from this workspace. The commands themselves were run locally with the results recorded in the [test report](TEST_REPORT.md).
