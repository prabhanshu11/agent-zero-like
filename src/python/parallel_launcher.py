#!/usr/bin/env python3
"""
Parallel Agent Launcher

Spawns multiple Claude agents concurrently for multi-agent orchestration.
Implements Agent Zero-like parallel execution using the official Claude Agent SDK.

Usage:
    python parallel_launcher.py --agents researcher,architect --prompt "Design auth system"
    python parallel_launcher.py --workflow research_and_implement --prompt "Add caching"
"""

import asyncio
import argparse
import json
import os
from datetime import datetime
from pathlib import Path
from typing import Optional
from dataclasses import dataclass, asdict

# Will be available after: pip install claude-agent-sdk
try:
    from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition
    SDK_AVAILABLE = True
except ImportError:
    SDK_AVAILABLE = False
    print("Warning: claude-agent-sdk not installed. Run: pip install claude-agent-sdk")


@dataclass
class AgentResult:
    """Result from a single agent execution."""
    agent_name: str
    session_id: Optional[str]
    status: str  # success, error, timeout
    result: str
    duration_ms: int
    timestamp: str


@dataclass
class AgentConfig:
    """Configuration for an agent."""
    name: str
    description: str
    tools: list[str]
    model: str = "claude-sonnet-4-5"


# Agent configurations matching .claude/agents/*.md
AGENT_CONFIGS = {
    "researcher": AgentConfig(
        name="researcher",
        description="Deep research for web searches, codebase exploration, and information gathering",
        tools=["Read", "Glob", "Grep", "WebSearch", "WebFetch", "Task"]
    ),
    "architect": AgentConfig(
        name="architect",
        description="System design and architecture planning",
        tools=["Read", "Glob", "Grep", "Write", "WebSearch", "WebFetch"]
    ),
    "implementer": AgentConfig(
        name="implementer",
        description="Code implementation following designs",
        tools=["Read", "Write", "Edit", "Glob", "Grep", "Bash"]
    ),
    "reviewer": AgentConfig(
        name="reviewer",
        description="Code review for security, performance, and quality",
        tools=["Read", "Glob", "Grep"]
    ),
    "tester": AgentConfig(
        name="tester",
        description="Test generation and execution",
        tools=["Read", "Write", "Edit", "Glob", "Grep", "Bash"]
    ),
    "debugger": AgentConfig(
        name="debugger",
        description="Bug diagnosis and fixing",
        tools=["Read", "Write", "Edit", "Glob", "Grep", "Bash"]
    ),
    "documenter": AgentConfig(
        name="documenter",
        description="Documentation generation",
        tools=["Read", "Write", "Edit", "Glob", "Grep", "WebFetch"]
    ),
    "refactorer": AgentConfig(
        name="refactorer",
        description="Code cleanup and optimization",
        tools=["Read", "Write", "Edit", "Glob", "Grep", "Bash"]
    ),
    "security-auditor": AgentConfig(
        name="security-auditor",
        description="Security vulnerability scanning",
        tools=["Read", "Glob", "Grep", "Bash", "WebSearch"]
    ),
    "devops": AgentConfig(
        name="devops",
        description="CI/CD and infrastructure",
        tools=["Read", "Write", "Edit", "Glob", "Grep", "Bash"]
    ),
}

# Pre-defined workflows
WORKFLOWS = {
    "research_and_implement": ["researcher", "architect", "implementer"],
    "full_cycle": ["researcher", "architect", "implementer", "reviewer", "tester"],
    "review_and_fix": ["reviewer", "debugger", "tester"],
    "security_audit": ["security-auditor", "reviewer"],
    "documentation": ["researcher", "documenter"],
}


class ParallelAgentLauncher:
    """Orchestrates parallel agent execution."""

    def __init__(self,
                 working_dir: str = ".",
                 max_concurrent: int = 5,
                 timeout_seconds: int = 300):
        self.working_dir = Path(working_dir)
        self.max_concurrent = max_concurrent
        self.timeout_seconds = timeout_seconds
        self.coordination_dir = self.working_dir / ".claude" / "coordination"
        self.results_dir = self.coordination_dir / "results"
        self.results_dir.mkdir(parents=True, exist_ok=True)

    async def run_agent(self,
                        agent_name: str,
                        prompt: str,
                        context: Optional[str] = None) -> AgentResult:
        """Run a single agent and collect results."""

        if not SDK_AVAILABLE:
            return AgentResult(
                agent_name=agent_name,
                session_id=None,
                status="error",
                result="SDK not available",
                duration_ms=0,
                timestamp=datetime.now().isoformat()
            )

        config = AGENT_CONFIGS.get(agent_name)
        if not config:
            return AgentResult(
                agent_name=agent_name,
                session_id=None,
                status="error",
                result=f"Unknown agent: {agent_name}",
                duration_ms=0,
                timestamp=datetime.now().isoformat()
            )

        start_time = datetime.now()
        full_prompt = f"Use the {agent_name} agent: {prompt}"
        if context:
            full_prompt = f"Context: {context}\n\n{full_prompt}"

        try:
            session_id = None
            result_text = ""

            async for message in query(
                prompt=full_prompt,
                options=ClaudeAgentOptions(
                    allowed_tools=config.tools + ["Task"],
                    model=config.model,
                    cwd=str(self.working_dir)
                )
            ):
                # Capture session ID
                if hasattr(message, 'subtype') and message.subtype == 'init':
                    session_id = getattr(message, 'session_id', None)

                # Capture result
                if hasattr(message, 'result'):
                    result_text = message.result

            duration = (datetime.now() - start_time).total_seconds() * 1000

            return AgentResult(
                agent_name=agent_name,
                session_id=session_id,
                status="success",
                result=result_text,
                duration_ms=int(duration),
                timestamp=datetime.now().isoformat()
            )

        except asyncio.TimeoutError:
            duration = (datetime.now() - start_time).total_seconds() * 1000
            return AgentResult(
                agent_name=agent_name,
                session_id=None,
                status="timeout",
                result=f"Agent timed out after {self.timeout_seconds}s",
                duration_ms=int(duration),
                timestamp=datetime.now().isoformat()
            )

        except Exception as e:
            duration = (datetime.now() - start_time).total_seconds() * 1000
            return AgentResult(
                agent_name=agent_name,
                session_id=None,
                status="error",
                result=str(e),
                duration_ms=int(duration),
                timestamp=datetime.now().isoformat()
            )

    async def run_parallel(self,
                          agents: list[str],
                          prompt: str,
                          context: Optional[str] = None) -> list[AgentResult]:
        """Run multiple agents in parallel."""

        # Limit concurrency
        semaphore = asyncio.Semaphore(self.max_concurrent)

        async def run_with_semaphore(agent: str) -> AgentResult:
            async with semaphore:
                return await asyncio.wait_for(
                    self.run_agent(agent, prompt, context),
                    timeout=self.timeout_seconds
                )

        tasks = [run_with_semaphore(agent) for agent in agents]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        # Convert exceptions to error results
        final_results = []
        for i, result in enumerate(results):
            if isinstance(result, Exception):
                final_results.append(AgentResult(
                    agent_name=agents[i],
                    session_id=None,
                    status="error",
                    result=str(result),
                    duration_ms=0,
                    timestamp=datetime.now().isoformat()
                ))
            else:
                final_results.append(result)

        return final_results

    async def run_sequential(self,
                            agents: list[str],
                            prompt: str,
                            pass_context: bool = True) -> list[AgentResult]:
        """Run agents sequentially, optionally passing context between them."""

        results = []
        accumulated_context = ""

        for agent in agents:
            context = accumulated_context if pass_context else None
            result = await self.run_agent(agent, prompt, context)
            results.append(result)

            # Accumulate successful results as context for next agent
            if result.status == "success" and pass_context:
                accumulated_context += f"\n\n## {agent} Output:\n{result.result}"

        return results

    def save_results(self, results: list[AgentResult], task_id: str):
        """Save results to coordination directory."""

        output = {
            "task_id": task_id,
            "timestamp": datetime.now().isoformat(),
            "results": [asdict(r) for r in results],
            "summary": {
                "total": len(results),
                "success": sum(1 for r in results if r.status == "success"),
                "errors": sum(1 for r in results if r.status == "error"),
                "timeouts": sum(1 for r in results if r.status == "timeout"),
                "total_duration_ms": sum(r.duration_ms for r in results)
            }
        }

        output_path = self.results_dir / f"{task_id}-results.json"
        with open(output_path, 'w') as f:
            json.dump(output, f, indent=2)

        return output_path

    def update_agent_status(self, agent_name: str, status: str, task_id: Optional[str] = None):
        """Update agent status in coordination file."""

        status_file = self.coordination_dir / "agent-status.json"
        if status_file.exists():
            with open(status_file) as f:
                data = json.load(f)
        else:
            data = {"agents": {}, "metadata": {}}

        if agent_name not in data["agents"]:
            data["agents"][agent_name] = {}

        data["agents"][agent_name].update({
            "status": status,
            "currentTask": task_id,
            "lastActive": datetime.now().isoformat()
        })

        data["metadata"]["lastUpdated"] = datetime.now().isoformat()

        with open(status_file, 'w') as f:
            json.dump(data, f, indent=2)


async def main():
    parser = argparse.ArgumentParser(description="Parallel Agent Launcher")
    parser.add_argument("--agents", type=str, help="Comma-separated list of agents")
    parser.add_argument("--workflow", type=str, choices=WORKFLOWS.keys(),
                       help="Pre-defined workflow")
    parser.add_argument("--prompt", type=str, required=True, help="Task prompt")
    parser.add_argument("--parallel", action="store_true",
                       help="Run agents in parallel (default: sequential)")
    parser.add_argument("--dir", type=str, default=".", help="Working directory")
    parser.add_argument("--max-concurrent", type=int, default=5,
                       help="Max concurrent agents")
    parser.add_argument("--timeout", type=int, default=300,
                       help="Timeout in seconds per agent")
    parser.add_argument("--task-id", type=str,
                       help="Task ID for result tracking")

    args = parser.parse_args()

    # Determine agents to run
    if args.workflow:
        agents = WORKFLOWS[args.workflow]
    elif args.agents:
        agents = [a.strip() for a in args.agents.split(",")]
    else:
        print("Error: Specify --agents or --workflow")
        return

    # Validate agents
    invalid = [a for a in agents if a not in AGENT_CONFIGS]
    if invalid:
        print(f"Error: Unknown agents: {invalid}")
        print(f"Available: {list(AGENT_CONFIGS.keys())}")
        return

    # Create launcher
    launcher = ParallelAgentLauncher(
        working_dir=args.dir,
        max_concurrent=args.max_concurrent,
        timeout_seconds=args.timeout
    )

    # Generate task ID
    task_id = args.task_id or f"TASK-{datetime.now().strftime('%Y%m%d%H%M%S')}"

    print(f"Starting {len(agents)} agent(s): {agents}")
    print(f"Mode: {'parallel' if args.parallel else 'sequential'}")
    print(f"Task ID: {task_id}")
    print("-" * 50)

    # Run agents
    if args.parallel:
        results = await launcher.run_parallel(agents, args.prompt)
    else:
        results = await launcher.run_sequential(agents, args.prompt)

    # Save results
    output_path = launcher.save_results(results, task_id)

    # Print summary
    print("-" * 50)
    print("Results:")
    for r in results:
        status_icon = {"success": "[OK]", "error": "[ERR]", "timeout": "[TO]"}.get(r.status, "[?]")
        print(f"  {status_icon} {r.agent_name}: {r.duration_ms}ms")

    print(f"\nResults saved to: {output_path}")


if __name__ == "__main__":
    asyncio.run(main())
