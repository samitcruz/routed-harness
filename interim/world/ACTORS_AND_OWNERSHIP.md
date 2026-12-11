# Actors and Ownership

Copperline roles below are **world conventions** for investigation at a fictional **payments** company. Package versions and APIs are real; people and team names are not.

## People

| Role | Name | Owns | Escalates to |
|---|---|---|---|
| Platform engineer (on-call) | Maya Chen | Pi plugin runtime in Harbor, extension load flags, session log paths | Platform lead |
| Routing engineer | Jordan Okonkwo | Routed Harness plugin, engines, switch economics, `/route`, traces | Platform lead |
| Policy owner | Priya Natarajan | `POLICY.md` / `policy.yaml` versioning, floors for sensitive paths (`auth/`, `payments/`) | VP Eng (change control) |
| Eval engineer | Sam Rivera | Harbor configs A/B/Best, held-out vs tuning splits, RESULTS integrity | Platform lead |
| Cost analyst | Elena Voss | Cost dashboard definitions, provider invoice reconciliation | Finance + Platform |
| SWE using Pi | Alex Kim | Day-to-day agent sessions on payments services, `/route` overrides, quality tickets | Routing engineer |

## Ownership boundaries

| Surface | Primary owner | Must not change alone |
|---|---|---|
| Pi version pin (`@earendil-works/pi-coding-agent`) | Platform | Eval (Harbor adapter compatibility) |
| Virtual model registration + `route()` | Routing | Policy (dispatch still goes through policy) |
| Heuristic engine | Routing | — |
| Hosted decision engine prompt / classifier | Routing | Policy (floors remain code-enforced) |
| Policy floors / no-switch / cost ceiling | Policy | Routing (engines cannot override) |
| Model pool + `models.json` costs | Routing + Cost | Policy (allowed models list) |
| Harbor agent kwargs / `--extension` | Platform + Eval | — |
| Dashboard metric formulas | Cost | Routing (trace field names) |

## Why the split matters

Copperline’s accepted design rule: **engines recommend; policy decides**. If routing and policy share one code path or one prompt, investigators cannot tell whether a bad model was an optimization mistake or a guiderail failure. Traces are required to show engine output **and** the policy rule that fired (or why none did).

## Who responds to which alert

| Alert | First responder | Typical first look |
|---|---|---|
| Cost-per-passed-task spike | Cost → Routing | Dashboard cache-write share; last decision records |
| Task fail rate spike on Best only | Eval → Routing | Compare A/B/Best; check switches and policy rules |
| “Agent forgot the plan” tickets | SWE → Routing | Session physical-model sequence; thinking blocks |
| Policy violation (below-floor model) | Policy → Routing | Trace: engine candidate vs enforced model |
| Harbor plugin-not-loaded | Platform | Extension flag, agent dir, custom marker entry |
