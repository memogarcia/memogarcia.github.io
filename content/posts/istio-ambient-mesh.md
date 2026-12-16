---
title: "An early look at Istio ambient mesh"
date: 2022-11-24T00:03:30+01:00
draft: false
---

> **Archive · 2022.** I tried an early experimental build of ambient mesh. I've retired the installation steps. For hands-on examples, start with [Istio by Example](https://istiobyexample.midflight.dev/).

Ambient mesh is a new data plane mode for Istio that doesn’t rely on sidecars.

It gives users the option to forgo sidecar proxies in favor of a mesh data plane that’s integrated into your infrastructure.

Ambient mesh benefits are:
* Minimal configuration for traffic encryption.
* Same configuration for L7 policies as ”normal service mesh”.
* Take less resources because no sidecars are needed.
* Easier upgrades because pods don’t need to restart in order to upgrade the service mesh.
* Sidecars might break workloads (I’m looking at you GitLab…)

It also gives the flexibility to opt-in on features of the service mesh according to your needs.

![ambient-layers](/img/ambient-layers.png)


## New components

### ztunnel

Ztunnel (zero trust tunnel).

Deployed as a daemonset in the form of a pod per node in the cluster, including Kubernetes control-plane nodes.

Istio-CNI uses IPtables Rules to direct traffic into a tunnel (plain text for now).

It handles mTLS different than an Envoy proxy.
An Envoy sidecar does a HTTP TLS upgrade, and it will encrypt every packet.
A ztunnel encrypts every byte stream that enters into it

Future releases could use eBPF to route traffic to the ztunnel instead of using Iptables

### HBONE

HBONE (HTTP Based Overlay Network Environment) protocol to encapsulate traffic inside the ztunnel.

Runs on a dedicated port: `15008`

support metadata - 'baggage' header, source/destination info

### Waypoint proxy

Waypoint proxy, an Envoy proxy that handles layer 7 capabilities, deployed per namespace or per service.


## References

* [Kind installation](https://kind.sigs.k8s.io/docs/user/quick-start/#installation)
* [Istio Ambient Mesh](https://istio.io/latest/blog/2022/introducing-ambient-mesh/)
* [HBONE](https://pkg.go.dev/github.com/costinm/hbone#section-readme)
