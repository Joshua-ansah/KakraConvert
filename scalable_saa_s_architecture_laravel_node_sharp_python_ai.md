# Scalable SaaS Architecture: Laravel + Node (Sharp) + Python (AI)

Below is a practical, production-ready architecture you can implement and scale. It includes component layout, request flows, data models, queues, observability, and a deploy plan. Copy/paste pieces as you build.

---

## 1) High-Level Diagram (ASCII)

```
                   +---------------------------+
                   |        Users / API        |
                   | (Web, Mobile, Plugins)    |
                   +------------+--------------+
                                |
                                v  HTTPS
+-------------------------------+-------------------------------+
|                        Laravel App (PHP)                      |
|  - Next.js/Blade UI  - Auth (Sanctum)  - Billing (Cashier)   |
|  - Plans & Quotas    - API Gateway      - Webhooks           |
|  - Job Orchestrator  - Admin Panel      - Audit Logs         |
+-----------+-------------------+-------------------+----------+
            |                   |                   |
            | HTTP (internal)   | gRPC/Webhooks     | Queue (Redis/SQS)
            v                   v                   v
   +--------+-----+      +------+---------+      +--+------------------+
   |  Media API   |      |  AI Service    |      |   Queue/Broker     |
   |  Node.js     |      |  Python (FastAPI)|    | (Redis/SQS/Rabbit) |
   |  Sharp/WebP  |      |  BG Removal,    |      +--+-----------------+
   |  AVIF/Exif   |      |  Upscale, Crop  |         |
   +--------+-----+      +--------+--------+         |
            |                       |                 | Workers pull jobs
            v                       v                 v
   +--------+------------------------+----------------+--------+
   |                     Storage / CDN (S3/Wasabi + CF)        |
   |  - Originals bucket  - Processed bucket  - Signed URLs    |
   +----------------------+-------------------+-----------------+
            |
            v
   +--------+------------------+
   |   Database (Postgres)     |
   |  Users/Plans/Usage/Jobs   |
   +---------------------------+
```

---

## 2) Component Responsibilities

### Laravel (Core SaaS)
- Auth (Sanctum) & multi-tenant orgs
- Billing: Stripe via Cashier (subscriptions, metered billing)
- Plans/Quotas/Rate limiting (per-user, per-team)
- API keys (scoped) + Usage tracking
- Job Orchestration: create jobs, enqueue tasks, expose status
- Webhooks: notify users on completion
- Admin dashboard: metrics, user support, refunds, feature flags

### Node Media API (Sharp)
- Endpoints for: convert (→WebP/AVIF/JPEG), resize, compress, strip metadata, watermark
- Streaming uploads/downloads; memory-safe chunking
- Deterministic file keys based on hash + params
- Expose health & metrics (Prometheus)

### Python AI Service (FastAPI)
- Background removal, super-resolution, denoise, smart crop, content tagging (alt-text)
- Model management (ONNX/TensorRT where possible)
- GPU-aware workers (use device queue labels)

### Storage & CDN
- S3/Wasabi buckets: `originals/` and `processed/`
- CloudFront/Cloudflare for CDN; signed URLs for private assets

### Queue/Broker
- Start with Redis for simplicity; move to SQS/RabbitMQ when scaling
- Separate queues: `media_default`, `media_high`, `ai_default`, `ai_gpu`

---

## 3) Request & Processing Flows

### A) Synchronous API (small jobs)
1) Client → Laravel `/api/convert` (auth via API key)
2) Laravel validates plan/quotas → forwards to Node `/convert` with signed URL of source
3) Node streams source from S3 (or direct upload), processes via Sharp
4) Node stores output to `processed/` → returns JSON with URL
5) Laravel records usage/metrics → returns response

### B) Asynchronous (recommended for bulk)
1) Client uploads originals directly to S3 via Laravel pre-signed POST
2) Client → Laravel `/api/jobs` with desired transforms
3) Laravel creates Job + Tasks, enqueues messages to `media_*` or `ai_*`
4) Node/Python workers consume, process, upload results, emit progress events
5) Laravel updates job status; optional webhook to client

---

## 4) Data Model (Postgres)

**users**: id, name, email, password_hash, timezone, created_at

**teams** (optional): id, owner_id, name, created_at

**api_keys**: id, user_id, token_hash, scopes[], last_used_at, revoked_at

**plans**: id, name, monthly_price, limits_json (images/month, max_size_mb, ai_credits)

**subscriptions**: id, user_id, plan_id, status, stripe_sub_id, current_period_end

**usage_counters**: id, user_id, period, images_processed, ai_credits_used

**jobs**: id, user_id, type(enum: convert|resize|ai_bg|ai_upscale|batch), status(enum:queued|running|done|failed|partial), source_manifest(json), result_manifest(json), progress_pct, created_at, updated_at

**tasks**: id, job_id, op(enum), params(json), status, started_at, finished_at, error

**assets**: id, user_id, original_key, processed_key, checksum, width, height, mime, bytes, meta(json)

**webhooks**: id, user_id, url, secret, events[]

**audit_logs**: id, user_id, action, ip, ua, meta(json), created_at

---

## 5) Public API Sketch (Laravel → Gateway)

```
POST   /v1/uploads/sign               # get pre-signed POST to S3
POST   /v1/jobs                        # create batch job
GET    /v1/jobs/{id}                   # get job status & results
POST   /v1/convert                     # small sync conversion
POST   /v1/webhooks/test               # fire a test webhook
GET    /v1/usage                       # current-period usage
POST   /v1/api-keys                    # create key
DELETE /v1/api-keys/{id}               # revoke key
```

**Job payload example**
```json
{
  "source": [
    { "key": "originals/u/123/a.jpg" },
    { "url": "https://.../image.png" }
  ],
  "operations": [
    { "op": "convert", "to": "webp", "quality": 82 },
    { "op": "resize", "width": 1600, "fit": "inside" },
    { "op": "strip_metadata": true },
    { "op": "watermark", "text": "© Brand" }
  ],
  "webhook_url": "https://client.app/hook",
  "priority": "high"
}
```

**Webhook example**
```json
{
  "event": "job.completed",
  "job_id": "job_abc123",
  "status": "done",
  "results": [
    { "source": "originals/.../a.jpg", "output": "processed/.../a.webp" }
  ],
  "usage": { "images": 20, "ai_credits": 3 },
  "signature": "hmac_sha256(...)"
}
```

---

## 6) Queues, Workers & Concurrency

- **Laravel Horizon** for monitoring Redis queues
- Worker types:
  - `media-worker` (Node): CPU-bound Sharp operations, scale horizontally
  - `ai-worker` (Python): GPU-aware; schedule with tags like `--queue ai_gpu`
- Backpressure: Laravel only enqueues if user quota available; otherwise 402/429
- Idempotency keys for job retries; store deterministic output keys

---

## 7) Observability & Reliability

- **Tracing & Metrics**: OpenTelemetry in all services → Prometheus → Grafana dashboards
- **Logs**: JSON logs to Loki/ELK; correlation-id propagated from Laravel
- **Health**: `/healthz` endpoints with deep checks (S3, DB, Redis, GPU availability)
- **SLOs**: e.g., 99.9% job completion under 2 min for <50 images
- **Circuit Breakers**: If AI is degraded, fall back to standard convert-only path

---

## 8) Security & Privacy

- Signed S3 URLs, least-privilege IAM per service
- API keys are hashed (bcrypt/argon2) in DB
- Row-level scoping by user/team_id
- Encrypted at rest (S3 SSE, RDS AES-256) and in transit (TLS)
- Optional on-prem/"EU-only" storage flag per tenant

---

## 9) Pricing & Metering

- **Plans**: Free (watermark/limits), Pro, Business
- **Counters**: increment on *successful* output only
- **AI credits**: separate from standard conversions
- **Overage**: per 1k images or per 100 AI credits

---

## 10) Deployment Blueprint (Docker)

**docker-compose.yaml (sketch)**
```yaml
services:
  laravel:
    build: ./laravel
    env_file: .env
    depends_on: [redis, db]
  node-media:
    build: ./media-node
    env_file: .env.media
    deploy:
      replicas: 2
  python-ai:
    build: ./ai-python
    env_file: .env.ai
    deploy:
      replicas: 1
  redis:
    image: redis:7
  db:
    image: postgres:16
```

**Kubernetes (when ready)**
- Separate Deployments & HPAs per service
- Node pool with GPU for AI workers
- Ingress with path-based routing (`/api` → Laravel, `/media` → Node, `/ai` → Python)

---

## 11) Parameter Schema (Deterministic Keys)

```
<hash(original)>__op=convert_to=webp_q=82__resize=w=1600_fit=inside__strip=1.webp
```
- Guarantees cache hits and idempotency across retries.

---

## 12) Laravel Implementation Pointers

- **Routes**: `/v1/*` in `routes/api.php` with `auth:sanctum`
- **Jobs**: `ProcessImageBatch`, `DispatchAiTask`
- **Policies**: enforce team-based access
- **Horizon**: dashboard for workers; tag jobs with `user:{id}`
- **Cashier**: metered billing using Usage Records
- **Storage**: `Storage::disk('s3')->temporaryUrl(...)`

---

## 13) Node (Sharp) API Endpoints (Express)

- `POST /convert` body: `{source: {url|key}, to: 'webp|avif', quality, resize:{w,h,fit}, strip, watermark:{text|image}}`
- Streams input/output; validates size limits; exposes `/metrics` for Prometheus

---

## 14) Python (FastAPI) Endpoints

- `POST /bg-remove` `{source, mode:'product|portrait'}`
- `POST /upscale` `{source, scale:2|4, model:'r-esrgan'}`
- `POST /smart-crop` `{source, target:{w,h}, focus:'face|object|auto'}`
- `POST /tag` returns `{alt_text, labels[]}` (useful for SEO)

---

## 15) MVP → v1 Roadmap

**MVP (2–4 weeks)**
- Auth, billing, usage counters, S3 direct upload
- Node convert + resize + strip + simple watermark
- Async jobs + status + webhook

**v0.2**
- AVIF support, presets (Web, Ecommerce, Social)
- Bulk manifests, zip uploads, CSV mapping

**v1.0**
- AI: background removal + smart crop
- Admin analytics, team accounts, audit logs
- CDN domain + signed URLs, shareable galleries

**v1.1+**
- AI upscaling, tagging/alt-text, brand kits
- Shopify/WordPress plugins + developer SDKs

---

## 16) Cost-Saving Tips
- Wasabi for S3-compatible storage; egress via CDN
- Spot instances/GPU only for AI queue; autoscale on backlog length
- Cache popular transforms at CDN edge (keyed by deterministic file name)

---

## 17) Testing Strategy
- Contract tests for API + golden images for transforms
- Property tests: ensure idempotent output for same params
- Load tests: k6 hitting `/convert` and bulk jobs

---

## 18) Nice-to-Haves
- Per-tenant data residency (EU/US buckets)
- "Bring Your Own Bucket" (assume read/write to customer S3)
- Customer-managed webhook retries with exponential backoff

---

If you want, I can generate starter repos (Laravel, Node Express w/ Sharp, FastAPI) with Docker files and a Makefile to run them locally, plus a few example endpoints and tests.

