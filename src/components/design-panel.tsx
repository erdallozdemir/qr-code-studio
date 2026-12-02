import { ImagePlus, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useId, useRef } from "react";
import type { Messages } from "../lib/i18n";
import { logoFileTypes } from "../lib/qr/image-dimensions";
import { cornerDotShapes, cornerShapes, correctionLevels, dotShapes, type QrStyle } from "../lib/qr/style";
import { PanelTitle, RangeField, SelectField } from "./fields";

const choices = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value) => [value, labels[value]] as const);

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="color-field">
        <input id={id} type="color" value={value} onChange={(event) => onChange(event.target.value)} />
        <span aria-hidden="true">{value.toUpperCase()}</span>
      </span>
    </div>
  );
}

export function DesignPanel({ style, update, reset, logoName, logoBusy, chooseLogo, removeLogo, t }: {
  style: QrStyle; update: (patch: Partial<QrStyle>) => void; reset: () => void;
  logoName?: string; logoBusy: boolean; chooseLogo: (file: File) => void; removeLogo: () => void; t: Messages;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const logoHintId = useId();
  return (
    <section className="panel" aria-label={t.design}>
      <PanelTitle icon={<SlidersHorizontal size={18} />} title={t.design}>
        <button type="button" className="text-button" onClick={reset}><RotateCcw size={15} aria-hidden="true" /> {t.reset}</button>
      </PanelTitle>
      <div className="panel-body design-body">
        <div className="field-grid">
          <ColorField label={t.qrColor} value={style.color} onChange={(color) => update({ color })} />
          <ColorField label={t.backgroundColor} value={style.background} onChange={(background) => update({ background })} />
          <SelectField label={t.dotShape} value={style.dots} options={choices(dotShapes, t.shapes)} onChange={(dots) => update({ dots })} />
          <SelectField label={t.cornerShape} value={style.corners} options={choices(cornerShapes, t.shapes)} onChange={(corners) => update({ corners })} />
          <SelectField label={t.cornerDotShape} value={style.cornerDots} options={choices(cornerDotShapes, t.shapes)} onChange={(cornerDots) => update({ cornerDots })} />
          <SelectField label={t.errorCorrection} value={style.correction} options={choices(correctionLevels, t.corrections)} onChange={(correction) => update({ correction })} />
        </div>
        <div className="field-grid range-grid">
          <RangeField label={t.qrSize} value={style.size} min={256} max={768} step={32} unit=" px" onChange={(size) => update({ size })} />
          <RangeField label={t.margin} value={style.margin} min={0} max={30} unit="%" onChange={(margin) => update({ margin })} />
        </div>
        <div className="logo-settings">
          <div className="field">
            <span className="field-label">{t.centerLogo}</span>
            <div className="logo-actions">
              <input ref={fileInput} type="file" accept={logoFileTypes} aria-label={t.centerLogo} hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) chooseLogo(file);
                }} />
              <button type="button" className="button secondary" disabled={logoBusy} aria-describedby={logoHintId} onClick={() => fileInput.current?.click()}>
                <ImagePlus size={16} aria-hidden="true" /> {logoBusy ? t.openingImage : logoName ? t.replaceLogo : t.uploadLogo}
              </button>
              {logoName && <button type="button" className="icon-button" aria-label={t.removeLogo} onClick={removeLogo}><X size={16} /></button>}
              {logoName && <span className="logo-name" title={logoName}>{logoName}</span>}
            </div>
            <span className="field-hint" id={logoHintId}>{t.logoHint}</span>
          </div>
          <RangeField label={t.logoSize} value={style.logoSize} min={10} max={35} unit="%" disabled={!logoName}
            onChange={(logoSize) => update({ logoSize })} />
        </div>
      </div>
    </section>
  );
}
