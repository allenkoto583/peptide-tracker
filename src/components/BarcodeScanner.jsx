import { useEffect, useRef, useState } from "react";

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

// The phone's own BarcodeDetector where it exists (Android Chrome); on
// iPhone, the zxing reader, loaded only now and served from this app.
async function makeDetector() {
  if ("BarcodeDetector" in window) {
    try {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      if (FORMATS.some((f) => supported.includes(f))) return new window.BarcodeDetector({ formats: FORMATS });
    } catch {
      // fall through to the bundled reader
    }
  }
  const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] = await Promise.all([
    import("barcode-detector/ponyfill"),
    import("zxing-wasm/reader/zxing_reader.wasm?url"),
  ]);
  prepareZXingModule({
    overrides: { locateFile: (path, prefix) => (path.endsWith(".wasm") ? wasmUrl : prefix + path) },
  });
  return new BarcodeDetector({ formats: FORMATS });
}

// Live camera view that reports the first barcode it reads. Falls back to
// typing the number when the camera isn't available or allowed.
export default function BarcodeScanner({ onCode, onCancel }) {
  const videoRef = useRef(null);
  const [state, setState] = useState("starting"); // starting | scanning | error
  const [error, setError] = useState(null);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    let stream = null;
    let stopped = false;
    let timer = null;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no-camera");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
          audio: false,
        });
        if (stopped) return;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        const detector = await makeDetector();
        if (stopped) return;
        setState("scanning");
        const tick = async () => {
          if (stopped) return;
          try {
            if (video.readyState >= 2) {
              const found = await detector.detect(video);
              const hit = found.find((b) => /^\d{6,14}$/.test(b.rawValue));
              if (hit) {
                stopped = true;
                navigator.vibrate?.(30);
                onCode(hit.rawValue);
                return;
              }
            }
          } catch {
            // a frame that couldn't be read; keep going
          }
          timer = setTimeout(tick, 180);
        };
        tick();
      } catch (err) {
        if (stopped) return;
        setState("error");
        setError(
          err?.name === "NotAllowedError"
            ? "Camera access is off for this app. Allow it in Settings, or type the number below."
            : "The camera isn't available here. Type the number under the barcode instead."
        );
      }
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  const digits = typed.replace(/\D/g, "");

  return (
    <div className="scanner">
      {state !== "error" && (
        <div className="scanner-view">
          <video ref={videoRef} playsInline muted aria-label="Camera view for scanning a barcode" />
          <div className="scanner-frame" aria-hidden="true" />
          <p className="scanner-hint" role="status">
            {state === "starting" ? "Starting the camera…" : "Hold the barcode inside the frame"}
          </p>
        </div>
      )}
      {error && <p className="form-error scanner-error">{error}</p>}
      <form
        className="scanner-manual"
        onSubmit={(e) => {
          e.preventDefault();
          if (digits.length >= 6) onCode(digits);
        }}
      >
        <label className="form-label" htmlFor="barcode-typed">
          Or type the number under the barcode
        </label>
        <div className="inline-field">
          <input
            id="barcode-typed"
            className="form-input"
            inputMode="numeric"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="e.g. 012345678905"
          />
          <button className="primary-button" type="submit" disabled={digits.length < 6}>
            Look up
          </button>
        </div>
      </form>
      <button className="link-button neutral scanner-cancel" onClick={onCancel}>
        Back to search
      </button>
    </div>
  );
}
