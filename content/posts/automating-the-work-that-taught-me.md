---
title: "I spent 12 years automating the work that taught me how to be an engineer"
date: 2026-12-16T11:00:00+09:00
draft: true
---

For one customer at HPE, provisioning a cloud took three weeks. We got it down to three hours. At Woven by Toyota, we got the time from a pull request to production down from four hours to 15 minutes.

I'd do both again.

I do wonder where I'd have learned to debug a deployment if somebody had handed me the finished platform on my first day.

## One more ping

The first time I installed OpenStack for a customer in Portugal, I spent hours running `ping`. I'd installed the same thing at home. At the customer site, two virtual machines on different compute nodes couldn't talk to each other. The dashboard wouldn't load either.

These were separate problems. The dashboard was missing a DNS record. The virtual machines had a networking problem inside OpenStack.

It took help for me to see that. What I wanted to learn was how my manager picked the next thing to check. I could have looked up every command he used.

I eventually wrote [a book about networks](https://networksbyanalogy.com/). Quite a bit of it is me trying to explain that trip to myself.

## Who checks the answer?

With a deployment pipeline, I can still see which part I handed off. We build an image, update a tag and let Argo CD pick it up. If the tag [never makes it into Git](/posts/deployment-observability-dagger-argocd/), I can have a perfectly good image sitting in a registry while the customer keeps using the old one.

With a coding agent I can hand off the investigation too. I can ask it to fix the pipeline, write a test and explain why the test proves the fix works.

Suppose it checks the registry.

The first question I'd ask is which version answered the last request. I know to ask because I've spent years working on the other side of that pipeline. How does someone on their first week get a chance to figure that out?

## Which version is running?

Take [the service in my Kubernetes labs](/posts/multi-region-series-part-5-app/). Each response tells you the region and version that served it. Build a second version. Leave the deployment alone.

Give someone the successful build and ask them which version a customer is using. Let them use an agent. Ask them to show you the response that settled the question.

Then send a small percentage of traffic to the new version and ask again.

One request was enough to tell you which version answered it. How many requests would you need before you'd be comfortable saying nobody was getting the old one?
