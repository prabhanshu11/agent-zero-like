# Shared Context

Cross-agent knowledge base. All agents can read this file. Update with important discoveries, decisions, and learnings.

---

## Project Overview

**Name**: Claude Code Enhancement Harness
**Goal**: Achieve Agent Zero-like capabilities using official Claude Code features
**Status**: In Development

---

## Architecture Decisions

### AD-001: File-Based Agent Coordination
- **Decision**: Use file-based communication instead of in-memory state
- **Rationale**: Subagents are isolated by design; files persist across sessions
- **Date**: 2026-01-16

### AD-002: Principle of Least Privilege for Agents
- **Decision**: Each agent gets only the tools it needs
- **Rationale**: Security and preventing accidental modifications
- **Date**: 2026-01-16

---

## Key Patterns

### Pattern: Agent Handoff
When one agent completes work that another needs:
1. Write results to `.claude/coordination/results/`
2. Update task-queue.md with completion
3. Next agent reads from results directory

### Pattern: Memory Persistence
Important learnings go here. Session-specific context goes in memory/*.json

---

## Active Context

### Current Focus
- Setting up multi-agent orchestration infrastructure
- Creating 10 specialized agent definitions
- Establishing coordination protocol

### Recent Discoveries
<!-- Add important findings here -->

### Blockers
<!-- Add any blockers or issues -->

---

## Conventions

### Naming
- Agent files: lowercase-hyphenated.md
- Task IDs: TASK-XXX (3-digit)
- Result files: TASK-XXX-[type].md

### Communication
- Agents write to their designated output locations
- Agents read from shared-context.md and task-queue.md
- No direct agent-to-agent communication

### Error Handling
- Write errors to .claude/memory/errors.json
- Update task status to "blocked"
- Create follow-up task for resolution

---

## External Resources

### Documentation
- [Claude Code Subagents](https://code.claude.com/docs/en/sub-agents)
- [Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview)
- [claude-flow](https://github.com/ruvnet/claude-flow)

### MCP Servers in Use
- claude-flow: Swarm orchestration
- mcp-memory-keeper: Persistent context

---

## Changelog

### 2026-01-16
- Initial harness structure created
- 10 core agents defined
- Coordination protocol established
