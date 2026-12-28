# Microsoft Fabric Capacity Monitoring

**Microsoft Fabric & Power BI | Data Engineering and Operational Analytics Case Study**

An end-to-end data engineering and analytics portfolio based on Microsoft Fabric capacity monitoring, featuring incremental extraction, resilient Warehouse loading, semantic modeling, and an interactive React analytics dashboard.

![Microsoft Fabric](https://img.shields.io/badge/Microsoft-Fabric-117865)
![Python](https://img.shields.io/badge/Python-Data_Engineering-3776AB)
![SQL](https://img.shields.io/badge/SQL-Warehouse-CC2927)
![DAX](https://img.shields.io/badge/DAX-Analytics-F2C811)
![React](https://img.shields.io/badge/React-Frontend-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-Analytics_Engine-3178C6)
![Data](https://img.shields.io/badge/Data-Synthetic-0D9488)
![Validation](https://img.shields.io/badge/Validation-99_Passed-238636)

**5,000 Synthetic Operation Records · 15 Workspaces · 100 Users · 99 Measure Validation Checks**

## Project Overview

This project addresses the challenge of monitoring Microsoft Fabric capacity utilization, workload consumption, workspace adoption, and user activity across an enterprise analytics environment.

It documents the original Fabric data engineering architecture and provides a standalone, interactive analytics demonstration using synthetic data.

### Key Objectives

- Monitor capacity utilization and consumption trends.
- Analyze workspace, item, and user adoption.
- Support incremental extraction and historical backfill.
- Ensure reliable, idempotent Warehouse loading.
- Translate semantic model calculations into an interactive web application.

## Live Demo

[![Live Demo](https://img.shields.io/badge/Live_Demo-View_Dashboard-008272?style=for-the-badge)](https://minhphan0302.github.io/fabric-capacity-metric-extraction-and-monitoring/)

## ✨ Key Features

| Capability | Description |
| --- | --- |
| 📥 Incremental Extraction | DAX/XMLA extraction with timepoint tracking and historical backfill |
| 🗄️ Resilient Warehouse Loading | Typed Parquet, staging, transactional replacement and safe replay |
| 🔗 Semantic Modeling | Star-schema-inspired design and normalized operation records |
| 📊 Capacity Analytics | Capacity utilization, workload consumption and period comparisons |
| 👥 Adoption Analytics | Workspace, item and user activity analysis |
| 🧪 Measure Validation | Independent reference calculations across synthetic filter contexts |

## 📌 Project at a Glance

| Entity | Records |
| --- | ---: |
| Capacities | 3 |
| Workspaces | 15 |
| Items | 50 |
| Users | 100 |
| Operation records | 5,000 |
| Calendar days | 28 |

All analytical records are fictional and generated locally.

## 📸 Dashboard Preview

### 01. Home

Monitoring overview and report navigation.

[![Dashboard Home](docs/assets/dashboard-home.png)](docs/assets/dashboard-home.png)

### 02. Workspace Adoption

Capacity utilization, workspace consumption, workload analysis and operation details.

[![Workspace Adoption](docs/assets/workspace-adoption.png)](docs/assets/workspace-adoption.png)

### 03. User Adoption

Active users, activity trends, workspace and item rankings, scatter analysis and activity heatmaps.

[![User Adoption](docs/assets/user-adoption.png)](docs/assets/user-adoption.png)

## 🌐 Interactive Demo

[Launch the interactive dashboard](https://minhphan0302.github.io/fabric-capacity-metric-extraction-and-monitoring/)

| Page | Description |
| --- | --- |
| Home | Monitoring overview and report navigation |
| Workspace Adoption | Capacity utilization, workspace consumption, workload analysis, and operation details |
| User Adoption | Active users, activity trends, workspace and item rankings, scatter analysis, and activity heatmaps |

The dashboard supports interactive filtering and relationship-aware measure calculations.

### Suggested Walkthrough

1. Start at Home and navigate to Workspace Adoption.
2. Explore capacity consumption and workload trends using the available filters.
3. Open User Adoption to examine activity trends and entity rankings.
4. Change filter selections to explore relationship-aware calculations.

### Run Locally

Prerequisites: Python 3, Node.js, and npm.

```bash
python3 scripts/generate_data.py
cd frontend
npm install
npm run dev
```

Create a production build from the frontend directory:

```bash
npm run build
```

## 🏗️ Solution Architecture

```mermaid
graph TD
    subgraph FABRIC [Microsoft Fabric Reference Architecture]
        A[Capacity Metrics Semantic Model]
        B[Python DAX XMLA Extraction]
        C[Raw Query Results]
        D[Normalization and Schema Validation]
        E[OneLake Parquet Landing]
        F[Warehouse Staging]
        G[Warehouse Detail Tables]
        H[SQL Transformations and Views]
        I[Power BI Semantic Model]
        J[Tracking Retry and Watermark]

        A --> B
        B --> C
        C --> D
        D --> E
        E --> F
        F --> G
        E -->|Validated fresh backfill| G
        G --> H
        H --> I
        J -.-> B
        G -.-> J
    end

    subgraph DEMO [Public Analytics Demonstration]
        K[Python Synthetic Data Generator]
        L[Synthetic Fact and Dimension Data]
        M[Relationship-aware Filter Engine]
        N[TypeScript Measure Engine]
        O[React Analytics Dashboard]

        K --> L
        L --> M
        M --> N
        N --> O
    end

    H -.->|Schema reference| L
    I -.->|Measure logic reference| N

    classDef fabric fill:#075985,stroke:#38bdf8,color:#fff
    classDef demo fill:#065f46,stroke:#34d399,color:#fff
    classDef control fill:#92400e,stroke:#fbbf24,color:#fff

    class A,B,C,D,E,F,G,H,I fabric
    class K,L,M,N,O demo
    class J control
```

The public demonstration is independent of the original Fabric environment. No production data is transferred into the application.

Detailed architecture: [Fabric Extraction and Data Engineering](docs/architecture/fabric-etl.md).

## 📥 Data Engineering

### Extraction

- DAX queries against the Capacity Metrics semantic model.
- Separate Interactive and Background operation streams.
- Timepoint-based extraction at 30-second intervals.
- 2,880 timepoints per stream for a complete UTC day.
- Batch-oriented extraction and historical backfill.

### Raw Data and OneLake Landing

- Normalize extracted result sets.
- Align data types with the Warehouse target schema.
- Apply configured merge-key deduplication.
- Generate typed Parquet files.
- Retain successful backfill files for recovery and replay.

### Warehouse Loading

The standard loading strategy uses Warehouse staging:

1. Truncate the transient staging table.
2. Bulk-load Parquet using COPY INTO.
3. Validate row counts and merge-key uniqueness.
4. Replace matching target records transactionally.
5. Record successful load completion.

Eligible fresh backfill files can use a direct COPY optimization. Overlapping data or recoverable uncertain commits fall back to staging-based replacement.

### Reliability and Recovery

| Pattern | Purpose |
| --- | --- |
| Incremental watermark | Control extraction boundaries |
| Timepoint tracking | Record extraction and load progress |
| Retry and circuit breaker | Manage transient source failures |
| Durable Parquet | Avoid unnecessary repeated source queries |
| Idempotent loading | Support safe replay |
| Completion gating | Prevent premature watermark advancement |

Both operation streams must be fully loaded before advancing the daily backfill watermark.

## 🔗 Data Modeling

The analytical model follows a star-schema-inspired design based on the original reporting lineage.

Core entities include:

- Combined operation fact
- Capacity dimension
- Workspace dimension
- Item dimension
- User dimension
- Calendar dimension
- Workspace membership
- Date-window parameters and bridge

Interactive and Background operation records are combined using SQL UNION ALL, with normalized user identity mapping and derived analytical attributes.

See [Star Schema Documentation](docs/model/star-schema.md).

## 📊 Analytics Engine

The frontend implements analytical calculations in TypeScript based on the original DAX measure logic.

Features include:

- Relationship-aware filtering
- Distinct entity counts
- Capacity consumption calculations
- Current and previous period comparisons
- Workspace and user adoption analysis
- Interactive charts and detail tables

Metrics are calculated from synthetic records rather than hardcoded dashboard values.

## 📚 Technical Documentation

| Resource | Description |
| --- | --- |
| [Fabric Extraction and Data Engineering](docs/architecture/fabric-etl.md) | Reference ETL architecture |
| [Star Schema Documentation](docs/model/star-schema.md) | Analytical model design |
| [Extraction and recovery](etl/extraction.py) | Sanitized extraction patterns |
| [Incremental loading](etl/incremental_load.py) | Sanitized loading patterns |
| [Warehouse transformations](sql/warehouse_transformations.sql) | Sanitized SQL examples |

These examples illustrate selected engineering patterns. They are not standalone production deployment scripts.

### Repository Structure

```text
.
├── data/
│   └── synthetic/
├── docs/
│   ├── assets/
│   ├── architecture/
│   │   └── fabric-etl.md
│   └── model/
│       └── star-schema.md
├── etl/
│   ├── extraction.py
│   └── incremental_load.py
├── sql/
│   └── warehouse_transformations.sql
├── scripts/
│   ├── generate_data.py
│   └── validate_measures.mjs
├── frontend/
│   └── src/
│       ├── analytics/
│       ├── components/
│       ├── data/
│       └── pages/
└── README.md
```

## 🧪 Testing & Validation

The implemented measure validation suite compares TypeScript calculations against independent reference calculations across multiple synthetic filter contexts.

| Validation | Result |
| --- | --- |
| Measures per context | 11 |
| Filter contexts | 9 |
| Passed | 99 |
| Failed | 0 |

This validates the implemented test cases, not complete equivalence with the production DAX engine.

Run the validation suite from the repository root:

```bash
node scripts/validate_measures.mjs
```

## 🛠️ Technology Stack

| Layer | Technologies |
| --- | --- |
| Source and orchestration | Microsoft Fabric, Fabric Pipelines |
| Extraction | Python, DAX, XMLA |
| Storage | OneLake, Parquet |
| Data Warehouse | Fabric Warehouse, T-SQL |
| Semantic modeling | Power BI, DAX |
| Analytics engine | TypeScript |
| Frontend | React, Vite |
| Visualization | Apache ECharts |
| Interactive tables | TanStack Table |
| Deployment | GitHub Pages |

## 🛡️ Data Privacy & Limitations

This repository is designed as a public portfolio demonstration.

- All public analytical data is synthetic.
- Production identifiers and credentials are excluded.
- Original notebooks, semantic model exports, and internal reports are not included in the public implementation.
- ETL and SQL examples are simplified, sanitized references.
- The public dashboard does not require a live Fabric connection.

## 👨‍💻 Author

**Minh Phan**

Business Intelligence · Data Analytics · Data Engineering · Data Modeling · Operational Analytics

Microsoft Fabric · Power BI · SQL · Python · DAX · TypeScript · React

[GitHub Profile](https://github.com/Minhphan0302)
