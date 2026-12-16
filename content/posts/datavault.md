---
title: "What happens to my address when access expires?"
date: 2026-11-13T16:51:00+09:00
draft: false
---

If a shop copies my address on Monday and its access expires on Tuesday, the shop still has my address.

That's where my idea for a personal data vault runs into trouble.

I'd like to let a shopping agent use my address for a single order. I can imagine the request on my phone.

> Give the delivery service my shipping address for order 1842. Allow one read before Friday.

If I approve it, the agent gets a short-lived token. I can see who used it and when. On Saturday the same token can't fetch my address again. I can also refuse the request before anything leaves my phone.

## Who needs the address?

A shop calculating delivery costs might only need my postal code. For a delivery area check, it might only need a yes or no.

For the actual delivery, the courier needs the address. Suppose the courier reads it from the vault and gives the shop a shipping label with a barcode. The shop can attach the label and track the parcel without putting my street address in its order history.

The courier can still keep a copy. So can anyone who gets to see the printed address. That's a different problem from deciding who gets to ask the vault.

I'd start by looking at the checkout form. How many of those boxes could I leave blank if the courier picked up the parcel?
