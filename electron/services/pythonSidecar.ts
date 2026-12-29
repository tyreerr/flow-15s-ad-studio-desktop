import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { SidecarStatus, SidecarRunResult } from '../../shared/types';

const execFileAsync = promisify(execFile);

/**
 * Local Python Sidecar bridge for bundled deterministic short-video production scripts:
 * - match_vo_text.py (AV-Text Pairing & SRT alignment)
 * - build_matrix_variants.py (Strict N×M anti-duplication matrix expansion)
 * - batch.py (Hook test batch processor with content-hash caching)
 */
export class PythonSidecarService {
  private readonly sidecarDir: string;

  constructor(sidecarDir: string) {
    this.sidecarDir = sidecarDir;
  }

  getScriptsDir(): string {
    return path.join(this.sidecarDir, 'scripts');
  }

  getTemplatesDir(): string {
    return path.join(this.sidecarDir, 'templates');
  }

  async detectStatus(preferredPython = ''): Promise<SidecarStatus> {
    const candidates = [preferredPython, 'python3', 'python'].filter(Boolean);
    let pythonCmd = '';
    let pythonVersion = '';

    for (const cmd of candidates) {
      try {
        const { stdout, stderr } = await execFileAsync(cmd, ['--version']);
        const ver = (stdout || stderr).trim();
        if (ver.toLowerCase().includes('python')) {
          pythonCmd = cmd;
          pythonVersion = ver;
          break;
        }
      } catch {
        // Try next candidate
      }
    }

    const scriptsDir = this.getScriptsDir();
    const availableScripts = fs.existsSync(scriptsDir)
      ? fs.readdirSync(scriptsDir).filter((f) => f.endsWith('.py')).sort()
      : [];

    return {
      pythonAvailable: Boolean(pythonCmd),
      pythonCommand: pythonCmd || '未检测到 Python 3',
      pythonVersion: pythonVersion || '请安装 Python 3.10+ 或在设置中指定 python.exe 路径',
      scriptsDir,
      availableScripts,
    };
  }

  async runScript(
    scriptName: 'match_vo_text.py' | 'build_matrix_variants.py' | 'batch.py',
    args: string[],
    cwd: string,
    preferredPython = ''
  ): Promise<SidecarRunResult> {
    const status = await this.detectStatus(preferredPython);
    if (!status.pythonAvailable) {
      return {
        success: false,
        scriptName,
        stdout: '',
        stderr: status.pythonVersion,
        error: status.pythonVersion,
      };
    }

    const scriptPath = path.join(this.getScriptsDir(), scriptName);
    if (!fs.existsSync(scriptPath)) {
      return {
        success: false,
        scriptName,
        stdout: '',
        stderr: `Script not found: ${scriptPath}`,
        error: `内置脚本缺失：${scriptName}`,
      };
    }

    try {
      const { stdout, stderr } = await execFileAsync(status.pythonCommand, [scriptPath, ...args], {
        cwd,
        maxBuffer: 10 * 1024 * 1024,
      });
      return {
        success: true,
        scriptName,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
      };
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      return {
        success: false,
        scriptName,
        stdout: (e.stdout || '').trim(),
        stderr: (e.stderr || '').trim(),
        error: e.message || String(err),
      };
    }
  }
}
