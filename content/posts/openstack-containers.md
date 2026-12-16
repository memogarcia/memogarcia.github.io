---
title: "Running OpenStack Queens in Docker"
date: 2018-05-05T18:53:14+01:00
draft: false
---

> **Archive · 2018.** This was a deployment of OpenStack Queens. The original repository and diagrams are no longer public, so I've retired the walkthrough.

I ran the OpenStack control plane in Docker. The host still provided the hypervisor, networking and storage. That distinction mattered whenever I wanted to change a service without touching the machine underneath it.

```text
Host
  Docker           Keystone, Glance, Neutron, Nova, Cinder, Horizon
  libvirtd         Virtual machines
  Open vSwitch     Host networking
```

The default setup used two networks. OpenStack services talked to one another over `openstack-management-net`. Instances got addresses on `openstack-provider-net`.

The deployment model lived in `model.yml`. The scripts built and started the containers. The last step was to load the OpenStack credentials and check the services.

I wrote more about [what working on OpenStack meant to me](/posts/is-openstack-losing/).
