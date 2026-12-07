import { useCallback, useEffect, useRef, useState } from "react";
import { useLocalStorageState } from "./hooks/useLocalStorageState.js";
import { peptides } from "./data/peptides.js";
import { todayISO } from "./lib/doseCalc.js";
import TodayScreen from "./screens/TodayScreen.jsx";
import LibraryScreen from "./screens/LibraryScreen.jsx";
import StackScreen from "./screens/StackScreen.jsx";
import SitesScreen from "./screens/SitesScreen.jsx";
import Icon from "./components/Icon.jsx";
import SettingsSheet from "./components/SettingsSheet.jsx";

const TABS = [
  { id: "today",   label: "Today",    title: "Today",     icon: "today" },
  { id: "library", label: "Library",  title: "Library",   icon: "library" },
  { id: "stack",   label: "My Stack", title: "My Stack",  icon: "stack" },
  { id: "sites",   label: "Sites",    title: "Sites",     icon: "sites" },
];

// Fallbacks when a peptide has no researched cycle block (or was added before
// the library carried one).
const FALLBACK_REST_DAYS = 30;

export default function App() {
  const [tab, setTab] = useState("today");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const active = TABS.find((t) => t.id === tab) || TABS[0];

  // Logged doses live here (not inside a screen) so Today and Sites share one
  // source of truth as the user hops between the two tabs mid-flow.
  const [doses, setDoses] = useLocalStorageState("doses", []);

  // Site "last injected" dates live here too: logging a dose writes them and
  // then switches tabs in the same tick, which would unmount SitesScreen before
  // its persist effect ran. Keeping them in App (always mounted) avoids that.
  const [siteDates, setSiteDates] = useLocalStorageState("sites", {});

  // The stack lives here for the same reason. Today and My Stack both read it,
  // and both can now write it (Today has a "Start next cycle" button), so two
  // separate useLocalStorageState copies would be two states racing one key.
  const [stack, setStack] = useLocalStorageState("stack", []);

  // Bacteriostatic water: one punctured bottle at a time. My Stack shows the
  // full card; Today shows a warning banner when it's close to or past its
  // beyond-use window, so this has to be shared state too.
  const [bacWater, setBacWater] = useLocalStorageState("bacwater", {
    punctureDate: null,
    expiryDays: 28,
  });

  // Ephemeral: which stack item, if any, we're currently logging a dose for.
  const [logTarget, setLogTarget] = useState(null);

  // The item whose dose was just recorded, so its card can play a small
  // "logged" moment when Today comes back. Cleared after a few seconds.
  const [justLoggedId, setJustLoggedId] = useState(null);

  // One toast at a time: confirms what just happened, with an optional Undo.
  // The region is always in the DOM so screen readers announce new text.
  const [toast, setToast] = useState(null); // { text, undo?, key }
  const toastTimer = useRef(null);
  const showToast = useCallback((text, undo) => {
    clearTimeout(toastTimer.current);
    setToast({ text, undo, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), undo ? 6000 : 3200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Every tab starts at the top. Without this a tab opens wherever the last
  // one was scrolled to, which can hide its title row and first items.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  // Give the title bar a soft edge once content scrolls beneath it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function selectTab(id) {
    if (id === tab) {
      // Tapping the tab you're on scrolls back to the top, as on iOS.
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (logTarget) setLogTarget(null);
    setTab(id);
  }

  // One-time migration for stacks saved by older versions of the app. Only
  // fills fields that are missing — it never overwrites a value you've set.
  const migrated = useRef(false);
  useEffect(() => {
    if (migrated.current) return;
    migrated.current = true;
    setStack((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const patch = {};
        // Pre-schedule items predate the Today dashboard.
        if (!item.schedule) patch.schedule = { type: "daily" };
        // Pre-rest items predate off-cycle tracking: seed from library research.
        const lib = peptides.find((p) => p.id === item.peptideId);
        if (item.restDays == null) {
          patch.restDays = lib?.cycle?.offDays ?? FALLBACK_REST_DAYS;
        }
        if (item.continuous == null) patch.continuous = !!lib?.cycle?.continuous;
        if (item.cycleNumber == null) patch.cycleNumber = 1;

        if (Object.keys(patch).length === 0) return item;
        changed = true;
        return { ...item, ...patch };
      });
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addItem(item) {
    setStack((prev) => [...prev, item]);
  }
  // Removing is one tap, so it's always undoable for a few seconds.
  function removeItem(id) {
    const index = stack.findIndex((it) => it.id === id);
    if (index === -1) return;
    const removed = stack[index];
    setStack((prev) => prev.filter((it) => it.id !== id));
    showToast(`Removed ${removed.name}`, () => {
      setStack((prev) => {
        if (prev.some((it) => it.id === id)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      });
    });
  }
  function updateItem(id, changes) {
    setStack((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...changes } : it))
    );
  }

  // Begin a fresh cycle: today becomes Day 1, the cycle counter ticks up, and
  // the cycle we just finished is archived. Deliberately leaves reconDate alone
  // — you may be resuming on the same vial, and the recon card has its own
  // date control for when you aren't.
  function startNextCycle(item) {
    showToast(`${item.name}: cycle ${(item.cycleNumber ?? 1) + 1} started`);
    updateItem(item.id, {
      cycleStart: todayISO(),
      cycleNumber: (item.cycleNumber ?? 1) + 1,
      cycleHistory: [
        ...(item.cycleHistory ?? []),
        {
          start: item.cycleStart,
          lengthDays: item.cycleLengthDays,
          restDays: item.restDays,
        },
      ],
    });
  }

  function startLog(item) {
    setLogTarget({ id: item.id, name: item.name });
    setTab("sites");
  }
  function finishLog(siteLabel) {
    if (logTarget) {
      showToast(`${logTarget.name} logged${siteLabel ? ` · ${siteLabel}` : ""}`);
      setJustLoggedId(logTarget.id);
      setTimeout(() => setJustLoggedId(null), 2500);
    }
    setLogTarget(null);
    setTab("today");
  }
  function cancelLog() {
    setLogTarget(null);
    setTab("today");
  }

  function renderScreen() {
    if (tab === "today")
      return (
        <TodayScreen
          stack={stack}
          doses={doses}
          setDoses={setDoses}
          bacWater={bacWater}
          setBacWater={setBacWater}
          onStartLog={startLog}
          onStartNextCycle={startNextCycle}
          onUpdate={updateItem}
          onGoToStack={() => setTab("stack")}
          justLoggedId={justLoggedId}
          onToast={showToast}
          siteDates={siteDates}
        />
      );
    if (tab === "stack")
      return (
        <StackScreen
          stack={stack}
          onAdd={addItem}
          onRemove={removeItem}
          onUpdate={updateItem}
          onStartNextCycle={startNextCycle}
          bacWater={bacWater}
          setBacWater={setBacWater}
        />
      );
    if (tab === "sites")
      return (
        <SitesScreen
          dates={siteDates}
          setDates={setSiteDates}
          doses={doses}
          setDoses={setDoses}
          logTarget={logTarget}
          onFinishLog={finishLog}
          onCancelLog={cancelLog}
        />
      );
    return <LibraryScreen />;
  }

  return (
    <div className="screen">
      <header className={`topbar${scrolled ? " is-scrolled" : ""}`}>
        <h1>{active.title}</h1>
        <button
          className="topbar-action"
          onClick={() => setSettingsOpen(true)}
          aria-label="Settings and backup"
          aria-haspopup="dialog"
        >
          <Icon name="settings" />
        </button>
      </header>

      <main className="content">{renderScreen()}</main>

      <footer className="disclaimer">
        Personal tracking tool. Reference information is general and not medical
        advice.
      </footer>

      <nav className="tabbar" aria-label="Sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${t.id === tab ? "tab-active" : ""}`}
            aria-current={t.id === tab ? "page" : undefined}
            onClick={() => selectTab(t.id)}
          >
            <Icon name={t.icon} size={25} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast" key={toast.key}>
            <span className="toast-text">{toast.text}</span>
            {toast.undo && (
              <button
                className="link-button"
                onClick={() => {
                  toast.undo();
                  setToast(null);
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>

      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
