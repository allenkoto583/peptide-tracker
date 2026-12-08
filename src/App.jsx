import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocalStorageState } from "./hooks/useLocalStorageState.js";
import { peptides } from "./data/peptides.js";
import { todayISO } from "./lib/doseCalc.js";
import TodayScreen from "./screens/TodayScreen.jsx";
import StackScreen from "./screens/StackScreen.jsx";
import SitesScreen from "./screens/SitesScreen.jsx";
import Icon from "./components/Icon.jsx";
import SettingsSheet from "./components/SettingsSheet.jsx";
import ProgressScreen from "./screens/ProgressScreen.jsx";
import FoodScreen from "./screens/FoodScreen.jsx";
import { totals } from "./lib/nutrition.js";
import WeightSheet from "./components/WeightSheet.jsx";
import CheckInSheet from "./components/CheckInSheet.jsx";
import { LadderSheet, PhasesSheet } from "./components/HistorySheets.jsx";
import { trendSeries, plateauCheck } from "./lib/trend.js";
import { currentPhase, evaluateLadder, phasesAfterDoseChange } from "./lib/protocol.js";
import { withDefaults } from "./lib/settings.js";
import { symptomLabel } from "./lib/outcomes.js";
import { combinedWeights, mergeBody, mergeDays } from "./lib/wearables.js";
import { fetchChanges, isConfigured, syncAll } from "./lib/sync.js";
import { addDays } from "./lib/dates.js";
import { buildSnapshot, morningItems } from "./lib/coach.js";
import { pushDays } from "./lib/pushNote.js";
import { uploadDays } from "./lib/push.js";
import CoachSheet from "./components/CoachSheet.jsx";

const TABS = [
  { id: "today",   label: "Today",    title: "Today",     icon: "today" },
  { id: "progress", label: "Progress", title: "Progress", icon: "progress" },
  // Food took the Library's place in the tab bar (five is the most iOS
  // shows); the Library opens from My Stack.
  { id: "food",    label: "Food",     title: "Food",      icon: "food" },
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

  // Outcomes (Phase 1). Kept here because Today and Progress both log them.
  const [weights, setWeights] = useLocalStorageState("weights", []);
  const [checkins, setCheckins] = useLocalStorageState("checkins", {});
  const [symptoms, setSymptoms] = useLocalStorageState("symptoms", []);
  const [rawSettings, setSettings] = useLocalStorageState("settings", {});
  const settings = withDefaults(rawSettings);

  // Wearables (Phase 2): Withings weigh-ins with body composition, WHOOP days
  // keyed by date, and the owner's Worker connection (address, key, cursor).
  const [body, setBody] = useLocalStorageState("body", []);
  const [wearable, setWearable] = useLocalStorageState("wearable", {});
  const [connection, setConnection] = useLocalStorageState("connection", { url: "", key: "", cursor: 0, lastSync: null });

  // Nutrition (Phase 3): the food log by date, your foods and recipes, and
  // recently used foods (kept whole so online results work offline later).
  const [foodlog, setFoodlog] = useLocalStorageState("foodlog", {});
  const [myFoods, setMyFoods] = useLocalStorageState("myfoods", []);
  const [recentFoods, setRecentFoods] = useLocalStorageState("recentfoods", []);

  // Which bottom sheet is open: { kind: "weight" | "checkin" | "symptom" |
  // "phases" | "ladder", itemId? }. One at a time.
  const [sheet, setSheet] = useState(null);

  // Scale weigh-ins join hand-entered ones in the weight trend.
  const allWeights = useMemo(() => combinedWeights(weights, body), [weights, body]);
  const series = useMemo(() => trendSeries(allWeights), [allWeights]);
  const todayStr = todayISO();
  const lastNight = wearable[todayStr] ?? wearable[addDays(todayStr, -1)] ?? null;

  // The compound whose dose steps Progress measures the trend against:
  // the owner's pick, else the first one with a level model (the GLP-1s),
  // else the first in the stack.
  const focusCandidates = stack.filter((it) => it.phases?.length);
  const focusItem =
    focusCandidates.find((it) => it.id === settings.progressFocusId) ??
    focusCandidates.find((it) => peptides.find((p) => p.id === it.peptideId)?.pk) ??
    focusCandidates[0] ??
    null;

  const plateauFor = useCallback(
    (item) =>
      plateauCheck(series, {
        thresholdPct: settings.plateauPctPerWeek,
        weeks: settings.plateauWeeks,
        stepStart: item ? currentPhase(item, todayStr)?.start : null,
      }),
    [series, settings.plateauPctPerWeek, settings.plateauWeeks, todayStr]
  );
  const plateau = useMemo(() => plateauFor(focusItem), [plateauFor, focusItem]);
  const ladderFor = useCallback(
    (item) => evaluateLadder({ item, symptoms, plateau: plateauFor(item), today: todayStr }),
    [symptoms, plateauFor, todayStr]
  );

  // The morning note on Today: facts worked out from your own data. Ladder
  // items only in personal mode, and never a dose you didn't write.
  const focusLadder = settings.personalMode && focusItem ? ladderFor(focusItem) : null;
  const morning = useMemo(
    () =>
      morningItems({
        today: todayStr,
        series,
        plateau,
        ladder: focusLadder,
        foodlog,
        settings,
        wearable,
        symptoms,
        weighInDates: allWeights.map((w) => w.date),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayStr, series, plateau, focusLadder?.status, focusLadder?.stepIndex, foodlog, settings, wearable, symptoms, allWeights]
  );
  // Morning push (Phase 5): the next three mornings' lines, worked out the
  // same way as the card above (ladder checked for each date), sent to the
  // Worker whenever they change.
  const [push, setPush] = useLocalStorageState("push", { on: false, time: "07:00", endpoint: null, sig: null });
  const pushPlan = useMemo(() => {
    if (!push.on) return null;
    return pushDays({
      today: todayStr,
      stack,
      itemsFor: (date) =>
        morningItems({
          today: date,
          series,
          plateau,
          ladder: settings.personalMode && focusItem ? evaluateLadder({ item: focusItem, symptoms, plateau, today: date }) : null,
          foodlog,
          settings,
          wearable,
          symptoms,
          weighInDates: allWeights.map((w) => w.date),
        }),
    });
  }, [push.on, todayStr, stack, series, plateau, focusItem, foodlog, settings, wearable, symptoms, allWeights]);
  const pushSig = pushPlan ? JSON.stringify(pushPlan) : null;
  useEffect(() => {
    if (!pushPlan || pushSig === push.sig || !isConfigured(connection)) return;
    const t = setTimeout(() => {
      uploadDays(connection, pushPlan)
        .then(() => setPush((p) => ({ ...p, sig: pushSig, uploadedAt: new Date().toISOString() })))
        .catch(() => {}); // tried again on the next change or app open
    }, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pushSig, push.sig, connection.url, connection.key]);

  const makeSnapshot = () =>
    buildSnapshot({ today: todayStr, series, foodlog, wearable, doses, stack, symptoms, settings, items: morning });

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
  // A dose change made in Edit also writes the dose history: the old step
  // ends yesterday and a new one starts today, so Progress can measure each.
  function updateItem(id, changes) {
    setStack((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, ...changes };
        const doseChanged =
          ("doseValue" in changes || "doseUnit" in changes) &&
          !("phases" in changes);
        if (doseChanged) {
          next.phases = phasesAfterDoseChange(
            it,
            doses,
            { doseValue: next.doseValue, doseUnit: next.doseUnit },
            todayISO()
          );
        }
        return next;
      })
    );
  }

  // ----- Outcome logs --------------------------------------------------------

  function addWeight(entry) {
    setWeights((prev) => [...prev, entry]);
    setSheet(null);
    showToast(`Weigh-in saved · ${entry.lb.toFixed(1)} lb`);
  }
  function deleteWeight(entry) {
    if (entry.source === "withings") {
      const rec = body.find((r) => r.id === entry.id);
      if (!rec) return;
      setBody((prev) => prev.filter((r) => r.id !== entry.id));
      showToast(`Deleted ${entry.lb.toFixed(1)} lb scale weigh-in`, () =>
        setBody((prev) => (prev.some((r) => r.id === rec.id) ? prev : mergeBody(prev, [rec]).list))
      );
      return;
    }
    setWeights((prev) => prev.filter((w) => w.id !== entry.id));
    showToast(`Deleted ${entry.lb.toFixed(1)} lb weigh-in`, () =>
      setWeights((prev) => (prev.some((w) => w.id === entry.id) ? prev : [...prev, entry]))
    );
  }
  function saveCheckIn({ date, checkin, symptoms: added }) {
    if (checkin) setCheckins((prev) => ({ ...prev, [date]: checkin }));
    if (added.length) setSymptoms((prev) => [...prev, ...added]);
    setSheet(null);
    const parts = [];
    if (checkin) parts.push("Check-in saved");
    if (added.length)
      parts.push(added.length === 1 ? `${symptomLabel(added[0].symptom)} logged` : `${added.length} side effects logged`);
    showToast(parts.join(" · "));
  }
  function deleteSymptom(entry) {
    setSymptoms((prev) => prev.filter((s) => s.id !== entry.id));
    showToast(`Deleted ${symptomLabel(entry.symptom)}`, () =>
      setSymptoms((prev) => (prev.some((s) => s.id === entry.id) ? prev : [...prev, entry]))
    );
  }
  // ----- Wearables ----------------------------------------------------------

  // Merge incoming records; returns plain-language counts.
  function applyWearables({ body: inBody = [], days: inDays = [] }) {
    let bodyAdded = 0;
    let daysAdded = 0;
    if (inBody.length) {
      const r = mergeBody(body, inBody);
      bodyAdded = r.added;
      setBody(r.list);
    }
    if (inDays.length) {
      const r = mergeDays(wearable, inDays);
      daysAdded = r.added;
      setWearable(r.days);
    }
    const parts = [];
    if (inBody.length) parts.push(`${bodyAdded} new weigh-in${bodyAdded === 1 ? "" : "s"}`);
    if (inDays.length) parts.push(`${daysAdded} new day${daysAdded === 1 ? "" : "s"} of WHOOP data`);
    return { parts, bodyAdded, daysAdded, any: inBody.length + inDays.length > 0 };
  }

  async function syncWearables() {
    const res = await syncAll(connection);
    const summary = applyWearables(res);
    setConnection((c) => ({ ...c, cursor: res.cursor, ai: !!res.ai, lastSync: new Date().toISOString() }));
    const problems = Object.entries(res.pull ?? {})
      .filter(([, v]) => v && v.ok === false && v.error)
      .map(([k, v]) => `${k === "whoop" ? "WHOOP" : "Withings"}: ${v.error}`);
    if (res.pull?.error) problems.push(res.pull.error);
    const head = summary.any ? `Synced: ${summary.parts.join(", ")}.` : "Synced. Nothing new.";
    return problems.length ? `${head} ${problems.join(" ")}` : head;
  }

  function importWearables(result) {
    const payload = result.kind === "withings" ? { body: result.records } : { days: result.records };
    const summary = applyWearables(payload);
    const total = result.records.length;
    const added = result.kind === "withings" ? summary.bodyAdded : summary.daysAdded;
    const text = `Imported ${total} ${result.kind === "withings" ? "weigh-in" : "day"}${total === 1 ? "" : "s"} (${added} new).`;
    showToast(text);
    return text;
  }

  // Quietly download anything the Worker collected while the app was closed.
  const syncing = useRef(false);
  useEffect(() => {
    const maybeSync = () => {
      if (document.visibilityState !== "visible" || syncing.current || !isConfigured(connection)) return;
      const last = connection.lastSync ? Date.parse(connection.lastSync) : 0;
      if (Date.now() - last < 15 * 60000) return;
      syncing.current = true;
      fetchChanges(connection)
        .then((res) => {
          const summary = applyWearables(res);
          setConnection((c) => ({ ...c, cursor: res.cursor, ai: !!res.ai, lastSync: new Date().toISOString() }));
          if (summary.bodyAdded + summary.daysAdded > 0) showToast(`Synced ${summary.parts.join(", ")}`);
        })
        .catch(() => {})
        .finally(() => {
          syncing.current = false;
        });
    };
    maybeSync();
    document.addEventListener("visibilitychange", maybeSync);
    return () => document.removeEventListener("visibilitychange", maybeSync);
  });

  function setFocus(id) {
    setSettings((prev) => ({ ...prev, progressFocusId: id }));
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

  // The dose amount is captured now, so the log keeps what was actually
  // taken even if the protocol changes later.
  function startLog(item) {
    setLogTarget({ id: item.id, name: item.name, doseValue: item.doseValue, doseUnit: item.doseUnit });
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

  function renderSheet() {
    if (!sheet) return null;
    const close = () => setSheet(null);
    if (sheet.kind === "weight")
      return <WeightSheet onClose={close} onSave={addWeight} lastLb={series.at(-1)?.lb ?? null} />;
    if (sheet.kind === "checkin" || sheet.kind === "symptom")
      return (
        <CheckInSheet
          mode={sheet.kind}
          existing={checkins[todayStr] ?? null}
          todaysSymptoms={symptoms.filter((s) => s.date === todayStr)}
          onRemoveSymptom={(id) => {
            const entry = symptoms.find((s) => s.id === id);
            if (entry) deleteSymptom(entry);
          }}
          onSave={saveCheckIn}
          onClose={close}
        />
      );
    if (sheet.kind === "coach")
      return <CoachSheet connection={connection} makeSnapshot={makeSnapshot} onClose={close} />;
    const item = stack.find((it) => it.id === sheet.itemId);
    if (!item) return null;
    if (sheet.kind === "phases")
      return (
        <PhasesSheet
          item={item}
          onClose={close}
          onSave={(phases) => {
            updateItem(item.id, { phases });
            close();
            showToast(`${item.name}: dose history saved`);
          }}
        />
      );
    if (sheet.kind === "ladder")
      return (
        <LadderSheet
          item={item}
          onClose={close}
          onSave={(ladder) => {
            updateItem(item.id, { ladder });
            close();
            showToast(`${item.name}: ladder saved`);
          }}
        />
      );
    return null;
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
          lastWeight={series.at(-1) ?? null}
          todaysWeight={allWeights.filter((w) => w.date === todayStr).at(-1) ?? null}
          lastNight={lastNight}
          onOpenProgress={() => setTab("progress")}
          foodToday={foodlog[todayStr]?.entries?.length ? totals(foodlog[todayStr].entries) : null}
          calorieTarget={settings.calorieTarget}
          onLogFood={() => setTab("food")}
          checkinToday={checkins[todayStr] ?? null}
          onLogWeight={() => setSheet({ kind: "weight" })}
          onCheckIn={() => setSheet({ kind: "checkin" })}
          morning={morning}
          connection={connection}
          onAskCoach={() => setSheet({ kind: "coach" })}
        />
      );
    if (tab === "progress")
      return (
        <ProgressScreen
          stack={stack}
          doses={doses}
          weights={allWeights}
          series={series}
          body={body}
          wearable={wearable}
          foodlog={foodlog}
          onUseCalorieTarget={(kcal) => {
            setSettings((prev) => ({ ...prev, calorieTarget: kcal }));
            showToast(`Calorie target set to ${kcal.toLocaleString()} kcal`);
          }}
          onGoToFood={() => setTab("food")}
          checkins={checkins}
          symptoms={symptoms}
          settings={settings}
          focusItem={focusItem}
          focusCandidates={focusCandidates}
          plateau={plateau}
          ladderFor={ladderFor}
          onFocus={setFocus}
          onLogWeight={() => setSheet({ kind: "weight" })}
          onDeleteWeight={deleteWeight}
          onCheckIn={() => setSheet({ kind: "checkin" })}
          onSymptom={() => setSheet({ kind: "symptom" })}
          onDeleteSymptom={deleteSymptom}
          onGoToStack={() => setTab("stack")}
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
          personalMode={settings.personalMode}
          ladderFor={ladderFor}
          onOpenPhases={(item) => setSheet({ kind: "phases", itemId: item.id })}
          onOpenLadder={(item) => setSheet({ kind: "ladder", itemId: item.id })}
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
    if (tab === "food")
      return (
        <FoodScreen
          foodlog={foodlog}
          setFoodlog={setFoodlog}
          myFoods={myFoods}
          setMyFoods={setMyFoods}
          recentFoods={recentFoods}
          setRecentFoods={setRecentFoods}
          settings={settings}
          connection={connection}
          onToast={showToast}
        />
      );
    return null;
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

      {settingsOpen && (
        <SettingsSheet
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          setSettings={setSettings}
          connection={connection}
          setConnection={setConnection}
          onSync={syncWearables}
          onImport={importWearables}
          healthCounts={{ body: body.length, days: Object.keys(wearable).length, lastBody: body.at(-1)?.date ?? null }}
          push={push}
          setPush={setPush}
        />
      )}
      {renderSheet()}
    </div>
  );
}
