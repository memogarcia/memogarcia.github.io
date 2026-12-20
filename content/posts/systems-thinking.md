---
title: "What a release diagram leaves out"
date: 2024-05-04T01:55:24+09:00
draft: false
---

**December 2026 update.** In the [release that led me to build Verachi](/posts/why-i-built-verachi/), we had one binary. Ask three people what it should contain and you got three answers.

```text
My manager          All features
                              \
His manager         X, Y, Z ----> One binary
                              /
Adjacent team       X, Y, A for some customers
```

This is where I find a graph useful. Write each claim next to the person who made it. Then try to draw a line from the binary to the decision that settled the question.

I can draw a line to a commit. I can find the build that packaged it. I can even ask an agent to read the code and tell me that feature A is in there.

Nothing in the code says which customers were supposed to get A.
