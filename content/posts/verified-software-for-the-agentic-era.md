---
title: "How should an AI agent choose an invoice parser?"
date: 2026-11-13T16:48:20+09:00
draft: false
---

Suppose I ask an agent to pick a library for Japanese invoices. I need it to read the total, keep the invoice on my machine and flag amounts it can't read.

Three libraries say they support Japanese. One scores 48 out of 50. Which two invoices did it get wrong?

This is a design for a service I'd like to query before installing a dependency. The libraries and results below are hypothetical.

## What the service would check

The idea is an independent service that evaluates libraries, MCP servers, skills and agent tools, then publishes machine-readable, cryptographically signed evidence about their security and functionality.

1. **Software registration.** A developer submits a repository or artifact location, a version with its cryptographic hash, software metadata, declared capabilities and permissions, and expected interfaces. The service does not host or distribute the software.
2. **Independent checks.** The platform combines deterministic tooling (static analysis, dependency and vulnerability scanning, sandboxed execution) with AI-driven checks (generated functional tests, dynamic security testing, permission and data-exfiltration testing, behavioral evaluations). Deterministic suites handle repeatable checks at low cost, while AI agents probe complex behavior and write extra test cases. Whoever pays for the assessment cannot edit or suppress unfavorable findings in an issued report.
3. **Signed verification evidence.** Findings publish as a structured report tied to that exact version and artifact hash.
4. **Agent-facing API.** Before running a tool or installing a package, an agent queries the API and enforces its own trust policy against the result.

A signed report stays compact enough for an agent to parse quickly:

```json
{
  "artifact": "invoice-parser",
  "version": "1.4.2",
  "artifact_hash": "sha256:...",
  "verifier": "independent-verifier",
  "verified_at": "2027-03-01T10:00:00Z",
  "results": {
    "functional_tests": {
      "passed": 48,
      "total": 50
    },
    "critical_vulnerabilities_found": 0,
    "permission_findings": 1
  },
  "evidence_url": "https://example.org/report/123",
  "signature": "..."
}
```

The report records what was tested and what evidence came back. It does not guarantee that the software is completely safe or correct.

To check an artifact before execution, an agent makes one request:

```http
GET /v1/verify?artifact=invoice-parser&version=1.4.2
```

The response carries the verified artifact identity, test results and evidence links, known security findings, requested permissions, verification freshness, the verifier's identity and signature, and the scope and limits of the assessment. The agent applies its own trust policy to decide whether to use the tool.

## Choosing between three libraries

| Candidate | What the report shows | What I'd do |
| --- | --- | --- |
| A | Reads 48 of 50 totals. Returns the subtotal twice. | Pass. Both wrong answers look plausible. |
| B | Reads all 50. Uploads the image to an external API. | Pass. The invoice has to stay local. |
| C | Reads 46 totals offline. Leaves four blank and flags them. | Try those four invoices in the review screen. |

I'd start with C. If it quietly wrote a zero into the total field when the reviewer skipped a page, I'd keep looking.

## An open protocol

Verification works better as an open protocol than as a centralized app store:

- **Developers** publish software wherever they prefer: GitHub, npm, PyPI, container registries, or their own servers.
- **Independent verifiers** publish signed assessments, and multiple verifiers can inspect the same software version.
- **Registry operators** index capabilities alongside verification evidence.
- **Agents** query those registries and enforce their own security policies.

I want the report to link to the sample invoices, expected totals and actual output for this version. A signature can tell me who signed the score. I still need to read the two failures.
