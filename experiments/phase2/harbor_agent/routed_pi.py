"""
Harbor Pi subclass: upload host extensions into the trial and pass --extension.

Env:
  ROUTED_HARBOR_EXTENSIONS  os.pathsep-separated host file or directory paths

Does not fork Harbor — subclasses installed `harbor.agents.installed.pi.Pi`.
"""

from __future__ import annotations

import os
import shlex
from pathlib import Path
from typing import override

from harbor.agents.installed.pi import Pi, _REMOTE_PI_CONFIG_DIR
from harbor.environments.base import BaseEnvironment
from harbor.models.agent.context import AgentContext

_REMOTE_EXT_DIR = _REMOTE_PI_CONFIG_DIR / "extensions"

# Host env vars forwarded into trial execs (extension runs inside the container).
_FORWARD_ENV_KEYS = (
    "GEMINI_API_KEY",
    "ANTHROPIC_API_KEY",
    "OPENAI_API_KEY",
    "ROUTED_ENGINE",
    "ROUTED_BEST",
    "ROUTED_FORCE_VIRTUAL",
)


class RoutedPi(Pi):
    def _forward_env(self, env: dict[str, str] | None) -> dict[str, str] | None:
        merged = dict(env or {})
        for key in _FORWARD_ENV_KEYS:
            val = os.environ.get(key)
            if val:
                merged[key] = val
        # Point models config at the uploaded package when present.
        remote_models = (_REMOTE_EXT_DIR / "config" / "models.json").as_posix()
        merged.setdefault("ROUTED_HARNESS_MODELS", remote_models)
        return merged or env

    def _iter_host_paths(self) -> list[Path]:
        raw = os.environ.get("ROUTED_HARBOR_EXTENSIONS", "").strip()
        if not raw:
            return []
        out: list[Path] = []
        for part in raw.replace(";", os.pathsep).split(os.pathsep):
            p = Path(part.strip())
            if not p.exists():
                raise FileNotFoundError(f"ROUTED_HARBOR_EXTENSIONS missing: {p}")
            out.append(p)
        return out

    async def _upload_host_extensions(self, environment: BaseEnvironment) -> list[str]:
        hosts = self._iter_host_paths()
        if not hosts:
            return []

        await self.exec_as_agent(
            environment,
            command=f"mkdir -p {shlex.quote(_REMOTE_EXT_DIR.as_posix())}",
        )

        remotes: list[str] = []
        entrypoints: list[str] = []

        for host_path in hosts:
            files: list[tuple[Path, str]] = []
            if host_path.is_file():
                files.append((host_path, host_path.name))
                if host_path.suffix in {".ts", ".js"}:
                    entrypoints.append((_REMOTE_EXT_DIR / host_path.name).as_posix())
            else:
                for f in host_path.rglob("*"):
                    if not f.is_file():
                        continue
                    rel = f.relative_to(host_path).as_posix()
                    files.append((f, rel))
                # Prefer package entry index.ts / src/index.ts as --extension
                for candidate in ("index.ts", "src/index.ts"):
                    cpath = host_path / candidate
                    if cpath.is_file():
                        entrypoints.append((_REMOTE_EXT_DIR / candidate).as_posix())
                        break

            for local, rel in files:
                remote = (_REMOTE_EXT_DIR / rel).as_posix()
                parent = str(Path(remote).parent.as_posix())
                await self.exec_as_agent(
                    environment,
                    command=f"mkdir -p {shlex.quote(parent)}",
                )
                await self._upload_config_text(
                    environment,
                    content=local.read_text(encoding="utf-8"),
                    remote_path=remote,
                    filename=Path(rel).name,
                )
                await self.exec_as_agent(
                    environment,
                    command=f"chmod 644 {shlex.quote(remote)}",
                )
                remotes.append(remote)

        # --extension only needs entrypoints; other files sit beside them for imports
        return entrypoints or remotes

    @override
    async def run(
        self,
        instruction: str,
        environment: BaseEnvironment,
        context: AgentContext,
    ) -> None:
        staged = await self._upload_host_extensions(environment)
        if not staged:
            await super().run(instruction, environment, context)
            return

        if self.options.max_turns is None:
            self.options.max_turns = 6

        original_exec = self.exec_as_agent

        async def exec_as_agent(environment, command, env=None, cwd=None, timeout_sec=None):
            if "pi --print" in command or "--mode json" in command:
                ext_args = "".join(f"--extension {shlex.quote(p)} " for p in staged)
                needle = "--mode json "
                if needle in command and all(p not in command for p in staged):
                    command = command.replace(needle, f"{needle}{ext_args}", 1)
            return await original_exec(
                environment,
                command=command,
                env=self._forward_env(env),
                cwd=cwd,
                timeout_sec=timeout_sec,
            )

        self.exec_as_agent = exec_as_agent  # type: ignore[method-assign]
        try:
            await super().run(instruction, environment, context)
        finally:
            self.exec_as_agent = original_exec  # type: ignore[method-assign]
