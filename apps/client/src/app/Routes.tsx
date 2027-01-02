import { type Goal, GoalId } from "@voila/types";
import type { ReactNode } from "react";
import { Redirect, Route, Switch, useLocation } from "wouter";
import { strings } from "#app/language";
import { AccessSettings, useVisit } from "#features/access";
import { BackupSettings } from "#features/backups";
import { FinishGoal, GoalDetail, GoalForm, GoalNotFound, InProgressList, SomedayList, useGoals } from "#features/goals";
import { MemoryCard } from "#features/memories";
import { ReminderSettings } from "#features/reminders";
import { GoalStack } from "#features/stack";
import { OfflineSettings } from "#features/sync";
import { Timeline } from "#features/timeline";
import { YearInvitation, YearReview } from "#features/year";
import { useT } from "#shared/hooks";
import { Clock } from "#shared/lib";
import { Button, Screen } from "#shared/ui";

/** Every address in the app, and the screen it shows. */
export const Routes = () => {
  const t = useT(strings);
  const [, go] = useLocation();
  const { goals, status } = useGoals();
  const { data: visit } = useVisit();
  const thisYear = Clock.now().getFullYear();

  if (status === "failed") {
    return (
      <Screen title={t("failed")}>
        <p className="text-base text-muted">{t("failedText")}</p>
        <Button className="self-start" onClick={() => location.reload()}>
          {t("retry")}
        </Button>
      </Screen>
    );
  }
  if (status === "loading") return <div role="status" aria-label={t("loading")} className="flex-1" />;

  const withGoal = (id: string, show: (goal: Goal) => ReactNode) => {
    const goal = goals.find((candidate) => candidate.id === GoalId(id));
    return goal ? show(goal) : <GoalNotFound />;
  };

  return (
    <Switch>
      <Route path="/">
        <main className="flex flex-1 flex-col md:flex-row">
          <div className="flex min-w-0 md:flex-1">
            <GoalStack goals={goals} year={thisYear} />
          </div>
          <div className="flex flex-col gap-7 px-6 pt-6 pb-8 md:min-w-0 md:flex-1 md:px-10 md:pt-11">
            <YearInvitation goals={goals} />
            <MemoryCard goals={goals} />
            <InProgressList goals={goals} />
            <SomedayList goals={goals} />
          </div>
        </main>
      </Route>
      <Route path="/goals/new">
        <GoalForm back="/" onSaved={(goal) => go(goal.finishedOn ? "/timeline" : `/goals/${goal.id}`)} />
      </Route>
      <Route path="/goals/:id/edit">
        {({ id }) =>
          withGoal(id, (goal) => (
            <GoalForm key={goal.id} goal={goal} back={`/goals/${goal.id}`} onSaved={() => go(`/goals/${goal.id}`)} />
          ))
        }
      </Route>
      <Route path="/goals/:id/finish">
        {({ id }) => withGoal(id, (goal) => <FinishGoal key={goal.id} goal={goal} goals={goals} />)}
      </Route>
      <Route path="/goals/:id">
        {({ id }) => withGoal(id, (goal) => <GoalDetail key={goal.id} goal={goal} onRemoved={() => go("/")} />)}
      </Route>
      <Route path="/timeline">
        <Timeline goals={goals} />
      </Route>
      <Route path="/year/:year">
        {({ year }) => {
          const isYear = /^\d{4}$/.test(year);
          return isYear ? (
            <YearReview goals={goals} year={Number(year)} thisYear={thisYear} />
          ) : (
            <Redirect to={`/year/${thisYear}`} />
          );
        }}
      </Route>
      <Route path="/settings">
        <AccessSettings online={visit?.session === "live"}>
          <OfflineSettings />
          <ReminderSettings />
          <BackupSettings />
        </AccessSettings>
      </Route>
      <Route path="/access">
        <Redirect to="/settings" />
      </Route>
      <Route>
        <Redirect to="/" />
      </Route>
    </Switch>
  );
};
