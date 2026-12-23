# Portfolio Star Schema

Required model shape for capacity utilization and adoption reporting. Names are role names. Instance identifiers, tenant values, and environment-specific object names are omitted.

`TimepointInteractive` is the single combined utilization fact. It is not split into separate interactive and background facts. Its source view unions interactive detail and background detail, then resolves a user surrogate key. Report pages read this one fact for consumption, operations, items, and users.

## Required tables

| Table | Role | Grain | Key |
|---|---|---|---|
| `TimepointInteractive` | Combined fact | One row per operation detail after the interactive/background union | No declared key. `Operation Id` is a candidate identifier, not a verified unique key |
| `Capacities` | Dimension | One row per capacity | `Capacity Id` is the apparent identity. Uniqueness is not declared |
| `Workspaces` | Dimension | One row per workspace | `Workspace Id` is the apparent identity. Uniqueness is not declared |
| `Items` | Dimension | One current row per item | `Item Id` is the apparent identity. Uniqueness is not declared |
| `TimepointUsers` | Dimension | One row per resolved timepoint user | `TimepointUserKey` is the surrogate used by the fact relationship. Uniqueness is not declared |
| `WorkspaceUsers` | Bridge | One row per workspace and principal identity after membership shaping | No declared key. Carries workspace, principal, user principal name, role, and source |
| `Calendar` | Date dimension | One row per calendar date | `Date` is the relationship target |
| `X Days Parameter` | Filter parameter | One row per supported lookback value | `X Days Parameter` is the relationship target |
| `X Days Date Bridge` | Date-window bridge | One row per lookback value and bridge date | No declared key. Relates to the parameter and to `Calendar` |
| `_Measures` | Measure container | Not a fact or dimension | No key. Holds consumption, comparison, status, and selection measures |

Keys above are inferred from relationship endpoints and column roles. The model definition does not declare primary keys, foreign keys, or uniqueness constraints. Do not treat candidate keys as verified constraints.

## Relationships and filter direction

Cardinality is not set explicitly. The many-to-one direction below is inferred from the fact or bridge column pointing at the dimension column. Filter direction is explicit only where marked bidirectional. Every other relationship uses the default single direction, from the dimension toward the fact or bridge.

| From | To | Inferred cardinality | Filter direction |
|---|---|---|---|
| `TimepointInteractive.Item` | `Items.Item Id` | Many to one | Single, dimension to fact |
| `Items.Workspace Id` | `Workspaces.Workspace Id` | Many to one | Single, workspace to items |
| `Workspaces.Capacity Id` | `Capacities.Capacity Id` | Many to one | Single, capacity to workspaces |
| `TimepointInteractive.Date Key` | `Calendar.Date` | Many to one | Single, calendar to fact |
| `TimepointInteractive.TimepointUserKey` | `TimepointUsers.TimepointUserKey` | Many to one | Single, user to fact |
| `WorkspaceUsers.Workspace Id` | `Workspaces.Workspace Id` | Many to one | Bidirectional |
| `X Days Date Bridge.Bridge Date` | `Calendar.Date` | Many to one | Bidirectional |
| `X Days Date Bridge.X Days Parameter` | `X Days Parameter.X Days Parameter` | Many to one | Single, parameter to bridge |

There is no physical relationship from `WorkspaceUsers` to `TimepointUsers` or `TimepointInteractive` on user principal name. User selection is applied in measures by mapping the principal name to `TimepointUsers.User`, then following `TimepointUserKey` to the fact.

Generated local date relationships are not part of this portfolio schema.

## Filter paths used by the report

Workspace and capacity filters follow `Capacities` to `Workspaces` to `Items` to `TimepointInteractive`. The bidirectional workspace-user relationship lets a workspace selection and its membership rows filter each other.

Date and lookback filters use `Calendar`, `X Days Parameter`, and `X Days Date Bridge`. Comparison measures shift the selected calendar dates by the selected lookback, clear the current date and bridge filters, and reapply the shifted dates. The lookback default is seven days when no parameter is selected.

Adoption and consumption visuals group the combined fact by workspace name, item name, workload category, utilization type, operation, user, calendar attributes, and hour group. Those attributes must remain on the tables above. They are not separate facts.

The report also applies a report-level exclusion of a small set of platform monitoring items. That exclusion is a report filter, not a schema relationship.
