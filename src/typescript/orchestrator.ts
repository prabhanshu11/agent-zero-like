/**
 * Claude Agent Orchestrator
 *
 * TypeScript wrapper for multi-agent orchestration using the Claude Agent SDK.
 * Provides full hook support, session management, and agent coordination.
 *
 * Usage:
 *   npx ts-node orchestrator.ts --agents researcher,architect --prompt "Design API"
 *   npx ts-node orchestrator.ts --workflow full_cycle --prompt "Add auth"
 */

import { query, ClaudeAgentOptions, AgentDefinition, HookCallback } from "@anthropic-ai/claude-agent-sdk";
import * as fs from "fs";
import * as path from "path";

// Agent configuration interface
interface AgentConfig {
  name: string;
  description: string;
  tools: string[];
  model?: string;
}

// Result from agent execution
interface AgentResult {
  agentName: string;
  sessionId: string | null;
  status: "success" | "error" | "timeout";
  result: string;
  durationMs: number;
  timestamp: string;
}

// Pre-defined agent configurations
const AGENT_CONFIGS: Record<string, AgentConfig> = {
  researcher: {
    name: "researcher",
    description: "Deep research for web searches, codebase exploration, and information gathering",
    tools: ["Read", "Glob", "Grep", "WebSearch", "WebFetch", "Task"],
  },
  architect: {
    name: "architect",
    description: "System design and architecture planning",
    tools: ["Read", "Glob", "Grep", "Write", "WebSearch", "WebFetch"],
  },
  implementer: {
    name: "implementer",
    description: "Code implementation following designs",
    tools: ["Read", "Write", "Edit", "Glob", "Grep", "Bash"],
  },
  reviewer: {
    name: "reviewer",
    description: "Code review for security, performance, and quality",
    tools: ["Read", "Glob", "Grep"],
  },
  tester: {
    name: "tester",
    description: "Test generation and execution",
    tools: ["Read", "Write", "Edit", "Glob", "Grep", "Bash"],
  },
  debugger: {
    name: "debugger",
    description: "Bug diagnosis and fixing",
    tools: ["Read", "Write", "Edit", "Glob", "Grep", "Bash"],
  },
  documenter: {
    name: "documenter",
    description: "Documentation generation",
    tools: ["Read", "Write", "Edit", "Glob", "Grep", "WebFetch"],
  },
  refactorer: {
    name: "refactorer",
    description: "Code cleanup and optimization",
    tools: ["Read", "Write", "Edit", "Glob", "Grep", "Bash"],
  },
  "security-auditor": {
    name: "security-auditor",
    description: "Security vulnerability scanning",
    tools: ["Read", "Glob", "Grep", "Bash", "WebSearch"],
  },
  devops: {
    name: "devops",
    description: "CI/CD and infrastructure",
    tools: ["Read", "Write", "Edit", "Glob", "Grep", "Bash"],
  },
};

// Pre-defined workflows
const WORKFLOWS: Record<string, string[]> = {
  research_and_implement: ["researcher", "architect", "implementer"],
  full_cycle: ["researcher", "architect", "implementer", "reviewer", "tester"],
  review_and_fix: ["reviewer", "debugger", "tester"],
  security_audit: ["security-auditor", "reviewer"],
  documentation: ["researcher", "documenter"],
};

/**
 * Hook: Audit Logger
 * Logs all tool usage for debugging and learning
 */
const auditLoggerHook: HookCallback = async (input) => {
  const toolName = (input as any).tool_name;
  const timestamp = new Date().toISOString();
  const logEntry = `${timestamp} | ${toolName}\n`;

  const logPath = path.join(process.cwd(), ".claude", "cache", "audit.log");
  fs.appendFileSync(logPath, logEntry);

  return {};
};

/**
 * Hook: Security Validator
 * Blocks dangerous operations before execution
 */
const securityValidatorHook: HookCallback = async (input) => {
  const toolInput = (input as any).tool_input;
  const toolName = (input as any).tool_name;

  if (toolName === "Bash") {
    const command = toolInput?.command || "";
    const dangerousPatterns = [
      /rm\s+-rf\s+[\/~]/,
      /sudo\s+/,
      /chmod\s+777/,
      />\s*\/etc\//,
      /curl.*\|\s*bash/,
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(command)) {
        return {
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: `Dangerous command blocked: ${pattern}`,
          },
        };
      }
    }
  }

  return {};
};

/**
 * Orchestrator class for multi-agent coordination
 */
class AgentOrchestrator {
  private workingDir: string;
  private maxConcurrent: number;
  private timeoutMs: number;
  private coordinationDir: string;
  private resultsDir: string;

  constructor(options: {
    workingDir?: string;
    maxConcurrent?: number;
    timeoutMs?: number;
  } = {}) {
    this.workingDir = options.workingDir || process.cwd();
    this.maxConcurrent = options.maxConcurrent || 5;
    this.timeoutMs = options.timeoutMs || 300000;
    this.coordinationDir = path.join(this.workingDir, ".claude", "coordination");
    this.resultsDir = path.join(this.coordinationDir, "results");

    // Ensure directories exist
    fs.mkdirSync(this.resultsDir, { recursive: true });
  }

  /**
   * Run a single agent
   */
  async runAgent(
    agentName: string,
    prompt: string,
    context?: string
  ): Promise<AgentResult> {
    const config = AGENT_CONFIGS[agentName];
    if (!config) {
      return {
        agentName,
        sessionId: null,
        status: "error",
        result: `Unknown agent: ${agentName}`,
        durationMs: 0,
        timestamp: new Date().toISOString(),
      };
    }

    const startTime = Date.now();
    let fullPrompt = `Use the ${agentName} agent: ${prompt}`;
    if (context) {
      fullPrompt = `Context: ${context}\n\n${fullPrompt}`;
    }

    try {
      let sessionId: string | null = null;
      let resultText = "";

      for await (const message of query({
        prompt: fullPrompt,
        options: {
          allowedTools: [...config.tools, "Task"],
          model: config.model || "claude-sonnet-4-5",
          cwd: this.workingDir,
          hooks: {
            PreToolUse: [{ matcher: "Bash", hooks: [securityValidatorHook] }],
            PostToolUse: [{ hooks: [auditLoggerHook] }],
          },
        },
      })) {
        // Capture session ID from init message
        if ((message as any).type === "system" && (message as any).subtype === "init") {
          sessionId = (message as any).session_id;
        }

        // Capture final result
        if ("result" in message) {
          resultText = (message as any).result;
        }
      }

      return {
        agentName,
        sessionId,
        status: "success",
        result: resultText,
        durationMs: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        agentName,
        sessionId: null,
        status: "error",
        result: String(error),
        durationMs: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Run multiple agents in parallel
   */
  async runParallel(
    agents: string[],
    prompt: string,
    context?: string
  ): Promise<AgentResult[]> {
    // Limit concurrency using a simple semaphore pattern
    const results: AgentResult[] = [];
    const running: Promise<void>[] = [];

    for (const agent of agents) {
      const task = (async () => {
        const result = await this.runAgent(agent, prompt, context);
        results.push(result);
      })();

      running.push(task);

      // If we've hit max concurrent, wait for one to finish
      if (running.length >= this.maxConcurrent) {
        await Promise.race(running);
      }
    }

    // Wait for all remaining
    await Promise.all(running);

    return results;
  }

  /**
   * Run agents sequentially, passing context between them
   */
  async runSequential(
    agents: string[],
    prompt: string,
    passContext: boolean = true
  ): Promise<AgentResult[]> {
    const results: AgentResult[] = [];
    let accumulatedContext = "";

    for (const agent of agents) {
      const context = passContext ? accumulatedContext : undefined;
      const result = await this.runAgent(agent, prompt, context);
      results.push(result);

      // Accumulate successful results
      if (result.status === "success" && passContext) {
        accumulatedContext += `\n\n## ${agent} Output:\n${result.result}`;
      }
    }

    return results;
  }

  /**
   * Save results to coordination directory
   */
  saveResults(results: AgentResult[], taskId: string): string {
    const output = {
      taskId,
      timestamp: new Date().toISOString(),
      results,
      summary: {
        total: results.length,
        success: results.filter((r) => r.status === "success").length,
        errors: results.filter((r) => r.status === "error").length,
        timeouts: results.filter((r) => r.status === "timeout").length,
        totalDurationMs: results.reduce((sum, r) => sum + r.durationMs, 0),
      },
    };

    const outputPath = path.join(this.resultsDir, `${taskId}-results.json`);
    fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));

    return outputPath;
  }

  /**
   * Update agent status in coordination file
   */
  updateAgentStatus(agentName: string, status: string, taskId?: string): void {
    const statusFile = path.join(this.coordinationDir, "agent-status.json");
    let data: any = { agents: {}, metadata: {} };

    if (fs.existsSync(statusFile)) {
      data = JSON.parse(fs.readFileSync(statusFile, "utf-8"));
    }

    if (!data.agents[agentName]) {
      data.agents[agentName] = {};
    }

    data.agents[agentName] = {
      ...data.agents[agentName],
      status,
      currentTask: taskId || null,
      lastActive: new Date().toISOString(),
    };

    data.metadata.lastUpdated = new Date().toISOString();

    fs.writeFileSync(statusFile, JSON.stringify(data, null, 2));
  }
}

/**
 * CLI entry point
 */
async function main() {
  const args = process.argv.slice(2);

  // Parse arguments
  let agents: string[] = [];
  let prompt = "";
  let parallel = false;
  let workingDir = process.cwd();
  let taskId = `TASK-${Date.now()}`;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--agents":
        agents = args[++i].split(",").map((a) => a.trim());
        break;
      case "--workflow":
        const workflow = args[++i];
        agents = WORKFLOWS[workflow] || [];
        if (agents.length === 0) {
          console.error(`Unknown workflow: ${workflow}`);
          console.error(`Available: ${Object.keys(WORKFLOWS).join(", ")}`);
          process.exit(1);
        }
        break;
      case "--prompt":
        prompt = args[++i];
        break;
      case "--parallel":
        parallel = true;
        break;
      case "--dir":
        workingDir = args[++i];
        break;
      case "--task-id":
        taskId = args[++i];
        break;
      case "--help":
        console.log(`
Claude Agent Orchestrator

Usage:
  npx ts-node orchestrator.ts [options]

Options:
  --agents <list>     Comma-separated list of agents
  --workflow <name>   Pre-defined workflow (${Object.keys(WORKFLOWS).join(", ")})
  --prompt <text>     Task prompt (required)
  --parallel          Run agents in parallel (default: sequential)
  --dir <path>        Working directory
  --task-id <id>      Task ID for tracking
  --help              Show this help

Examples:
  npx ts-node orchestrator.ts --agents researcher,architect --prompt "Design auth"
  npx ts-node orchestrator.ts --workflow full_cycle --prompt "Add caching" --parallel
        `);
        process.exit(0);
    }
  }

  if (!prompt) {
    console.error("Error: --prompt is required");
    process.exit(1);
  }

  if (agents.length === 0) {
    console.error("Error: Specify --agents or --workflow");
    process.exit(1);
  }

  // Validate agents
  const invalid = agents.filter((a) => !AGENT_CONFIGS[a]);
  if (invalid.length > 0) {
    console.error(`Unknown agents: ${invalid.join(", ")}`);
    console.error(`Available: ${Object.keys(AGENT_CONFIGS).join(", ")}`);
    process.exit(1);
  }

  // Create orchestrator
  const orchestrator = new AgentOrchestrator({ workingDir });

  console.log(`Starting ${agents.length} agent(s): ${agents.join(", ")}`);
  console.log(`Mode: ${parallel ? "parallel" : "sequential"}`);
  console.log(`Task ID: ${taskId}`);
  console.log("-".repeat(50));

  // Run agents
  const results = parallel
    ? await orchestrator.runParallel(agents, prompt)
    : await orchestrator.runSequential(agents, prompt);

  // Save results
  const outputPath = orchestrator.saveResults(results, taskId);

  // Print summary
  console.log("-".repeat(50));
  console.log("Results:");
  for (const r of results) {
    const icon = { success: "[OK]", error: "[ERR]", timeout: "[TO]" }[r.status] || "[?]";
    console.log(`  ${icon} ${r.agentName}: ${r.durationMs}ms`);
  }

  console.log(`\nResults saved to: ${outputPath}`);
}

main().catch(console.error);
