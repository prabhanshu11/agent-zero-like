# Claude Code Enhancement Harness

A multi-agent orchestration system built on Claude Code's official features to achieve Agent Zero-like capabilities.

## Project Architecture

```
claude-harness/
├── .claude/           # Claude Code configuration
│   ├── agents/        # 10 specialized agent definitions
│   ├── skills/        # Reusable capabilities
│   ├── coordination/  # Multi-agent communication
│   ├── memory/        # Persistent learnings
│   └── settings.json  # Permissions and hooks
├── mcp-servers/       # Custom MCP tools
├── src/               # Python and TypeScript code
└── docker/            # Container configuration
```

## Available Agents

| Agent | Purpose | Tools |
|-------|---------|-------|
| researcher | Web/codebase research | Read, Glob, Grep, WebSearch |
| architect | System design | Read, Glob, Write, WebSearch |
| implementer | Code writing | Read, Write, Edit, Bash |
| reviewer | Code review | Read, Glob, Grep |
| tester | Test generation | Read, Write, Bash |
| debugger | Bug fixing | Read, Write, Edit, Bash |
| documenter | Documentation | Read, Write, Edit |
| refactorer | Code cleanup | Read, Write, Edit, Bash |
| security-auditor | Security scanning | Read, Glob, Grep, Bash |
| devops | CI/CD and infra | Read, Write, Edit, Bash |

## Coordination Protocol

Agents communicate via files in `.claude/coordination/`:

- `task-queue.md` - Central task list with priorities
- `shared-context.md` - Cross-agent knowledge base
- `agent-status.json` - Current agent states
- `results/` - Agent output files

## Usage

### Single Agent
```bash
# Use researcher for investigation
claude -p "Use the researcher agent to investigate authentication patterns"
```

### Multi-Agent Workflow
```bash
# Full development cycle
claude -p "Use researcher to analyze requirements, architect to design, implementer to code, tester to verify"
```

### Programmatic (Python)
```python
from claude_agent_sdk import query, ClaudeAgentOptions

async for message in query(
    prompt="Use the implementer agent to add a login feature",
    options=ClaudeAgentOptions(
        allowed_tools=["Read", "Write", "Edit", "Bash", "Task"]
    )
):
    print(message)
```

## Memory System

### Session Memory
- Stored in `.claude/memory/`
- Persists across sessions
- Categories: decisions, learnings, patterns, errors

### Shared Context
- `.claude/coordination/shared-context.md`
- Key architecture decisions
- Current project focus
- Active blockers

## Conventions

### File Naming
- Agent definitions: `lowercase-hyphenated.md`
- Task results: `TASK-XXX-[type].md`
- Memory files: `*.json`

### Task IDs
- Format: `TASK-XXX` (3-digit)
- Sequential numbering
- Referenced in task-queue.md

### Error Handling
- Log to `.claude/memory/errors.json`
- Update task status to "blocked"
- Create follow-up resolution task

## Active Context

@.claude/coordination/shared-context.md

## Security

- Agents follow principle of least privilege
- Dangerous commands blocked via hooks
- No hardcoded secrets
- All tool usage logged

## Quick Start

```bash
# 1. Navigate to project
cd /home/prabhanshu/claude-harness

# 2. Start Claude Code
claude

# 3. Try a multi-agent task
> Use the researcher agent to find best practices for error handling,
> then use the architect agent to design an error handling system
```
