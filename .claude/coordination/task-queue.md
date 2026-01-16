# Task Queue

Central queue for multi-agent coordination. Agents read from and write to this file to coordinate work.

## Queue Format

Tasks are listed in priority order. Each task has:
- **ID**: Unique identifier (TASK-XXX)
- **Status**: pending | in_progress | completed | blocked
- **Agent**: Which agent should handle this
- **Priority**: critical | high | medium | low
- **Dependencies**: Task IDs that must complete first

---

## Active Tasks

<!-- Add tasks here in the following format:

### TASK-001: [Task Title]
- **Status**: pending
- **Agent**: researcher
- **Priority**: high
- **Dependencies**: none
- **Description**: [What needs to be done]
- **Output**: [Where to write results]
- **Created**: [timestamp]
- **Updated**: [timestamp]

-->

### TASK-000: Initialize Harness
- **Status**: completed
- **Agent**: system
- **Priority**: critical
- **Dependencies**: none
- **Description**: Create initial directory structure and configuration
- **Output**: .claude/coordination/shared-context.md
- **Created**: 2026-01-16T00:00:00Z
- **Updated**: 2026-01-16T00:00:00Z

---

## Completed Tasks

<!-- Move completed tasks here for reference -->

---

## Task Templates

### Research Task
```markdown
### TASK-XXX: Research [Topic]
- **Status**: pending
- **Agent**: researcher
- **Priority**: medium
- **Dependencies**: none
- **Description**: Investigate [topic] and document findings
- **Output**: .claude/coordination/results/TASK-XXX-research.md
```

### Implementation Task
```markdown
### TASK-XXX: Implement [Feature]
- **Status**: pending
- **Agent**: implementer
- **Priority**: medium
- **Dependencies**: TASK-YYY (design)
- **Description**: Implement [feature] according to design spec
- **Output**: [file paths to create/modify]
```

### Review Task
```markdown
### TASK-XXX: Review [Component]
- **Status**: pending
- **Agent**: reviewer
- **Priority**: medium
- **Dependencies**: TASK-YYY (implementation)
- **Description**: Code review for [component]
- **Output**: .claude/coordination/results/TASK-XXX-review.md
```

---

## Queue Management

### Adding a Task
1. Generate next TASK-XXX ID
2. Fill in task template
3. Add to "Active Tasks" section
4. Update agent-status.json if assigning

### Completing a Task
1. Update status to "completed"
2. Move to "Completed Tasks" section
3. Write results to output location
4. Update shared-context.md if relevant
5. Check for dependent tasks to unblock

### Blocking a Task
1. Update status to "blocked"
2. Add blocking reason
3. Create dependency task if needed
