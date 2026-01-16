# Claude Code Enhancement Harness - Docker Sandbox
#
# Provides isolated environment for agent execution with pre-installed tools.
#
# Build: docker build -t claude-harness:latest .
# Run:   docker run -it --rm -v $(pwd):/workspace claude-harness:latest

FROM node:20-bookworm-slim AS base

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    # Core utilities
    curl \
    wget \
    git \
    jq \
    tree \
    # Python
    python3 \
    python3-pip \
    python3-venv \
    # Build tools
    build-essential \
    # Security tools
    ca-certificates \
    gnupg \
    # Cleanup
    && rm -rf /var/lib/apt/lists/*

# Install Claude Code
RUN curl -fsSL https://claude.ai/install.sh | bash

# Create non-root user for security
RUN useradd -m -s /bin/bash claude && \
    mkdir -p /home/claude/.claude && \
    chown -R claude:claude /home/claude

# Set up Python virtual environment
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install Python dependencies
COPY src/python/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# Install Node.js dependencies globally
RUN npm install -g \
    @anthropic-ai/claude-agent-sdk \
    typescript \
    ts-node \
    ts-node-dev

# Create workspace directory
WORKDIR /workspace

# Copy harness configuration
COPY .claude/ /workspace/.claude/
COPY CLAUDE.md /workspace/CLAUDE.md
COPY src/ /workspace/src/

# Set ownership
RUN chown -R claude:claude /workspace

# Switch to non-root user
USER claude

# Environment variables
ENV HOME=/home/claude \
    CLAUDE_CODE_SANDBOX=1 \
    NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD claude --version || exit 1

# Default command
CMD ["bash"]
