---
title: "Keycloak: Identity Management"
date: 2025-08-13T00:00:00+01:00
draft: false
---

Implementing authentication from scratch starts simple and quickly turns into weeks of dealing with RFC specifications and protocol edge cases. Keycloak handles that layer so you do not have to build it yourself.

Keycloak is an open-source identity and access management server. Users can sign in with credentials they already have, from Active Directory, LDAP, Google, GitHub or a SAML provider. Whichever one they use, your application receives the same kind of token.

## Realms

A realm is a complete identity domain. It has its own users and groups, identity providers, client applications and security policies. Users in one realm cannot see users in another, so two realms behave like two identity systems on the same Keycloak instance.

You can create one realm per organization for a multi-tenant SaaS, one per environment, or one per project. The right split depends on how strictly you need to isolate users and how many realms you are willing to manage.

## Clients

A client is any application that needs users to authenticate: a web app, a mobile app, a backend service or a third-party integration. A user can be a person or a service.

Keycloak calls the identifier a Client ID. Azure AD calls it an Application ID. OAuth 1.0 called it a Consumer Key, and some APIs call it an API Key. They all identify your application to the identity provider. Think of it as your application's username.

Knowing the mapping mainly helps when debugging across providers.

## Tokens between services

The frontend authenticates with Keycloak using a standard OAuth flow and receives a JWT with the user's information and permissions. It includes that token in requests to backend services, and each service validates the token locally. Services don't need to contact Keycloak on every request.

## Authorization with OPA

Keycloak handles authentication and basic roles, but complex authorization rules get hard to model inside it. Pairing Keycloak with Open Policy Agent (OPA) moves those rules to a dedicated engine.

```
┌─────────────┐
│    User     │
└──────┬──────┘
       │ 1. Login
       ▼
┌─────────────────────────────────────────────┐
│                 Keycloak                     │
│  ┌─────────┐  ┌──────────┐  ┌──────────┐   │
│  │  Realm  │  │   Users  │  │   IdP    │   │
│  └─────────┘  └──────────┘  └──────────┘   │
└─────────────────────┬───────────────────────┘
                      │ 2. JWT Token
       ┌──────────────┴──────────────┐
       ▼                             ▼
┌──────────────┐              ┌──────────────┐
│   Frontend   │              │   Service A   │
│ Application  │              │              │
└──────┬───────┘              │  ┌────────┐  │
       │ 3. API Request       │  │  OPA   │  │
       │    + JWT             │  │Sidecar │  │
       ▼                      │  └────┬───┘  │
┌──────────────────────┐      └───────┼──────┘
│     API Gateway      │              │ 5. Decision
│                      │              ▼
│  ┌──────────────┐    │      ┌──────────────┐
│  │ JWT Validation│   │      │   Service B   │
│  └──────────────┘    │      │              │
└──────────┬───────────┘      │  ┌────────┐  │
           │ 4. Forward       │  │  OPA   │  │
           │    Request       │  │Sidecar │  │
           ▼                  │  └────┬───┘  │
    ┌──────────────┐          └───────┼──────┘
    │   Services   │                  │
    │              │                  ▼
    │ ┌──────────┐ │          ┌──────────────┐
    │ │   OPA    │ │          │   Database   │
    │ │ Library  │ │          └──────────────┘
    │ └──────────┘ │
    └──────────────┘
```

A service asks OPA for a decision like this:

```
1. User authenticates with Keycloak → receives JWT
2. User requests resource from service
3. Service extracts JWT claims
4. Service queries OPA with:
   - JWT claims (user, roles, groups)
   - Resource being accessed
   - Action being performed
   - Additional context (time, location, etc.)
5. OPA evaluates policies and returns allow/deny decision
6. Service proceeds based on OPA's decision
```

Rules such as "users can only access resources in their department" or "managers can approve requests up to their spending limit" live in Rego. You can version them, test them apart from the services and update them without a redeploy.

For that to work, Keycloak has to put the claims the policies need (groups, departments, attributes) in the JWT. You also have to decide how each OPA instance gets policy updates.

OPA can run as a sidecar next to each service, as a shared cluster, or embedded as a library. The diagram shows the sidecar and the library.

## What you still need to know

Keycloak saves you from building authentication from scratch, though you still need to understand OAuth flows, token validation, and session management to configure and run it.

If you have one application with basic authentication, or you'd rather pay Auth0 or Okta than host this yourself, Keycloak is more than you need.
