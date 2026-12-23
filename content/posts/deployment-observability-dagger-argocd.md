---
title: "Deployment observability when splitting CI and CD"
date: 2026-03-13T17:07:00+09:00
draft: false
---

When GitHub Actions does both CI and CD, you have one pipeline and one log. Push code, watch the build, watch the deploy right after it.

I [wrote about the build side before](/posts/github-actions/). You're coupling build logic to a vendor's runner infrastructure, and your deploy step is a `kubectl apply` with credentials stuffed into a secret. It works until it doesn't, and when it doesn't, you're debugging YAML inside a proprietary execution environment you can't reproduce locally.

So you split them. Dagger for CI because you can run the pipeline on your laptop. Argo CD for CD because it watches Git and reconciles state. Both are better tools for their jobs.

Now you have two systems and a new question: where did my deployment go?

## The observability gap

With a single GitHub Actions workflow, the flow was linear:

```
commit → build → test → deploy → done
```

With the split architecture, it becomes:

```
commit → Dagger builds + pushes image → CI commits new tag → Argo CD notices → Argo CD syncs → done (maybe)
```

The question "is my commit deployed?" now crosses three systems: CI, Git, and Argo CD. The Dagger pipeline succeeded. Did the tag update get committed? Did Argo CD pick it up? Did the sync succeed? Did the health check pass?

No single dashboard answers this anymore.

## What actually breaks

I've seen a few patterns when teams make this migration.

**The tag commit gets lost.** CI finishes, pushes the image, but the commit that updates the image tag fails because someone else pushed to main in the meantime. Dagger reports success. Argo CD sees nothing new. The developer thinks it's deployed.

**Argo CD syncs but the rollout fails.** The new image pulls fine, but the readiness probe fails. Argo CD marks the application as "Degraded." Nobody is watching Argo CD because the team is used to watching GitHub Actions.

**Sync delays look like failures.** Argo CD polls Git on an interval (default 3 minutes). A developer pushes, checks Argo CD 30 seconds later, sees the old version, and assumes something is broken. They restart things. Now there are two versions of the problem.

**Drift between what CI built and what CD deployed.** CI builds commit `abc123`. While Argo CD is syncing, someone pushes another commit, CI runs again, and the tag file gets updated to `def456`. Argo CD deploys `def456`, not `abc123`. Both developers think their commit is live. One of them is wrong.

## Making deployment traceable

Fixing this means stitching together the signals that the single pipeline used to give you in one place.

### 1. Give deployments a correlation ID

When Dagger builds an image, tag it with the Git SHA. When CI commits the tag update, include the SHA in the commit message. When Argo CD syncs, the Application status shows the commit it synced to. Now you can trace from source commit to running container.

People still skip this and tag images `latest` or with incrementing build numbers that mean nothing outside CI.

### 2. Make Argo CD announce itself

Argo CD has built-in notification support for Slack, webhooks, and GitHub commit statuses. Once the notification controller and Slack integration are configured in `argocd-notifications-cm`, subscribe the application to `on-sync-succeeded` and `on-health-degraded`:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  annotations:
    notifications.argoproj.io/subscribe.on-sync-succeeded.slack: deploys
    notifications.argoproj.io/subscribe.on-health-degraded.slack: deploys
```

When Argo CD finishes a sync, it posts the commit SHA and result to Slack. The team doesn't have to keep the Argo CD UI open.

### 3. Commit status as a deployment record

Argo CD can also write back a GitHub commit status, putting a green checkmark (or red X) on the commit where developers already look.

There is one catch if you split app code and Kubernetes manifests into separate repos: by default, Argo CD updates the status on the manifest repo's commit, not the source commit. To put the checkmark back on the app repo, you have to carry the source SHA through to the notification template.

Once that's wired up, the developer's workflow stays the same: push code, check the commit for a green checkmark. The mechanism behind it changed completely, but the interface didn't.

### 4. What's still missing: one view across both

Dagger Cloud gives you pipeline traces for CI: each step as a node in a DAG with timing, cache hits, and logs. Argo CD gives you sync state, health status, and Prometheus metrics (`argocd_app_sync_total`, `argocd_app_health_status`) for CD. Neither shows both halves together.

If you want a single view that answers "what happened to my commit?", you have to build it yourself. In Grafana, the useful shape is a commit table paired with a few stage metrics:

- **One row per commit:** commit SHA, Dagger build result and duration, tag push status, Argo CD sync status, and pod health.
- **Time-series panels:** CI build duration (p95), time from commit to healthy deploy, Argo CD sync failures, and deploy frequency.

The catch is that Grafana won't join these sources by commit SHA on its own. Dagger Cloud's API, Argo CD's API and Prometheus metrics, and Git commit metadata live in separate places with different shapes. To make that table work, you need a small collector or webhook receiver in the middle that writes stage events keyed by commit SHA into a store Grafana can query.

Until that piece is worth maintaining, commit-SHA tagging plus Slack notifications and GitHub commit statuses cover most of the gap without adding another service to run.
