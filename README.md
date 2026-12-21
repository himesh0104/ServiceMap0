# ServiceMap0 — Engineering Context, Feature-Flow & Incident Blast-Radius Explorer

> Built as part of the **Software Developer Intern Technical Assessment** for **Frigga Cloud Labs** (`Frigga Cloud Pvt. Ltd.`).

**ServiceMap0** is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) application that helps engineering teams map service dependencies, trace end-to-end feature execution flows, and compute real-time incident blast radius across modules.

---

## 1. Problem Statement & Motivation

In fast-moving engineering teams, architectural knowledge quickly fragments across repositories, wikis, and tribal memory. When a developer modifies an internal API or an alert fires on a downstream datastore, two questions take too long to answer:
1. **Which upstream services and user-facing features will break if this service degrades?** *(Blast Radius)*
2. **Which services, REST endpoints, and databases does a product feature actually traverse?** *(Feature Execution Mapping)*

Inspired by modern AI-native engineering context and DevOps reliability workflows, **ServiceMap0** gives teams a single structured source of truth connecting **Services**, **Feature Flows**, and **Incidents**.

---

## 2. Features & Functionality

- **Interactive System Dependency Graph (SVG):** Automatically lays out registered services topologically left-to-right (callers -> leaf dependencies). Clicking any node highlights transitive **upstream callers** (amber) and **downstream dependencies** (cyan).
- **Transitive Blast-Radius Analyzer:** Computes multi-hop upstream/downstream impact via Breadth-First Search (`BFS`), identifies impacted `tier-0` / `tier-1` Feature Flows, surfaces open incidents in the subgraph, and assigns a risk level (`low`, `medium`, `high`, `critical`).
- **Circular Dependency Prevention:** Rejects self-loops and multi-hop directed cycles at write time (`PATCH /api/services/:id`) using graph cycle detection before persisting to MongoDB.
- **Service & Module Registry (CRUD + Search/Filter):** Manage service metadata, tech stack, repository URLs, REST endpoints, latency, environment (`production`/`staging`/`development`), and health status (`healthy`/`degraded`/`down`). Deleting a service automatically cleans up dangling references in dependent services, feature steps, and incidents.
- **Feature Execution Flow Mapper:** Model ordered multi-step workflows across services, endpoints, and data stores, with automatic "Degraded Path" detection if any step's service is unhealthy.
- **Incident & MTTR Tracker:** Log incidents (`P0`–`P3`), transition statuses (`open` → `investigating` → `resolved`), record root causes, and track average **Mean Time to Resolve (MTTR)**.
- **One-Click Demo Ecosystem Seeding:** Populate a 6-service developer platform topology (`edge-api-gateway`, `context-graph-engine`, `repo-ast-indexer`, `alert-incident-router`, `telemetry-collector`, `identity-directory`) via CLI or UI button.

---

## 3. Technologies Used

- **Database:** MongoDB + Mongoose ODM (`Service`, `FeatureFlow`, `Incident` schemas)
- **Backend:** Node.js (ESM), Express.js, CORS, dotenv, custom operational error handling & input validators
- **Frontend:** React 18, Vite, Lucide React icons, custom CSS design system (`Inter` + `JetBrains Mono`)
- **Testing:** Node.js built-in test runner (`node --test`) for unit + MongoDB integration tests

---

## 4. Application Architecture

```mermaid
flowchart TD
    UI["React 18 + Vite Client\n(ServiceGraph SVG · BlastRadiusPanel · FeatureFlowPanel · IncidentPanel)"]
    API["Express.js REST API\n(/api/dashboard · /api/services · /api/features · /api/incidents)"]
    CTRL["Controllers & Validators\n(validators.js · AppError.js · errorHandler.js)"]
    GRAPH["Graph Engine (impactGraph.js)\n(DAG Cycle Detection · BFS Blast Radius)"]
    DB[("MongoDB + Mongoose ODM\nservices · featureflows · incidents")]

    UI -- "REST JSON (/api/*)" --> API
    API --> CTRL
    CTRL --> GRAPH
    CTRL --> DB
    GRAPH --> DB
```

### Project Directory Structure

```text
ServiceMap0/
├── package.json
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── api/client.js
│       ├── components/
│       │   ├── BlastRadiusPanel.jsx
│       │   ├── FeatureFlowPanel.jsx
│       │   ├── IncidentPanel.jsx
│       │   ├── ServiceFormModal.jsx
│       │   └── ServiceGraph.jsx
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── .env.example
    ├── src/
    │   ├── config/db.js
    │   ├── controllers/
    │   ├── middleware/errorHandler.js
    │   ├── models/
    │   ├── routes/
    │   ├── utils/
    │   ├── app.js
    │   ├── seed.js
    │   ├── seedData.js
    │   └── server.js
    └── tests/
        ├── api.test.js
        └── impactGraph.test.js
```

---

## 5. Setup & Installation Instructions

### Prerequisites
- **Node.js** v20+ (tested on Node v24.12.0)
- **npm** v10+
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### 1. Clone & Configure Environment

```bash
git clone <your-public-repo-url>
cd ServiceMap0
```

Create `server/.env` from the example file:

```bash
cp server/.env.example server/.env
```

*(On Windows PowerShell: `Copy-Item server\.env.example server\.env`)*

### 2. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 3. Seed Sample Engineering Topology (Optional)

```bash
npm run seed
```

*(You can also click **Load Demo Ecosystem** directly inside the web UI.)*

---

## 6. Running & Testing the Application

### Run Backend & Frontend in Separate Terminals

Terminal 1 (Express API on `http://localhost:5000`):
```bash
npm run dev:server
```

Terminal 2 (React Vite Client on `http://localhost:5173`):
```bash
npm run dev:client
```

Open `http://localhost:5173` in your browser.

### Run Automated Tests

```bash
npm test
```

This runs both unit tests (`tests/impactGraph.test.js`) and live Express + MongoDB integration tests (`tests/api.test.js` using `servicemap0_test`).

### Key API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | API & MongoDB connection readiness check |
| `GET` | `/api/dashboard` | KPI metrics + graph nodes/edges |
| `POST` | `/api/dashboard/seed` | Reset and seed sample 6-service ecosystem |
| `GET/POST` | `/api/services` | List/filter services or register a new service |
| `GET/PATCH/DELETE` | `/api/services/:id` | Inspect, update (with cycle check), or delete service |
| `GET` | `/api/services/:id/impact` | Compute transitive upstream/downstream blast radius |
| `GET/POST` | `/api/features` | List or create multi-step feature execution maps |
| `DELETE` | `/api/features/:id` | Delete a feature flow |
| `GET/POST` | `/api/incidents` | List/filter incidents or log a new incident |
| `PATCH/DELETE` | `/api/incidents/:id` | Update status/MTTR or delete incident |

---

## 7. Known Limitations

1. **Static Manual Registry:** Services and feature flows are currently entered manually or seeded via JSON rather than automatically ingested from live GitHub webhooks or OpenTelemetry traces.
2. **Single-Workspace Scope:** No multi-user authentication/RBAC layer is included in this assessment scope; all users in the workspace share the same topology view.
3. **Graph Layout Density:** Very large graphs (50+ services) rely on horizontal scrolling in the SVG canvas without zoom/pan controls yet.

---

## 8. Screenshots & Demonstration

> **Capture Status:** All 5 screenshots (`01`–`05`) are captured and verified: `01`–`04` from the live running app (`http://localhost:5173` backed by Express `:5000` and MongoDB `127.0.0.1:27017`), and `05` from VS Code showing the **CodeZero (`frigga.code0`)** workspace (`Chat`, `Git Tree`, `Functions`, `Tasks`, `Graph`, `asks first` guardrail, `AI Provider: Claude`, `Agent: Code-Zero`) open alongside `ServiceMap0`.

| View | Screenshot |
| :--- | :--- |
| **1. Topology Graph & Blast Radius** (`context-graph-engine` selected) | ![Topology Graph and Blast Radius](docs/screenshots/01-topology-blast-radius.png) |
| **2. Services Registry** (6 seeded services) | ![Services Registry](docs/screenshots/02-services-registry.png) |
| **3. Feature Flows View** (3 seeded feature maps) | ![Feature Flows View](docs/screenshots/03-feature-flows.png) |
| **4. Incidents & MTTR Tracker** (4 seeded incidents) | ![Incidents and MTTR Tracker](docs/screenshots/04-incidents-mttr.png) |
| **5. Code0 (`frigga.code0`) in VS Code** (`CodeZero` workspace open on `ServiceMap0`) | ![Code0 Extension in VS Code](docs/screenshots/05-code0-vscode-session.png) |

---

## 9. AI Development Experience — Using Code0 (`frigga.code0`)

`frigga.code0@2.3.5` is installed, authenticated, and configured in VS Code (`CodeZero` workspace captured in [05-code0-vscode-session.png](docs/screenshots/05-code0-vscode-session.png) with `Git Tree`, `Chat`, `Functions`, `Tasks`, `Graph`, `asks first` guardrail, `AI Provider: Claude`, and `Agent: Code-Zero`). During this assessment I focused on four engineering review tasks and verified every symbol, line reference, runtime workflow, and test directly against the codebase (`npm test`: `8/8` passing; live UI at `http://localhost:5173` backed by MongoDB `127.0.0.1:27017`).

### Activity 1: Architecture & Cross-File Blast-Radius Trace
- **Focus:** Tracing how clicking a node in `ServiceGraph.jsx` triggers blast-radius calculation and renders results in `BlastRadiusPanel.jsx`.
- **Prompt Scope:** `"Trace how clicking a node in ServiceGraph.jsx triggers blast-radius computation and renders data in BlastRadiusPanel.jsx."`
- **What I Verified:** Confirmed the exact end-to-end call chain in source: clicking a `<g>` node in `client/src/components/ServiceGraph.jsx` (`ServiceGraph`, `L13`) invokes `onSelectNode(node.id)` (`L216`), updating `selectedServiceId` in `client/src/App.jsx` (`L304`). The `useEffect` (`App.jsx:L84-L107`) calls `api.getServiceImpact(selectedServiceId)` (`client/src/api/client.js:L45`) -> `GET /api/services/:id/impact` (`server/src/routes/serviceRoutes.js:L18`) -> `getServiceBlastRadius` (`server/src/controllers/serviceController.js:L177-L196`) -> `computeBlastRadius` (`server/src/utils/impactGraph.js:L80-L190`), passing `impact` into `BlastRadiusPanel` (`App.jsx:L308`, `client/src/components/BlastRadiusPanel.jsx:L4-L150`). Confirmed live on `http://localhost:5173` by clicking `context-graph-engine` (`alert-incident-router` & `edge-api-gateway` upstream; `repo-ast-indexer` & `telemetry-collector` downstream).
- **Outcome:** Verified across source code and live browser UI (`01-topology-blast-radius.png`).

### Activity 2: Cycle Detection & Cascading Delete Review (`Planned Mode` Scope)
- **Focus:** Inspecting edge cases in `detectCircularDependency` and `deleteService` (diamond graphs, multi-hop cycles, and orphaned `FeatureFlow.steps`).
- **Prompt Scope:** `"In Planned Mode, inspect detectCircularDependency and deleteService for edge cases with multi-hop cycles and orphaned FeatureFlow steps."`
- **What I Verified:** Confirmed `detectCircularDependency` (`server/src/utils/impactGraph.js:L22-L66`) blocks self-loops (`L26-L31`) and multi-hop cycles via BFS (`L43-L63`), invoked in `updateService` (`server/src/controllers/serviceController.js:L109-L113`). Confirmed `deleteService` (`server/src/controllers/serviceController.js:L146-L175`) pulls deleted IDs from `Service.dependencies` (`L157-L160`), removes dependent `Incident` records (`L161`), pulls matching `FeatureFlow.steps` (`L162-L165`), and deletes empty `FeatureFlow` documents (`L169`).
- **Outcome:** All 4 unit tests in `server/tests/impactGraph.test.js` (including diamond dependency deduplication at `L82-L101`) and 4 MongoDB integration tests in `server/tests/api.test.js` pass (`8/8`).

### Activity 3: Error Handling & Validation Contract Audit
- **Focus:** Keeping backend error responses and frontend parsing consistent across `errorHandler.js`, `validators.js`, and `client/src/api/client.js`.
- **Prompt Scope:** `"Audit how validation errors, invalid MongoDB ObjectIds, and duplicate names are formatted by the Express backend and parsed by client/src/api/client.js."`
- **What I Verified:** Hardened `server/src/utils/validators.js` (`assertObjectPayload` `L4-L8`, `assertValidObjectId` `L10-L14`, `validateServicePayload` `L16-L103`, `validateFeaturePayload` `L105-L152`, `validateIncidentPayload` `L154-L196`) to return clean HTTP `400` `AppError` responses on malformed/non-object payloads and `null` steps. Confirmed `server/src/middleware/errorHandler.js` (`L7-L38`) maps `CastError` -> `400`, `ValidationError` -> `400` with `details`, and duplicate key `11000` -> `409` into `{ success: false, error: { message, details? } }`. Verified `client/src/api/client.js` (`L3-L22`) extracts `payload?.error?.message` and `err.details`.
- **Outcome:** Verified via regression tests in `server/tests/api.test.js` (`L142-L148`, `L182-L185`, `L206-L245`) — malformed payloads return `400` instead of `500`.

### Activity 4: Test Coverage & Production Build Verification
- **Focus:** Closing edge-case gaps for `computeBlastRadius` and cascading deletes, then validating the production client bundle and core UI flows.
- **Prompt Scope:** `"Suggest missing edge-case tests for computeBlastRadius (diamond graphs) and REST API cascading deletion."`
- **What I Verified:** Ran `npm test` (`node --test tests/*.test.js` on `servicemap0_test`): **8/8 passing**. Ran `npm run build:client` (`vite build`): clean bundle in `client/dist/`. Confirmed all 4 interactive browser workflows on `http://localhost:5173` (node blast radius, Create Service, Map Feature Flow, Resolve Incident + MTTR update) with zero console/page errors.
- **Outcome:** All tests, production build, and live UI checks green (`01`–`05` screenshots captured).
