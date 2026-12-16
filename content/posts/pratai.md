---
title: "Pratai, an event-driven platform for OpenStack"
date: 2018-01-05T19:08:55+01:00
draft: false
---

> **Archive · 2018.** This is the design I was working on for Pratai. The project repositories are no longer public.

I wanted to upload a Python function to an OpenStack environment and tell it which event to listen for. A request could come from a webhook or a queue. The result of one function could become the input to the next.

The awkward part was deciding when to tell the caller we were done.

## Two ways to return

If the caller only needed to know that the system accepted the event, the API could hand back an ID. If the caller needed the value of the function, the request had to wait for a worker to finish.

```text
Webhook or queue
       |
   API gateway
       |
   Scheduler  ---- ZeroMQ ----> Worker on a Pratai node
       ^                                |
       +----------- result -------------+
```

A node paired a driver with a runtime. The driver handled the container. The runtime knew how to execute the uploaded function. The plan was to start with Python, then add runtimes without changing how callers submitted events.

A successful response from the API meant two different things depending on which path you took. I'd want that distinction visible in the first line of the client output.
