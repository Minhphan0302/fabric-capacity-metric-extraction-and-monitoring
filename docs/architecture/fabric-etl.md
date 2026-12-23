# Fabric Capacity Monitoring — extraction and data engineering

This portfolio documents the original Microsoft Fabric data engineering design and adds a separate, public analytics demonstration. The original workflow extracts operational metrics, lands and stages data in Fabric, and maintains Warehouse detail tables before serving a semantic model. The portfolio does **not** replace that ingestion workflow with a JSON file.

The implementation patterns below are based on inspected extraction, metadata extraction, Entra group synchronization and incremental refresh notebook source, plus the inspected semantic model lineage. Object and environment identifiers have been generalized. This is architecture documentation, not a claim that the public repository deploys or executes the private production pipeline.

## End-to-end lineage

```mermaid
flowchart TD
    subgraph F["Original Fabric data engineering workflow"]
        P["Fabric pipeline / notebook orchestration"]
        CM["Capacity Metrics semantic model"]
        DAX["DAX via XMLA / Python extraction"]
        RAW["Raw extracted result sets"]
        N["Normalize columns, derive dates, deduplicate timepoint rows, type to target schema"]
        L["OneLake Lakehouse landing: Parquet"]
        C{"Load path"}
        S["Fabric Warehouse staging tables"]
        R["Validate staging; transactional DELETE + INSERT"]
        A["Validated non-overlapping backfill: direct COPY"]
        T["Warehouse detail tables: Interactive + Background"]
        D["Capacity, workspace, item and timepoint-user dimensions"]
        W["Workspace membership source"]
        G["Microsoft Graph: group and member enrichment"]
        GS["Warehouse access staging and membership history"]
        V["Reporting SQL views: UNION ALL and user-key resolution"]
        CT["Control and tracking: watermarks, run status, retry / resume"]
        P -.-> DAX
        CM --> DAX --> RAW --> N --> L --> C
        C -->|Regular load or replay / overlap| S --> R --> T
        C -->|Eligible fresh backfill only| A --> T
        A -.->|Overlap or recoverable failure| S
        L -->|Metadata extraction path| S
        R -->|Metadata / dimensions| D
        W --> G --> GS
        T --> V
        D --> V
        GS --> V
        CT -.->|Extraction boundaries and replay| DAX
        L -.->|Durable backfill files and state| CT
        T -.->|Successful committed load| CT
        V --> SM["Original Import semantic model: full dimension refresh and daily fact partitions"]
    end
    subgraph DEMO["Public portfolio extension — local, synthetic, no live connection"]
        GEN["Deterministic Python synthetic data generator"]
        JS["Synthetic fact and dimension JSON"]
        STAR["Star-schema-inspired analytical model and filter engine"]
        MEAS["DAX-equivalent TypeScript measures"]
        UI["React + TypeScript interactive report"]
        GEN --> JS --> STAR --> MEAS --> UI
    end
    V -.->|Schema and business logic reference only; no data transfer| STAR
    SM -.->|Measure and report behavior reference only| MEAS
```

The pipeline node denotes orchestration around the notebooks. Exact pipeline activity dependencies, schedule and failure conditions should be verified against the exported pipeline definition before publishing a detailed orchestration diagram.

## 1. Extraction and raw landing

The source is the Fabric Capacity Metrics semantic model. Python notebooks execute DAX via XMLA/ADOMD and retrieve the Interactive and Background operation detail streams separately. Extraction uses bounded timepoint windows and batches rather than querying the entire historical detail set repeatedly.

Raw DAX result sets are normalized in the notebook. For timepoint detail, the notebook derives the date key from the queried timepoint, applies configured merge-key deduplication where required, adds load metadata and aligns columns and data types with the target Warehouse schema. PyArrow creates Parquet files, which are uploaded to a Lakehouse landing directory in OneLake.

Here **raw** means the extracted results before normalization; the persisted landing files are typed, load-ready Parquet. The inspected code does not establish a separate immutable, unmodified raw table or a separate raw JSON archive. Do not claim one exists.

Operational metadata extraction uses the same Parquet-to-staging pattern. Its control configuration selects table ownership, query pattern, load strategy, watermark and execution order.

## 2. Warehouse staging and target load

Staging is an actual intermediate Warehouse layer, not the final analytical model. Regular extraction uses staging tables associated with each target; the backfill notebook maintains separate staging tables to avoid sharing the regular run's staging state.

The standard load pattern is:

1. Verify the destination and expected schema.
2. Truncate the appropriate transient staging table.
3. Use Warehouse `COPY INTO` to load typed Parquet from OneLake into staging.
4. Validate loaded data, including row counts and configured keys where applicable.
5. Replace the target rows inside a transaction using `DELETE` followed by `INSERT ... SELECT` from staging.
6. Record completion only after the target load succeeds.

For regular delta loads, replacement bounds derive from the actual staged watermark range and capacity where applicable. Full-replace loads replace the relevant target contents. An empty extract must not accidentally delete existing data. Backfill staging recovery uses configured merge keys and a bounded capacity/timepoint scope where valid, with target-load validation.

The following is a conceptual representation of the staged load, **not executable production SQL**. Names and predicates are intentionally placeholders rather than invented keys:

```sql
-- 1. Reset transient staging and bulk-load the extracted Parquet.
TRUNCATE TABLE <staging_table>;
COPY INTO <staging_table> (<expected_columns>)
FROM '<authorized_landing_parquet>'
WITH (FILE_TYPE = 'PARQUET');

-- 2. Validate counts, expected schema and load scope before target changes.
-- 3. Replace only the rows covered by the validated staged data.
BEGIN TRANSACTION;
DELETE FROM <target_table> WHERE <configured_replacement_predicate>;
INSERT INTO <target_table> (<expected_columns>)
SELECT <expected_columns> FROM <staging_table>;
COMMIT TRANSACTION;
-- 4. Record success / advance the appropriate checkpoint after commit.
```

### Backfill optimization (not a replacement for staging)

The inspected backfill code also supports a direct COPY fast path for eligible fresh consolidated files. It checks merge-key uniqueness in the file, single-capacity/timepoint validity and absence of overlapping target rows. When the direct-load eligibility check fails, overlap exists or a recoverable SQL error occurs, loading falls back to the idempotent staging/replacement route. Direct append is not blindly retried.

Backfill Parquet files are retained for replay. Regular extraction can remove successful landing files depending on configuration. This distinction is important: neither a permanent raw archive nor an always-direct load describes the implementation accurately.

## 3. Reliability and operational control

| Mechanism | Purpose |
| --- | --- |
| Control-driven watermark and lookback | Bound incremental extraction and re-read an overlapping period when configured |
| Separate backfill tracking | Track timepoint-level progress, attempts, Parquet references and load state independently of regular ingestion watermarks |
| Retry scheduler and circuit breaker | Pace source requests, retry transient errors and limit repeated failing work |
| Durable landed files | Reuse successful backfill extracts rather than requerying the source |
| Scoped target replacement | Support reprocessing without intentionally duplicating existing target data |
| Reconciliation and success gating | Check staged/target rows and distinguish extracted from loaded work before marking completion |
| User dimension maintenance | Collect timepoint users and maintain the user dimension before fact load in the backfill workflow |

The regular extraction watermark records ingestion progress; backfill task tracking is a separate mechanism. Semantic model refresh state is a third concern and should not be confused with either.

## 4. Curated Warehouse and original reporting layer

The Warehouse retains separate Interactive and Background detail tables. SQL reporting views combine both streams using `UNION ALL`, resolve the timepoint-user surrogate identity and expose the columns needed for the semantic model. The reporting model names the combined fact `TimepointInteractive`; that name does not mean it excludes Background activity.

Capacity, workspace and item metadata, timepoint users, and workspace membership support filtering and adoption analysis. In the inspected Entra synchronization notebook, group and member data from Microsoft Graph are staged in Warehouse tables and reconciled into group and membership history. Workspace access enrichment is distinct from the capacity timepoint extract.

The original semantic model imports the reporting views. The incremental refresh notebook plans date partitions using Warehouse availability and completed ingestion watermarks, validates partition sources, and supports full refresh of dimension tables plus targeted daily fact refresh. Refresh is downstream of ingestion, not part of raw extraction.

## 5. Portfolio extension

The public demo adds a [star-schema-inspired analytical model](../model/star-schema.md) based on the verified reporting lineage. It uses the combined operation fact, dimensions, membership and date-window bridges, relationship-aware filters, and TypeScript equivalents of report measures.

There is no live Fabric dependency for the public UI:

- `scripts/generate_data.py` generates fictional fact and dimension records.
- `data/synthetic/` contains the local analytical dataset.
- `frontend/src/data/` implements loading, filter propagation and measure calculations.
- The React frontend presents interactive capacity and user adoption reports.

Synthetic JSON represents the *analytical output shape*; it is not the actual OneLake landing payload or Warehouse staging result. The public generator is not a Fabric extraction notebook and does not demonstrate a deployed pipeline.

## Publication checklist

- [ ] Link this architecture from the root README, alongside the star schema and live demo.
- [ ] Verify exact orchestrator dependencies, workspace access extraction and SQL view lineage against the local private pipeline/SQL documentation before adding more detailed public claims.
- [ ] Include sanitized, clearly labeled reference extraction/staged-load examples if publication is authorized; no private production notebooks or credentials.
- [ ] Explain the actual load/recovery logic and show the raw → landing → staging → detail → semantic view progression.
- [ ] Validate frontend measures against the synthetic dataset and distinguish public demo behavior from production behavior.
- [ ] Confirm `private/`, organizational data, production endpoints, IDs, access tokens, original PBIX/TMDL exports, notebook outputs and original report screenshots are excluded from Git commits. Publish only reviewed documentation, synthetic data and sanitized examples.
