import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, clipboard, dialog, ipcMain, session, shell } from 'electron';
import type {
  AdProject,
  AppSettings,
  ArmedSlotTarget,
  AssemblyOptions,
  BusinessLineId,
  LongformClip,
  MatrixVariantItem,
  SkuProfile,
  WorkbenchJob,
} from '../shared/types';
import { StoreService } from './services/storeService';
import { MarketService } from './services/marketService';
import { buildSingleBeatReplacementPrompt, generateOrthogonalScripts } from './services/scriptEngine';
import { FlowWebBridgeService, type CapturedAssetEvent } from './services/flowBridge';
import { checkFfmpegAvailable, runSegmentedAssembly } from './services/ffmpegPipeline';
import { exportEvidenceHtmlReport, runSixDimensionAudit } from './services/auditEngine';
import { exportMatrixSpecFile } from './services/matrixEngine';
import { ParallelJobQueue } from './services/jobQueue';
import { PythonSidecarService } from './services/pythonSidecar';
import { runChunkedRender } from './services/chunkedRenderEngine';

let mainWindow: BrowserWindow | null = null;
let store: StoreService;
let markets: MarketService;
let flowBridge: FlowWebBridgeService;
let jobQueue: ParallelJobQueue;
let pythonSidecar: PythonSidecarService;

function resolveMarketsDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'markets');
  }
  return path.resolve(__dirname, '../../markets');
}

function resolveSidecarDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'sidecar');
  }
  return path.resolve(__dirname, '../../sidecar');
}

function broadcastProjects(): void {
  mainWindow?.webContents.send('projects:updated', store.listProjects());
}

function broadcastJobs(jobs: WorkbenchJob[]): void {
  mainWindow?.webContents.send('jobs:updated', jobs);
}

function broadcastCapturedAsset(evt: CapturedAssetEvent): void {
  const project = store.getProject(evt.target.projectId);
  if (project) {
    const script = project.scripts.find((s) => s.id === evt.target.scriptId);
    if (script) {
      if (evt.target.kind === 'keyframe' && evt.target.index) {
        const kf = script.keyframes.find((k) => k.index === evt.target.index);
        if (kf) {
          kf.assetPath = evt.savedPath;
          kf.status = 'ready';
        }
      } else if (evt.target.kind === 'beat' && evt.target.index) {
        const beat = script.beats.find((b) => b.index === evt.target.index);
        if (beat) {
          beat.assetPath = evt.savedPath;
          beat.isReplacedBeat = true;
          beat.status = 'ready';
        }
      } else if (evt.target.kind === 'rawVideo') {
        script.rawVideoPath = evt.savedPath;
      }
      store.saveProject(project);
      broadcastProjects();
    }
  }
  mainWindow?.webContents.send('flow:assetCaptured', evt);
}

function buildStandaloneHtmlWorkbench(project: AdProject): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const scriptsJson = JSON.stringify(project.scripts).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(project.name)} — 15s Prompt 一键复制工作台</title>
<style>
body{margin:0;background:#020617;color:#e2e8f0;font-family:'Segoe UI',system-ui,sans-serif;padding:24px;}
.wrap{max-width:1100px;margin:0 auto;}
.tabs{display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;}
button{cursor:pointer;border:1px solid #334155;background:#0f172a;color:#e2e8f0;padding:8px 14px;border-radius:8px;font-size:13px;}
button.active{background:#4f46e5;border-color:#6366f1;color:#fff;}
button.copy{background:#1e293b;padding:4px 10px;font-size:12px;}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;}
.card{background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:14px;}
pre{white-space:pre-wrap;background:#020617;padding:10px;border-radius:8px;font-size:12px;line-height:1.5;margin:8px 0 0;}
.row{display:flex;justify-content:space-between;align-items:center;gap:8px;}
</style>
</head>
<body>
<div class="wrap">
  <h2>${esc(project.name)} — Prompt 一键复制工作台</h2>
  <p style="color:#94a3b8;font-size:13px;">SKU: ${esc(project.sku.skuCode)} | 规格: ${esc(project.sku.concentrationOrSpec)} | 目标市场: ${esc(project.sku.targetMarketId.toUpperCase())}</p>
  <div id="tabs" class="tabs"></div>
  <div id="content"></div>
</div>
<script>
const scripts = ${scriptsJson};
let active = 0;
function copyText(txt, btn){navigator.clipboard.writeText(txt).then(()=>{const o=btn.textContent;btn.textContent='Copied!';setTimeout(()=>btn.textContent=o,1400);});}
function render(){
  const tabs=document.getElementById('tabs');
  tabs.innerHTML='';
  scripts.forEach((s,i)=>{
    const b=document.createElement('button');
    b.textContent=s.angleTitle;
    if(i===active) b.className='active';
    b.onclick=()=>{active=i;render();};
    tabs.appendChild(b);
  });
  const s=scripts[active];
  if(!s) return;
  const c=document.getElementById('content');
  c.innerHTML='<div class="grid" id="kfs"></div><div class="card"><div class="row"><strong>15s Flow / Omni Video Prompt</strong><button class="copy" id="copyVp">Copy</button></div><pre id="vp"></pre></div>';
  document.getElementById('vp').textContent=s.videoPrompt;
  document.getElementById('copyVp').onclick=(e)=>copyText(s.videoPrompt,e.target);
  const kfs=document.getElementById('kfs');
  s.keyframes.forEach(kf=>{
    const d=document.createElement('div');
    d.className='card';
    d.innerHTML='<div class="row"><strong>'+kf.label+' ('+kf.timeRange+')</strong><button class="copy">Copy</button></div><pre></pre>';
    d.querySelector('pre').textContent=kf.prompt;
    d.querySelector('button').onclick=(e)=>copyText(kf.prompt,e.target);
    kfs.appendChild(d);
  });
}
render();
</script>
</body>
</html>`;
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 940,
    minWidth: 1200,
    minHeight: 740,
    backgroundColor: '#020617',
    title: 'Flow 15s Ad Studio — 多产品并行短视频制作工作台',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (!app.isPackaged) {
    void mainWindow.loadURL('http://localhost:5173');
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('settings:get', () => store.getSettings());
  ipcMain.handle('settings:save', (_evt, patch: Partial<AppSettings>) => {
    const saved = store.saveSettings(patch);
    jobQueue.setMaxConcurrency(saved.maxConcurrency || 3);
    flowBridge.configure({
      watchDir: saved.downloadsWatchDir,
      workDir: saved.workDir,
      onCaptured: broadcastCapturedAsset,
    });
    if (saved.proxyUrl) {
      void session.defaultSession.setProxy({ proxyRules: saved.proxyUrl });
    }
    return saved;
  });

  ipcMain.handle('ffmpeg:check', () => checkFfmpegAvailable(store.getSettings().ffmpegPath || 'ffmpeg'));

  ipcMain.handle('markets:list', () => markets.listMarkets());
  ipcMain.handle('markets:save', (_evt, id: string, rawMarkdown: string) => markets.saveMarket(id, rawMarkdown));

  ipcMain.handle('projects:list', () => store.listProjects());
  ipcMain.handle('projects:save', (_evt, project: AdProject) => {
    const saved = store.saveProject(project);
    broadcastProjects();
    return saved;
  });
  ipcMain.handle('projects:delete', (_evt, projectId: string) => {
    store.deleteProject(projectId);
    broadcastProjects();
  });

  ipcMain.handle('stage1:generateScripts', async (_evt, sku: SkuProfile, marketId: string) => {
    const market = markets.getMarket(marketId) || markets.listMarkets()[0];
    if (!market) throw new Error(`Market pack not found: ${marketId}`);
    return generateOrthogonalScripts(sku, market, store.getSettings());
  });

  ipcMain.handle(
    'stage3:singleBeatPrompt',
    (_evt, sku: SkuProfile, beatIndex: 1 | 2 | 3 | 4, defectReason: string) =>
      buildSingleBeatReplacementPrompt(sku, beatIndex, defectReason)
  );

  ipcMain.handle('stage1:exportHtmlWorkbench', (_evt, projectId: string) => {
    const project = store.getProject(projectId);
    if (!project) throw new Error('Project not found');
    const outDir = path.join(store.getSettings().workDir, project.id);
    fs.mkdirSync(outDir, { recursive: true });
    const filePath = path.join(outDir, `${project.sku.skuCode || 'SKU'}_prompt_workbench.html`);
    fs.writeFileSync(filePath, buildStandaloneHtmlWorkbench(project), 'utf-8');
    shell.showItemInFolder(filePath);
    return { filePath };
  });

  ipcMain.handle(
    'files:saveUploadedImage',
    (_evt, projectId: string, slot: 'ref' | 'packshot', fileName: string, base64Data: string) => {
      const assetsDir = path.join(store.getSettings().workDir, projectId, 'sku_assets');
      fs.mkdirSync(assetsDir, { recursive: true });
      const ext = path.extname(fileName).toLowerCase() || '.png';
      const savedPath = path.join(assetsDir, `${slot}_${Date.now()}${ext}`);
      const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      fs.writeFileSync(savedPath, Buffer.from(cleanBase64, 'base64'));
      const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
      return { savedPath, previewUrl: `data:${mime};base64,${cleanBase64}` };
    }
  );

  // Parallel Job Queue IPCs
  ipcMain.handle('jobs:list', () => jobQueue.listJobs());
  ipcMain.handle('jobs:clearFinished', () => jobQueue.clearFinished());

  ipcMain.handle('jobs:enqueueBatchScripts', (_evt, projectIds: string[]) => {
    const created: WorkbenchJob[] = [];
    for (const pid of projectIds) {
      const proj = store.getProject(pid);
      if (!proj) continue;
      const job = jobQueue.enqueue({
        projectId: proj.id,
        projectName: proj.name,
        kind: 'stage1-scripts',
        label: `生成 3 套正交脚本 (${proj.sku.targetMarketId.toUpperCase()})`,
        runner: async (updateProgress) => {
          updateProgress(30, '正在注入国家文化包并调用脚本引擎...');
          const market = markets.getMarket(proj.sku.targetMarketId) || markets.listMarkets()[0];
          const res = await generateOrthogonalScripts(proj.sku, market, store.getSettings());
          updateProgress(85, '正在保存 3 套脚本与字幕时间轴...');
          const latest = store.getProject(proj.id) || proj;
          store.saveProject({ ...latest, scripts: res.scripts });
          broadcastProjects();
          return `已产出 ${res.scripts.length} 套脚本（${res.usedFallback ? '离线模板' : '实时大模型'}）`;
        },
      });
      created.push(job);
    }
    return created;
  });

  ipcMain.handle('jobs:enqueueAssembly', (_evt, options: AssemblyOptions) => {
    const proj = store.getProject(options.projectId);
    if (!proj) throw new Error('Project not found');
    const script = proj.scripts.find((s) => s.id === options.scriptId);
    if (!script) throw new Error('Script not found');

    return jobQueue.enqueue({
      projectId: proj.id,
      projectName: proj.name,
      scriptId: script.id,
      scriptAngle: script.angle,
      kind: 'stage4-assembly',
      label: `FFmpeg 分段合成 (Script ${script.angle})`,
      runner: async (updateProgress) => {
        updateProgress(25, '正在分段编码 seg1..segN + 安全区 ASS...');
        const latestProj = store.getProject(options.projectId) || proj;
        const latestScript = latestProj.scripts.find((s) => s.id === options.scriptId) || script;
        const market = markets.getMarket(latestProj.sku.targetMarketId) || markets.listMarkets()[0];
        const res = await runSegmentedAssembly(latestScript, latestProj.sku, market, options, store.getSettings());
        if (!res.success) {
          throw new Error(res.error || 'FFmpeg 合成失败');
        }
        updateProgress(90, '正在归档成片与 1fps 接触表...');
        latestScript.assembledVideoPath = res.outputVideoPath;
        latestScript.endcardPath = res.endcardPath;
        latestScript.contactSheetPath = res.contactSheetPath;
        store.saveProject(latestProj);
        broadcastProjects();
        return `成片已导出：${path.basename(res.outputVideoPath || 'final_15s.mp4')}`;
      },
    });
  });

  ipcMain.handle('jobs:enqueueAudit', (_evt, projectId: string, scriptId: string) => {
    const proj = store.getProject(projectId);
    if (!proj) throw new Error('Project not found');
    const script = proj.scripts.find((s) => s.id === scriptId);
    if (!script) throw new Error('Script not found');

    return jobQueue.enqueue({
      projectId: proj.id,
      projectName: proj.name,
      scriptId: script.id,
      scriptAngle: script.angle,
      kind: 'stage5-audit',
      label: `六维发布前审核 (Script ${script.angle})`,
      runner: async (updateProgress) => {
        updateProgress(40, '正在执行六维规格、本土词库与合规核查...');
        const latestProj = store.getProject(projectId) || proj;
        const latestScript = latestProj.scripts.find((s) => s.id === scriptId) || script;
        const market = markets.getMarket(latestProj.sku.targetMarketId) || markets.listMarkets()[0];
        const report = await runSixDimensionAudit(latestScript, latestProj.sku, market, store.getSettings());
        latestScript.auditReport = report;
        store.saveProject(latestProj);
        broadcastProjects();
        return `审核完成：致命 ${report.counts['致命']} / 中等 ${report.counts['中等']} / 正确 ${report.counts['正确']}`;
      },
    });
  });

  ipcMain.handle('flow:armSlot', (_evt, target: ArmedSlotTarget | null) => {
    const armed = flowBridge.armSlot(target);
    return { armed, statusText: flowBridge.describeStatus() };
  });

  ipcMain.handle('flow:status', () => ({
    armed: flowBridge.getArmedSlot(),
    statusText: flowBridge.describeStatus(),
  }));

  ipcMain.handle(
    'dialog:pickFile',
    async (_evt, filters: Array<{ name: string; extensions: string[] }>) => {
      const res = await dialog.showOpenDialog({
        properties: ['openFile'],
        filters,
      });
      return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
    }
  );

  ipcMain.handle('flow:importAsset', (_evt, sourceFilePath: string, target: ArmedSlotTarget) => {
    const captured = flowBridge.archiveAssetToProject(sourceFilePath, target);
    if (captured) broadcastCapturedAsset(captured);
    return captured;
  });

  ipcMain.handle('shell:reveal', (_evt, filePath: string) => {
    if (filePath) shell.showItemInFolder(filePath);
  });

  ipcMain.handle('shell:openExternal', (_evt, url: string) => shell.openExternal(url));
  ipcMain.handle('clipboard:writeText', (_evt, text: string) => clipboard.writeText(text));

  ipcMain.handle('stage4:assemble', async (_evt, options: AssemblyOptions) => {
    const project = store.getProject(options.projectId);
    if (!project) return { success: false, logs: [], error: 'Project not found' };
    const script = project.scripts.find((s) => s.id === options.scriptId);
    if (!script) return { success: false, logs: [], error: 'Script not found' };
    const market = markets.getMarket(project.sku.targetMarketId) || markets.listMarkets()[0];
    const result = await runSegmentedAssembly(script, project.sku, market, options, store.getSettings());
    if (result.success) {
      script.assembledVideoPath = result.outputVideoPath;
      script.cleanMasterPath = result.cleanMasterPath;
      script.deliveryDir = result.deliveryDir;
      script.endcardPath = result.endcardPath;
      script.contactSheetPath = result.contactSheetPath;
      store.saveProject(project);
      broadcastProjects();
    }
    return result;
  });

  ipcMain.handle('stage5:audit', async (_evt, projectId: string, scriptId: string) => {
    const project = store.getProject(projectId);
    if (!project) throw new Error('Project not found');
    const script = project.scripts.find((s) => s.id === scriptId);
    if (!script) throw new Error('Script not found');
    const market = markets.getMarket(project.sku.targetMarketId) || markets.listMarkets()[0];
    const report = await runSixDimensionAudit(script, project.sku, market, store.getSettings());
    script.auditReport = report;
    store.saveProject(project);
    broadcastProjects();
    return report;
  });

  ipcMain.handle('stage5:exportEvidenceHtml', async (_evt, projectId: string, scriptId: string) => {
    const project = store.getProject(projectId);
    if (!project) throw new Error('Project not found');
    const script = project.scripts.find((s) => s.id === scriptId);
    if (!script) throw new Error('Script not found');
    const market = markets.getMarket(project.sku.targetMarketId) || markets.listMarkets()[0];
    const report =
      script.auditReport || (await runSixDimensionAudit(script, project.sku, market, store.getSettings()));
    const outDir = path.join(store.getSettings().workDir, project.id, script.id, 'output', 'delivery', '06_qa');
    const filePath = exportEvidenceHtmlReport({
      outDir,
      projectName: project.name,
      sku: project.sku,
      script,
      report,
    });
    report.evidenceHtmlPath = filePath;
    script.auditReport = report;
    store.saveProject(project);
    broadcastProjects();
    shell.showItemInFolder(filePath);
    return { filePath };
  });

  ipcMain.handle('matrix:exportSpec', (_evt, projectId: string, matrixName: string, variants: MatrixVariantItem[]) => {
    const outDir = path.join(store.getSettings().workDir, projectId, 'matrix');
    const filePath = exportMatrixSpecFile(outDir, matrixName, variants);
    shell.showItemInFolder(filePath);
    return { filePath };
  });

  // Phase 2: Python Sidecar & 4-Clip Chunked Longform Render IPCs
  ipcMain.handle('sidecar:status', () => pythonSidecar.detectStatus());

  ipcMain.handle('sidecar:matchVoText', (_evt, projectId: string, voCuesCsvPath: string) => {
    const workDir = path.join(store.getSettings().workDir, projectId, 'vo_match');
    fs.mkdirSync(workDir, { recursive: true });
    return pythonSidecar.runScript('match_vo_text.py', ['--cues', voCuesCsvPath, '--out-dir', workDir], workDir);
  });

  ipcMain.handle('sidecar:expandMatrix', (_evt, projectId: string, specPath: string) => {
    const workDir = path.join(store.getSettings().workDir, projectId, 'matrix');
    fs.mkdirSync(workDir, { recursive: true });
    const baseTemplate = path.join(pythonSidecar.getTemplatesDir(), 'project.matrix-base.json');
    return pythonSidecar.runScript(
      'build_matrix_variants.py',
      ['--base', baseTemplate, '--spec', specPath, '--out-dir', path.join(workDir, 'expanded'), '--strict'],
      workDir
    );
  });

  ipcMain.handle(
    'longform:chunkedRender',
    (_evt, projectId: string, businessLine: BusinessLineId, clips: LongformClip[]) =>
      runChunkedRender({
        projectId,
        businessLine,
        clips,
        settings: store.getSettings(),
      })
  );
}

app.whenReady().then(() => {
  store = new StoreService(app.getPath('userData'));
  markets = new MarketService(resolveMarketsDir());
  flowBridge = new FlowWebBridgeService();
  pythonSidecar = new PythonSidecarService(resolveSidecarDir());

  const initialSettings = store.getSettings();
  jobQueue = new ParallelJobQueue(initialSettings.maxConcurrency || 3, broadcastJobs);

  flowBridge.configure({
    watchDir: initialSettings.downloadsWatchDir,
    workDir: initialSettings.workDir,
    onCaptured: broadcastCapturedAsset,
  });

  session.defaultSession.on('will-download', (_event, item) => {
    const armed = flowBridge.getArmedSlot();
    if (!armed) return;
    item.once('done', (_doneEvt, state) => {
      if (state === 'completed') {
        const saved = flowBridge.archiveAssetToProject(item.getSavePath(), armed);
        if (saved) {
          flowBridge.armSlot(null);
          broadcastCapturedAsset(saved);
        }
      }
    });
  });

  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  flowBridge?.stopWatching();
  if (process.platform !== 'darwin') app.quit();
});
