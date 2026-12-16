---
title: "A SaaS release checklist for coding agents"
date: 2026-06-29T00:00:00+09:00
draft: false
---

I kept asking Codex to build the same parts of a SaaS app. Every project needed a way to sign in, send email and take payments. Every time I got a slightly different implementation.

So I made a starter with Next.js, TypeScript and Postgres. I also made [a checklist with 246 checks](/saas-release-checklist.md). That's the part you can take with you.

## What counts as done?

Take password reset. I can ask an agent to add it and get a working form, a link in my inbox and a passing test. Then I can click the same link again.

That second click is a much better review question than “Does password reset work?”

For each item I ask the agent to show me the code, configuration or test that answers the question. If a check doesn't apply, I want a reason in `PRODUCT.md`. If we accept a risk, I want to know who owns it and when they'll review it again.

## Using the checklist

<a href="/saas-release-checklist.md" download>Download the Markdown checklist</a> and pick the sections that fit your app. The file names and commands below belong to my starter. Substitute the ones you use.

1. Select the stack profile (`next-postgres` or `cloudflare-workers-d1`).
2. Fill out `PRODUCT.md`, `ARCHITECTURE.md`, and `DESIGN.md`.
3. Disable unused template features in `config/features.json`.
4. Define the first paid workflow.
5. Add the minimum required database tables and server routes.
6. Walk the production-readiness checklist and check items with evidence, or record waivers.
7. Run the agent security sweep and write `SECURITY_REVIEW.md`.
8. Run template hygiene checks (`npm run template:check`).

This is the prompt I use with my own starter.

```text
Bootstrap my SaaS from saas-template-next-js-v1.0.

Start by reading PRODUCT.md, ARCHITECTURE.md, and DESIGN.md.
PRODUCT.md defines the target user and the first paid workflow.
ARCHITECTURE.md defines the data model and integration boundaries.
DESIGN.md defines the visual language and component primitives.

Preserve the template boundaries. Do not widen auth, billing, or observability.
Do not add a new data layer, queue, or framework the template does not already use.
Implement only the first paid workflow described in PRODUCT.md.

Then walk the production-readiness checklist top to bottom. Mark an item
done only when you can point to the code, config, or passing test that
proves it. If an item does not apply, record a waiver with a reason in
PRODUCT.md. The project is not production ready while any item is neither
checked nor waived.

Run the security sweep before declaring the task done: Semgrep for code,
Trivy for filesystem, IaC, and container images, `osv-scanner` plus the
package manager audit for dependencies, Gitleaks or equivalent for secrets,
and zizmor, Checkov, or tfsec where the repo uses workflows or IaC.
Fix findings or record waivers in PRODUCT.md, and summarize commands and
tool versions in SECURITY_REVIEW.md.

Run `npm run template:check` before declaring the task done.
```

## Non-Requirements for v1.0

I deliberately kept these out of the starter. Each one costs you if you adopt it before the product asks for it.

- **Product-specific business domains**: The template stops at SaaS plumbing. Domain models change weekly and belong in the product. Hardcoding them here locks in opinions you outgrow fast.
- **Custom data layers beyond Drizzle**: Drizzle is enough until a workload proves otherwise. Heavy analytics or a separate search index would justify a new layer. Adding one on speculation is maintenance you pay for with no feature in return.
- **Enterprise SSO and SCIM by default**: SAML and OIDC bring IdP debugging and provisioning edge cases. Ship them when a contract requires it. Privileged accounts still use MFA from day one.
- **Active-active multi-region**: This buys you a year of failover work for customers you do not have. Single-region with tested backups is the right answer until traffic and revenue say otherwise.
- **Event sourcing or microservices**: These solve organizational scale, and a startup does not have that problem. A well-factored monolith deploys faster and fails in fewer places. Split when a team boundary forces it.
- **SOC 2 evidence collection automation**: Worth doing once you know which controls your auditor will demand. Build evidence around the controls you run.
