---
title: "What I want to run outside GitHub Actions"
date: 2024-05-03T00:03:30+01:00
draft: false
---

If I need to push a commit to find out whether the build works, I'm going to have a long afternoon.

I want the build to have a name I can type on my laptop. In the [Kubernetes lab](/posts/multi-region-series-part-6-ci/), the image build is one command.

```sh
task docker:build
```

The [Taskfile](https://github.com/memogarcia/memogarcia.github.io/blob/master/Taskfile.yml) runs `docker build` with the image name and tag. GitHub Actions calls the same task and adds `docker:push`. I can try the build locally without publishing anything.

The next question is [whether that image ever started serving traffic](/posts/deployment-observability-dagger-argocd/).
