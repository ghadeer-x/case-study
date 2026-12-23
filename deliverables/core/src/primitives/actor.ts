/**
 * Verified caller identity bound by the host session (never supplied by a tool payload or SDK request).
 *
 * Server & Agent Auth Alignment (simulated locally; cryptographic enforcement runs on the backend):
 * - Human interactive sessions omit `actorKind` (defaults to `'human'`) and `agent`.
 * - **WAG (Workload Authorization Grant — draft-carleton-workload-authz-grant / RFC 7523):**
 *   An autonomous agent authenticates with its own immutable opaque `sub` (`actorId`), `actorKind: 'workload'`,
 *   and `agent.protocol = 'wag'` after exchanging a short-lived signed `oauth-wag+jwt` assertion (≤ 45s, no refresh
 *   tokens) against a registered platform issuer. Raw tokens stay in the vault proxy and never enter tool inputs.
 * - **MCP Authorization (OAuth 2.1 — user-delegated agent access):**
 *   The host acts as an OAuth 2.1 Resource Server (RFC 9728 metadata, RFC 8707 audience binding, RFC 9207 issuer ID,
 *   PKCE S256, CIMD HTTPS `client_id`). The agent carries `actorId` of the delegating user alongside
 *   `agent: { protocol: 'mcp_oauth', issuer, clientId, delegatedBy }`, and effective access is attenuated by token scopes.
 *
 * Note: Local IndexedDB checks simulate server business rules and audit attribution; they are not cryptographic security
 * against someone who controls the local device.
 * @module
 */
export type ActorKind = 'human' | 'workload'

export type AgentAuth = Readonly<{
  /** `'wag'` for autonomous per-agent identity; `'mcp_oauth'` for user-delegated OAuth 2.1 access. */
  protocol: 'wag' | 'mcp_oauth'
  /** Registered Authorization Server / agent platform issuer URL (`iss`). */
  issuer: string
  /** OAuth `client_id` (e.g., CIMD HTTPS URL for MCP OAuth 2.1) or workload platform identifier. */
  clientId?: string
  /** Delegating human actor ID when acting on behalf of a user (`mcp_oauth`). */
  delegatedBy?: string
}>

/** An actor is local to a tenant. Personal workspaces have no tenant. */
export type Identity = Readonly<{
  actorId?: string
  tenantId?: string
  /** Direct and ancestor groups in the order supplied by the verified session. */
  groupIds?: readonly string[]
  /** Defaults to `'human'` when omitted. Autonomous WAG agents carry `'workload'`. */
  actorKind?: ActorKind
  /** Present when the verified caller is an autonomous or user-delegated agent. */
  agent?: AgentAuth
}>
export type Actor = Identity & { readonly actorId: string }

function sameAgent(a: AgentAuth | undefined, b: AgentAuth | undefined) {
  if (!a && !b) return true
  return !!a && !!b && a.protocol === b.protocol && a.issuer === b.issuer &&
    a.clientId === b.clientId && a.delegatedBy === b.delegatedBy
}

export function sameActor(bound: Actor, caller: Identity) {
  const groups = caller.groupIds ?? []
  const actual = bound.groupIds ?? []
  return bound.actorId === caller.actorId && bound.tenantId === caller.tenantId &&
    (bound.actorKind ?? 'human') === (caller.actorKind ?? 'human') &&
    sameAgent(bound.agent, caller.agent) &&
    groups.length === actual.length && actual.every((id, index) => id === groups[index])
}
