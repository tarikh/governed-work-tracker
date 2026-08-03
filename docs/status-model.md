# Status model

The Governed Work Tracker uses three state machines instead of one overloaded status field.

## 1. Work status

Work status describes the condition of the work itself. It does not grant approval or release authority.

| Status | Meaning |
| --- | --- |
| `proposed` | The item has been suggested but is not ready to begin. |
| `ready` | Scope, ownership, and acceptance criteria are sufficient to begin. |
| `in_progress` | Work is actively underway. |
| `in_review` | The result is ready for a named reviewer. |
| `blocked` | A dependency, decision, or approval prevents progress. |
| `complete` | The outcome and acceptance criteria are satisfied, with evidence. |
| `superseded` | A later item or decision has replaced this item; history is retained. |

A common path is:

```text
proposed → ready → in_progress → in_review → complete
                         ↓
                      blocked
```

Teams may return an item from `in_review` to `in_progress`. `superseded` can occur from any state when the replacement is identified.

## 2. Approval status

Approval status records whether an accountable human has authorized the consequential step. Discussion, silence, or technical completion is not approval.

| Status | Meaning |
| --- | --- |
| `not_required` | The team has explicitly determined that no approval gate applies. |
| `pending` | A named authority has not yet approved or rejected the item. |
| `approved` | The named authority approved the item and evidence is recorded. |
| `rejected` | The named authority rejected the item. |

If approval is required, the tracker requires an approval authority. An `approved` item also requires approval evidence.

## 3. Release status

Release status describes the delivery lifecycle. It is independent from whether implementation is finished.

| Status | Meaning |
| --- | --- |
| `not_applicable` | The item has no release or external-delivery step. |
| `not_ready` | A release environment exists, but the item has not passed its gates. |
| `ready` | The item has passed its gates and may be released by the named authority. |
| `released` | The result has been delivered or changed in the target environment. |
| `verified` | The released result has been checked and verification evidence is recorded. |
| `rolled_back` | The release was reversed to a known state. |

A common path is:

```text
not_ready → ready → released → verified
                          ↓
                     rolled_back
```

For production work, `ready`, `released`, and `verified` require a named release authority and a rollback plan. A release that requires human approval cannot become `ready`, `released`, or `verified` until approval is `approved`.

## Why the states stay separate

Consider a change that has been implemented in a preview environment:

```text
work_status:       in_review
approval_status:   pending
release_status:    not_ready
```

That is a healthy, legible condition. The implementation exists. A reviewer can inspect it. Nobody has implied that it is authorized for production.

After approval:

```text
work_status:       complete
approval_status:   approved
release_status:    ready
```

After release, before verification:

```text
work_status:       complete
approval_status:   approved
release_status:    released
```

Only after the live checks are recorded should the final state be:

```text
work_status:       complete
approval_status:   approved
release_status:    verified
```

The schema makes those distinctions inspectable by people, formulas, and software.
