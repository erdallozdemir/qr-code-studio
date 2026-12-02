"use client";

import { CheckCircle2, CircleAlert, Globe, Moon, QrCode, ShieldCheck, Sun, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { defaultLocale, locales, localeStorageKey, messages, resolveLocale, type Locale, type Messages } from "../lib/i18n";
import { LogoError, prepareLogo } from "../lib/qr/logo";
import { buildPayload } from "../lib/qr/payload";
import { exportQr, renderQr, saveFile } from "../lib/qr/render";
import { defaultStyle, fitsQr, scanWarnings, type ImageFormat, type QrStyle } from "../lib/qr/style";
import { initialInputs, type QrInput, type QrInputs, type QrType } from "../lib/qr/types";
import { ContentPanel } from "./content-panel";
import { DesignPanel } from "./design-panel";
import { PreviewPanel, type Resolution } from "./preview-panel";

const subscribe = () => () => {};
const serverClipboard = () => false;
const browserClipboard = () => Boolean(typeof navigator.clipboard?.write === "function" && typeof ClipboardItem !== "undefined"
  && (typeof ClipboardItem.supports !== "function" || ClipboardItem.supports("image/png")));
const serverLocale = () => defaultLocale;

function savedLocale() {
  try {
    return resolveLocale(localStorage.getItem(localeStorageKey));
  } catch {
    return defaultLocale;
  }
}

type PreviewRequest = { data: string; style: QrStyle; logo?: string };
type PreviewResult = { request: PreviewRequest } & ({ blob: Blob; url: string } | { failed: true });
type Notice =
  | { kind: "success"; message: "designReset" | "logoAdded" | "copied" }
  | { kind: "success"; format: ImageFormat }
  | { kind: "error"; message: "copyFailed" | "downloadFailed" }
  | { kind: "error"; logoError: keyof Messages["logoErrors"] };

function useQrPreview(request: PreviewRequest | null) {
  const [result, setResult] = useState<PreviewResult>();

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    let url: string | undefined;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await renderQr(request.data, request.style, request.logo);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setResult({ request, blob, url });
      } catch {
        if (!cancelled) setResult({ request, failed: true });
      }
    }, 100);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [request]);

  if (result && result.request !== request) {
    setResult(undefined);
    return;
  }
  return result;
}

function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.theme = dark ? "light" : "dark";
  try {
    localStorage.setItem("qr-studio-theme", root.dataset.theme);
  } catch {}
}

export function Studio() {
  const [selectedLocale, setSelectedLocale] = useState<Locale>();
  const initialLocale = useSyncExternalStore(subscribe, savedLocale, serverLocale);
  const locale = selectedLocale ?? initialLocale;
  const t = messages[locale];
  const [type, setType] = useState<QrType>("url");
  const [values, setValues] = useState(initialInputs);
  const [style, setStyle] = useState<QrStyle>(defaultStyle);
  const [logo, setLogo] = useState<{ name: string; data: string }>();
  const [logoBusy, setLogoBusy] = useState(false);
  const logoRequest = useRef(0);
  const [format, setFormat] = useState<ImageFormat>("png");
  const [resolution, setResolution] = useState<Resolution>("1024");
  const [action, setAction] = useState<"download" | "copy" | null>(null);
  const [notice, setNotice] = useState<Notice>();
  const clipboard = useSyncExternalStore(subscribe, browserClipboard, serverClipboard);
  const payload = useMemo(() => buildPayload({ type, values: values[type] } as QrInput), [type, values]);
  const oversized = payload.status === "valid" && !fitsQr(payload.data, style.correction);
  const request = useMemo(() => !oversized && payload.status === "valid"
    ? { data: payload.data, style, logo: logo?.data }
    : null, [oversized, payload, style, logo]);
  const preview = useQrPreview(request);
  const image = preview && "blob" in preview ? preview : undefined;
  const renderError = preview && "failed" in preview ? t.renderError : undefined;
  const contentError = oversized ? t.capacityError
    : payload.status === "invalid" ? t.validation[payload.message] : undefined;
  const size = resolution === "design" ? style.size : Number(resolution);
  const noticeText = notice && ("format" in notice ? t.downloadStarted(notice.format.toUpperCase())
    : "logoError" in notice ? t.logoErrors[notice.logoError] : t[notice.message]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.querySelector('meta[name="description"]')?.setAttribute("content", t.description);
  }, [locale, t.description]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), notice.kind === "error" ? 8000 : 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function selectLocale(value: Locale) {
    setSelectedLocale(value);
    try {
      localStorage.setItem(localeStorageKey, value);
    } catch {}
  }

  function updateInput<K extends QrType>(key: K, patch: Partial<QrInputs[K]>) {
    setValues((previous) => ({ ...previous, [key]: { ...previous[key], ...patch } }));
  }

  function removeLogo() {
    logoRequest.current += 1;
    setLogo(undefined);
    setLogoBusy(false);
  }

  async function chooseLogo(file: File) {
    const id = ++logoRequest.current;
    setLogoBusy(true);
    try {
      const data = await prepareLogo(file);
      if (id !== logoRequest.current) return;
      setLogo({ name: file.name, data });
      setNotice({ kind: "success", message: "logoAdded" });
    } catch (error) {
      if (id !== logoRequest.current) return;
      setNotice({ kind: "error", logoError: error instanceof LogoError ? error.code : "unknown" });
    } finally {
      if (id === logoRequest.current) setLogoBusy(false);
    }
  }

  async function exportImage(operation: "download" | "copy") {
    if (!image || action) return;
    setAction(operation);
    try {
      if (operation === "copy") {
        const png = exportQr(image.blob, size, "png");
        // The clipboard can reject before the image is ready or before it starts reading the promise.
        void png.catch(() => {});
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
        setNotice({ kind: "success", message: "copied" });
      } else {
        const blob = await exportQr(image.blob, size, format);
        saveFile(blob, `qr-code-${type}.${format}`);
        setNotice({ kind: "success", format });
      }
    } catch {
      setNotice({ kind: "error", message: operation === "copy" ? "copyFailed" : "downloadFailed" });
    } finally {
      setAction(null);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="studio-container header-inner">
          <div className="brand"><span className="brand-icon"><QrCode size={22} aria-hidden="true" /></span>
            <span>QR Code Studio</span>
          </div>
          <div className="header-actions">
            <div className="language-switch" role="group" aria-label={t.language}>
              <Globe size={15} aria-hidden="true" />
              {locales.map((value) => (
                <button key={value} type="button" lang={value} aria-pressed={locale === value} onClick={() => selectLocale(value)}>
                  {value.toUpperCase()}
                </button>
              ))}
            </div>
            <button type="button" className="icon-button theme-button" aria-label={t.toggleTheme} onClick={toggleTheme}>
              <Moon className="moon-icon" size={18} aria-hidden="true" /><Sun className="sun-icon" size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <main className="studio-container">
        <div className="intro">
          <h1>{t.heading}</h1>
          <p>{t.intro}</p>
        </div>
        <div className="workspace">
          <div className="editor">
            <ContentPanel t={t} type={type} values={values} selectType={setType} update={updateInput} error={contentError}
              validationKey={payload.status === "invalid" ? payload.message : undefined} />
            <DesignPanel t={t} style={style} update={(patch) => setStyle((previous) => ({ ...previous, ...patch }))}
              reset={() => { setStyle(defaultStyle); removeLogo(); setNotice({ kind: "success", message: "designReset" }); }}
              logoName={logo?.name} logoBusy={logoBusy} chooseLogo={chooseLogo} removeLogo={removeLogo} />
          </div>
          <PreviewPanel t={t} image={image?.url} placeholder={request ? t.creatingQr
            : payload.status === "empty" ? t.validation[payload.message] : t.updateContent}
            error={renderError} busy={Boolean(request && !preview)} warnings={scanWarnings(style, Boolean(logo))}
            size={style.size} correction={style.correction} format={format} setFormat={setFormat}
            resolution={resolution} setResolution={setResolution} clipboard={clipboard} action={action}
            download={() => { void exportImage("download"); }} copy={() => { void exportImage("copy"); }} />
        </div>
      </main>
      <footer className="studio-container site-footer">
        <span>QR Code Studio</span>
        <span><ShieldCheck size={16} aria-hidden="true" /> {t.privacy}</span>
      </footer>
      <div className="notifications" aria-live="polite" aria-atomic="true">
        {notice && (
          <div className={`notification ${notice.kind}`}>
            {notice.kind === "error" ? <CircleAlert size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            <span>{noticeText}</span>
            <button type="button" className="icon-button" aria-label={t.dismiss} onClick={() => setNotice(undefined)}><X size={15} /></button>
          </div>
        )}
      </div>
    </>
  );
}
