-- Sanitized reference for Fabric Warehouse transformations.
-- Illustrative schema; not a production deployment script.

CREATE VIEW analytics.vw_capacity_operations AS

WITH combined AS (
    SELECT
        capacity_id,
        workspace_id,
        item_id,
        timepoint_utc,
        user_identity,
        'Interactive' AS utilization_type
    FROM warehouse.interactive_detail

    UNION ALL

    SELECT
        capacity_id,
        workspace_id,
        item_id,
        timepoint_utc,
        user_identity,
        'Background' AS utilization_type
    FROM warehouse.background_detail
),

normalized AS (
    SELECT *,
        CASE
            WHEN LEN(TRIM(user_identity)) = 73
                 AND SUBSTRING(TRIM(user_identity), 37, 1) = '@'
            THEN LEFT(TRIM(user_identity), 36)
            ELSE TRIM(user_identity)
        END AS normalized_user
    FROM combined
)

SELECT
    n.capacity_id,
    n.workspace_id,
    n.item_id,
    n.timepoint_utc,
    m.timepoint_user_key,
    n.utilization_type,
    CAST(n.timepoint_utc AS DATE) AS activity_date,
    DATEPART(HOUR, n.timepoint_utc) AS activity_hour,
    DATENAME(WEEKDAY, n.timepoint_utc) AS activity_day,
    (DATEPART(HOUR, n.timepoint_utc) / 3) * 3
        AS hour_bucket_start
FROM normalized n
LEFT JOIN warehouse.user_key_mapping m
    ON n.normalized_user = m.mapping_value;
