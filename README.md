# Governed Work Tracker

An open schema and team tracker for AI-assisted work across implementation, human approval, release, and verification.

> Built is not reviewed. Reviewed is not approved. Approved is not released. Released is not verified.

Most project trackers collapse all of those conditions into one `Status` column. This project keeps them separate so a team can move quickly without losing authority, release discipline, or proof of completion.

## Start with the team tracker

Download [`templates/governed-work-tracker.xlsx`](templates/governed-work-tracker.xlsx) and upload it to Google Drive. Open it with Google Sheets, then choose **File → Save as Google Sheets** to create a native, shareable tracker.

The workbook includes:

- a ready-to-use tracker with filters and frozen identifiers;
- dropdowns for every controlled status;
- separate work, approval, and release states;
- automatic health checks for unsafe or incomplete combinations;
- space for owners, reviewers, authority, dependencies, acceptance criteria, evidence, rollback, and verification;
- an `About` tab for team orientation and a `Schema` tab for the field definitions.

For a blank lightweight import, use [`templates/governed-work-tracker.csv`](templates/governed-work-tracker.csv). A filled fictional example is available in [CSV](examples/storefront-launch.csv) and [JSON](examples/storefront-launch.json).

## The status model

The tracker represents three related but independent questions:

| State | Question | Typical values |
| --- | --- | --- |
| Work | What is happening to the work itself? | `proposed`, `ready`, `in_progress`, `in_review`, `blocked`, `complete` |
| Approval | Has the accountable human authorized it? | `not_required`, `pending`, `approved`, `rejected` |
| Release | Where is the result in the delivery lifecycle? | `not_applicable`, `not_ready`, `ready`, `released`, `verified`, `rolled_back` |

This separation makes previously ambiguous states expressible. A change can be implemented and `in_review`, still have `pending` approval, and remain `not_ready` for production. That is not one status. It is three facts.

See [the full status model](docs/status-model.md).

## Validate a tracker

The repository includes a zero-dependency validator for JSON and Google Sheets–exported CSV files. Node.js 20 or later is required.

```bash
node bin/validate.mjs examples/storefront-launch.json
node bin/validate.mjs examples/storefront-launch.csv
```

Or use the package scripts:

```bash
npm install
npm run validate:csv
```

The validator catches conditions such as:

```text
✗ W-017 · approval.authority: Approval is required but no approval authority is named.
✗ W-017 · release.status: Release status ready requires approved human approval.
✗ W-017 · release.rollback_plan: Production readiness requires a rollback plan.
✗ W-017 · release.verification_evidence: Verified work needs verification evidence.
```

Run the complete project check with:

```bash
npm run check
```

## Use the JSON Schema

The canonical schemas use JSON Schema Draft 2020-12:

- [`schema/tracker.schema.json`](schema/tracker.schema.json) validates a complete tracker.
- [`schema/work-item.schema.json`](schema/work-item.schema.json) validates one work item.

JSON uses nested `approval` and `release` objects. The CSV and workbook projections flatten those fields into team-readable columns such as `Approval status`, `Release status`, and `Rollback plan`. List values in CSV use ` | ` as the separator.

## What the schema governs

Version 0.1 deliberately covers only the delivery boundary:

- implementation;
- review;
- human approval;
- release authority;
- rollback readiness;
- post-release verification.

It does not prescribe how a team should frame an engagement, run discovery, register sources, form findings, make recommendations, or manage a complete consulting project.

## Why this exists

This tracker schema was developed from Superculture's work with OUI THE PEOPLE, where a beauty founder directed 110 small, reviewable production changes through Codex while Superculture maintained strategy, technical review, and release authority.

[Read the free 22-page case study](https://store.getsuperculture.com/l/otp-case-study)

The tracker covers implementation, review, approval, release, and verification. For the complete consulting workflow—including project framing, discovery, evidence, findings, decisions, recommendations, implementation, prompts, and quality review—see the [Superculture Codex Consulting Engagement System](https://store.getsuperculture.com/l/codex-consulting-engagement-system).

## License

MIT. See [LICENSE](LICENSE).
