import React, { useRef, useState } from 'react';
import { FolderOpen, ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { getBridge } from '../lib/bridge';

interface Props {
  projectId: string;
  slot: 'ref' | 'packshot';
  title: string;
  badgeText: string;
  hint: string;
  imagePath: string;
  previewUrl?: string;
  onUploaded: (savedPath: string, previewUrl: string) => void;
  onClear: () => void;
}

export const RefImageUploadZone: React.FC<Props> = ({
  projectId,
  slot,
  title,
  badgeText,
  hint,
  imagePath,
  previewUrl,
  onUploaded,
  onClear,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.readAsDataURL(file);
      });

      const bridge = getBridge();
      if (bridge) {
        const saved = await bridge.saveUploadedImage(projectId, slot, file.name, dataUrl);
        onUploaded(saved.savedPath, saved.previewUrl);
      } else {
        onUploaded(file.name, dataUrl);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const resolvedPreview = previewUrl || (imagePath ? `file://${imagePath}` : '');

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`rounded-xl border-2 border-dashed p-2.5 transition ${
        dragging
          ? 'border-indigo-400 bg-indigo-500/15'
          : resolvedPreview
            ? 'border-emerald-500/40 bg-slate-950/90'
            : 'border-slate-700 bg-slate-950/60 hover:border-slate-500'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void processFile(f);
          e.target.value = '';
        }}
      />

      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1">
          <ImagePlus className="w-3.5 h-3.5 text-indigo-400" />
          {title}
        </span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
          {badgeText}
        </span>
      </div>

      {resolvedPreview ? (
        <div className="flex items-center gap-2.5">
          <img
            src={resolvedPreview}
            alt={title}
            className="w-16 h-16 rounded-lg object-contain bg-white border border-slate-700 shrink-0 p-0.5"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[11px] text-emerald-300 font-medium truncate" title={imagePath}>
              {imagePath.split(/[\\/]/).pop() || '已上传参考图'}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200 cursor-pointer"
              >
                更换图片
              </button>
              {imagePath && getBridge() && (
                <button
                  type="button"
                  onClick={() => getBridge()?.revealInExplorer(imagePath)}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 flex items-center gap-0.5 cursor-pointer"
                >
                  <FolderOpen className="w-2.5 h-2.5" />
                  定位
                </button>
              )}
              <button
                type="button"
                onClick={onClear}
                className="p-1 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                title="移除图片"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-4 flex flex-col items-center justify-center text-center gap-1 cursor-pointer"
        >
          <UploadCloud className="w-5 h-5 text-slate-400" />
          <div className="text-[11px] text-slate-300 font-medium">
            {uploading ? '正在保存图片...' : '拖拽产品图到此处，或点击上传'}
          </div>
          <div className="text-[10px] text-slate-500">{hint}</div>
        </button>
      )}
    </div>
  );
};
