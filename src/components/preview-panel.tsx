import { CircleAlert, Clipboard, Download, ScanLine, ScanQrCode } from "lucide-react";
import type { Messages } from "../lib/i18n";
import { imageFormats, type ImageFormat } from "../lib/qr/style";
import { PanelTitle, SelectField } from "./fields";

const resolutions = ["design", "512", "1024", "2048", "4096"] as const;
export type Resolution = (typeof resolutions)[number];

export function PreviewPanel({ image, placeholder, error, busy, warnings, correction, size, format, setFormat,
  resolution, setResolution, clipboard, action, download, copy, t }: {
  image?: string; placeholder: string; error?: string; busy: boolean; warnings: (keyof Messages["warnings"])[];
  correction: string; size: number; format: ImageFormat; setFormat: (format: ImageFormat) => void;
  resolution: Resolution; setResolution: (resolution: Resolution) => void;
  clipboard: boolean; action: "download" | "copy" | null; download: () => void; copy: () => void; t: Messages;
}) {
  const canExport = Boolean(image) && !action;
  const resolutionOptions = resolutions.map((value) => [value, value === "design" ? t.matchQrSize : `${value} × ${value} px`] as const);
  return (
    <section className="panel preview-panel" aria-label={t.previewAndExport}>
      <PanelTitle icon={<ScanLine size={18} />} title={t.preview}>
        <span className="preview-status" role="status">
          <span data-ready={Boolean(image)} /> {image ? t.livePreview : busy ? t.rendering : t.awaitingContent}
        </span>
      </PanelTitle>
      <div className="preview-body">
        <div className="preview-stage" aria-busy={busy}>
          {image ? (
            <div className="qr-frame">
              {/* The SVG is generated locally in memory on every design change. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={t.qrAlt} width={size} height={size} />
            </div>
          ) : (
            <div className="preview-empty">
              <ScanQrCode size={34} strokeWidth={1.4} aria-hidden="true" />
              <p>{error ?? placeholder}</p>
            </div>
          )}
        </div>
        <div className="preview-meta">
          <span>{t.designSize} <strong>{size} × {size} px</strong></span>
          <span>{t.errorCorrection} <strong>{correction}</strong></span>
        </div>
        {warnings.length > 0 && (
          <div className="warning" role="status">
            <CircleAlert size={17} aria-hidden="true" />
            <div>
              <strong>{t.scanability}</strong>
              <ul>{warnings.map((warning) => <li key={warning}>{t.warnings[warning]}</li>)}</ul>
            </div>
          </div>
        )}
      </div>
      <div className="export-body">
        <h2>{t.export}</h2>
        <fieldset>
          <legend className="field-label">{t.fileFormat}</legend>
          <div className="format-grid">
            {imageFormats.map((value) => (
              <label key={value} className={format === value ? "format-option selected" : "format-option"}>
                <input className="sr-only" type="radio" name="export-format" checked={format === value}
                  onChange={() => setFormat(value)} />{value.toUpperCase()}
              </label>
            ))}
          </div>
        </fieldset>
        <SelectField label={t.resolution} options={resolutionOptions} value={resolution} onChange={setResolution} />
        <div className="export-actions">
          <button type="button" className="button primary" disabled={!canExport} onClick={download}>
            <Download size={17} aria-hidden="true" /> {action === "download" ? t.preparingDownload : t.download(format.toUpperCase())}
          </button>
          {clipboard && (
            <button type="button" className="button secondary" disabled={!canExport} onClick={copy}>
              <Clipboard size={17} aria-hidden="true" /> {action === "copy" ? t.copying : t.copyPng}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
