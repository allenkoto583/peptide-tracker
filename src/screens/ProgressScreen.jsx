import WeightCard from "../components/WeightCard.jsx";
import WorkingCard from "../components/WorkingCard.jsx";
import LevelCard from "../components/LevelCard.jsx";
import FeelCard from "../components/FeelCard.jsx";
import LadderStatus from "../components/LadderStatus.jsx";
import BodyCard from "../components/BodyCard.jsx";
import RecoveryCard from "../components/RecoveryCard.jsx";
import EnergyCard from "../components/EnergyCard.jsx";
import { peptides } from "../data/peptides.js";

// Progress answers "is my protocol working?" from what's been logged:
// weight trend, the rate at each dose step, estimated levels, how you've
// felt, and (in personal mode) where your own ladder rules stand.
export default function ProgressScreen({
  stack,
  doses,
  weights,
  series,
  body,
  wearable,
  foodlog,
  onUseCalorieTarget,
  onGoToFood,
  checkins,
  symptoms,
  settings,
  focusItem,
  focusCandidates,
  plateau,
  ladderFor,
  onFocus,
  onLogWeight,
  onDeleteWeight,
  onCheckIn,
  onSymptom,
  onDeleteSymptom,
  onGoToStack,
}) {
  const withPk = stack
    .map((item) => ({ item, pk: peptides.find((p) => p.id === item.peptideId)?.pk }))
    .filter((x) => x.pk);

  const ladders = settings.personalMode
    ? stack
        .filter((item) => item.ladder?.steps?.length)
        .map((item) => ({ item, result: ladderFor(item) }))
    : [];

  return (
    <div className="progress">
      <WeightCard
        series={series}
        weights={weights}
        focusItem={focusItem}
        onLog={onLogWeight}
        onDelete={onDeleteWeight}
      />

      <BodyCard body={body} />

      <WorkingCard
        series={series}
        focusItem={focusItem}
        candidates={focusCandidates}
        onFocus={onFocus}
        plateau={plateau}
        settings={settings}
      />

      <EnergyCard
        foodlog={foodlog}
        series={series}
        focusItem={focusItem}
        settings={settings}
        onUseTarget={onUseCalorieTarget}
        onGoToFood={onGoToFood}
      />

      {withPk.map(({ item, pk }) => (
        <LevelCard key={item.id} item={item} pk={pk} doses={doses} />
      ))}

      <RecoveryCard days={wearable} focusItem={focusItem} doses={doses} />

      <FeelCard
        checkins={checkins}
        symptoms={symptoms}
        doses={doses}
        stack={stack}
        onCheckIn={onCheckIn}
        onSymptom={onSymptom}
        onDeleteSymptom={onDeleteSymptom}
      />

      {settings.personalMode && (
        <section className="card progress-card" aria-labelledby="ladder-title">
          <div className="progress-card-head">
            <h2 id="ladder-title">Your ladder</h2>
          </div>
          {ladders.length === 0 ? (
            <>
              <p className="muted empty-copy">
                Write a ladder for a compound in My Stack (Edit, then Ladder) and
                its rules are checked here.
              </p>
              <button className="link-button" onClick={onGoToStack}>
                Go to My Stack
              </button>
            </>
          ) : (
            ladders.map(({ item, result }) => (
              <div key={item.id} className="ladder-block">
                {ladders.length > 1 && <h3 className="progress-subhead">{item.name}</h3>}
                <LadderStatus result={result} item={item} />
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}
