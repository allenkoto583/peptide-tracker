import { useEffect, useId, useRef } from "react";
import Icon from "./Icon.jsx";

// A bottom sheet with proper dialog behaviour: focus moves in (to the first
// field if `initialFocus` points at one, else Close), Tab stays inside,
// Escape closes, the page behind stops scrolling, and focus returns to the
// opener on the way out.
//
// `page` makes it a full-screen page instead (food logging): a back arrow on
// the left, `headerCenter` in place of the visible title (the title still
// names the dialog), and an optional `headerRight` action.
export default function Sheet({
  title,
  onClose,
  children,
  initialFocus,
  closeLabel,
  page = false,
  onBack,
  backLabel,
  headerCenter,
  headerRight,
}) {
  const sheetRef = useRef(null);
  const closeRef = useRef(null);
  const titleId = useId();
  // The parent passes a new onClose each render; read the latest through a
  // ref so the setup below runs once per opening.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    (initialFocus?.current ?? closeRef.current)?.focus({ preventScroll: true });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e) {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll(
        'button:not([disabled]), input:not([type="hidden"]):not([hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (page) {
    return (
      <div className="sheet-backdrop is-page">
        <div ref={sheetRef} className="sheet sheet-page" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          <div className="page-head">
            <button
              ref={closeRef}
              className="icon-btn page-back"
              onClick={onBack ?? onClose}
              aria-label={backLabel ?? closeLabel ?? `Close: ${title}`}
            >
              <Icon name="chevronLeft" size={24} />
            </button>
            <h2 id={titleId} className={headerCenter ? "sr-only" : "page-title"}>
              {title}
            </h2>
            {headerCenter && <div className="page-center">{headerCenter}</div>}
            <div className="page-right">{headerRight}</div>
          </div>
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grabber" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button
            ref={closeRef}
            className="topbar-action"
            onClick={onClose}
            aria-label={closeLabel ?? `Close: ${title}`}
          >
            <Icon name="close" size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
