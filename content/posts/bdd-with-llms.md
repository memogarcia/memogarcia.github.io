---
title: "Behavior-driven development with LLMs"
date: 2025-01-22T00:03:30+01:00
draft: false
---

Ask a coding agent to build a FastAPI endpoint that creates a user. It might return a `201`, write a row and pass every test it wrote for itself. What happens if I send the same request twice?

This is the first scenario from my original example.

```gherkin
Feature: CRUD API for managing users

Background:
  We're building a REST API using FastAPI.

Context:
  - Endpoint base: "/users"
  - Language: Python 3.13
  - Libraries: httpx, fastapi, pydantic, uvicorn, tortoise-orm

Scenario: Creating a new user
  Given there's an endpoint for creating users at "/users"
  When a POST request is made with these details:
    - email: user@example.com
    - password: secure_pass
  Then the API returns a 201 status and user info
  And the user is stored in the database
```

## The test I'd keep separate

The first scenario says nothing about duplicates. Suppose the product allows only one account per email address. I'd check that from outside the endpoint.

```gherkin
Scenario: Two requests arrive for the same address
  Given no account exists for user@example.com
  When two clients submit that address at the same time
  Then exactly one account exists for user@example.com
```

I'd query the database after both requests finish. An HTTP response tells me what the handler said happened. The row count tells me what it stored.

This is an example of a missing requirement. I haven't run a head-to-head test of coding agents on it. I wrote up [the race between checking and inserting an email address](/posts/querying-at-scale/) separately.
