---
title: "A missing group in my NetBox inventory script"
date: 2019-01-10T23:30:44+01:00
draft: false
---

> **Archive · 2019.** I've withdrawn the original script. The proxy path indexed a group that didn't exist.

I was generating an Ansible inventory from NetBox. Each server had a role and a tenant. Hosts outside the management network needed a jump host, so the script collected those hosts under `no_management` and looked up the proxy's virtual IP.

The problem was in the next lookup.

```text
Group created      no_management
Group looked up    no_gmn
```

Without a proxy address, that branch never ran. Give it an address and the lookup failed before Ansible could use the inventory.

The test I'd want for this is small. Build an inventory for one host on each network, first without a proxy and then with one. Check which group contains the connection settings in each result.
