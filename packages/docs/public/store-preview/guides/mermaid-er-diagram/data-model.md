# Webhook Delivery Data Model

This document tracks the core webhook tables as code. Edit the Mermaid block below in the same pull request as any migration so schema docs stay in sync.

```mermaid
erDiagram
    WORKSPACE ||--o{ WEBHOOK_ENDPOINT : "registers"
    WEBHOOK_ENDPOINT ||--o{ DELIVERY_ATTEMPT : "logs"

    WORKSPACE {
        uuid id PK
        string slug UK "URL-safe identifier"
        timestamp created_at
    }

    WEBHOOK_ENDPOINT {
        uuid id PK
        uuid workspace_id FK
        string target_url
        boolean active
    }

    DELIVERY_ATTEMPT {
        uuid id PK
        uuid endpoint_id FK
        int status_code "HTTP response code"
        timestamp attempted_at
    }
```

## Relationship Notes

- One `WORKSPACE` can register zero or more `WEBHOOK_ENDPOINT` rows (`||--o{`).
- One `WEBHOOK_ENDPOINT` logs zero or more `DELIVERY_ATTEMPT` rows (`||--o{`).
- `slug` carries a `UK` constraint so workspace routes stay unique.
