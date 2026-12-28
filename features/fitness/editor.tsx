import { useState } from "react";
import { Button, Field } from "@/components/ui/primitives";
import {
  lastDay,
  type Member,
  type History,
  type Exercise,
  type Item,
  type Plan,
  type Save,
} from "./client";

type Props = { today: string; member: Member; history: History; save: Save };
export function Plans({
  today,
  member,
  history,
  library,
  kind,
  save,
}: Props & { kind: Plan["kind"]; library: Exercise[] }) {
  const plans = history.plans
    .filter((p) => p.kind === kind)
    .sort((a, b) => b.revision - a.revision);
  const latest = plans[0];
  const workout = kind === "workout";
  const [preview, review] = useState(false);
  const [body, write] = useState(latest?.body ?? "");
  const [effective, date] = useState(
    latest && latest.effective > today ? latest.effective : today,
  );
  const [items, edit] = useState<Item[]>(
    () =>
      latest?.items?.map(({ exercise, sets, reps }) => ({
        exercise,
        sets,
        reps,
      })) ?? [],
  );
  function change(i: number, patch: Partial<Item>) {
    edit(items.map((item, n) => (i === n ? { ...item, ...patch } : item)));
  }
  async function submit(publish: boolean) {
    if (
      await save({
        op: kind,
        revision: latest?.revision ?? 0,
        publish,
        effective,
        ...(workout ? { items } : { body }),
      })
    )
      review(false);
  }
  return (
    <div>
      <h3>{workout ? "Workout" : "Nutrition"} plan</h3>
      <p>
        {latest
          ? "Revision " +
            latest.revision +
            " · " +
            (latest.published ? "Published" : "Draft")
          : "New plan"}
      </p>
      {preview ? (
        <section>
          <h3>Member preview · {effective}</h3>
          {workout ? (
            items.map((item, i) => {
              const exercise = library.find((e) => e.id === item.exercise);
              return (
                <article key={i}>
                  <strong>
                    {i + 1}. {exercise?.name} · {item.sets} × {item.reps}
                  </strong>
                  <p>{exercise?.instructions}</p>
                </article>
              );
            })
          ) : (
            <p>{body}</p>
          )}
          <p>
            Publishing makes this revision visible to {member.name} immediately.
          </p>
          <Button onClick={() => review(false)}>Back to edit</Button>
          <Button className="primary" onClick={() => submit(true)}>
            Publish plan
          </Button>
        </section>
      ) : (
        <>
          {workout && (
            <details open={!library.length}>
              <summary>Exercise library · {library.length}</summary>
              <p>
                New exercises are shared with this branch. Do not include member
                details.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  if (
                    await save({
                      op: "exercise",
                      ...Object.fromEntries(new FormData(f)),
                    })
                  )
                    f.reset();
                }}
              >
                <Field
                  id="exercise"
                  name="name"
                  label="Exercise name"
                  required
                  maxLength={80}
                />
                <Field
                  id="instructions"
                  name="instructions"
                  label="Instructions"
                  required
                  maxLength={500}
                />
                <Button type="submit">Create exercise</Button>
              </form>
              {library.map((x) => (
                <article key={x.id}>
                  <strong>{x.name}</strong>
                  <p>{x.instructions}</p>
                </article>
              ))}
            </details>
          )}
          <form
            className="coach-editor"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                  "value",
                ) === "preview"
              )
                review(true);
              else void submit(false);
            }}
          >
            <Field
              id="effective"
              label="Effective date"
              type="date"
              min={today}
              max={lastDay(member.end)}
              required
              value={effective}
              onChange={(e) => date(e.target.value)}
            />
            {workout ? (
              <>
                {items.map((item, i) => (
                  <div key={i} className="coach-item">
                    <label>
                      Exercise {i + 1}
                      <select
                        required
                        value={item.exercise}
                        onChange={(e) =>
                          change(i, { exercise: e.target.value })
                        }
                      >
                        {library.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Field
                      label="Sets"
                      id={"sets" + i}
                      type="number"
                      required
                      min={1}
                      max={50}
                      value={item.sets || ""}
                      onChange={(e) =>
                        change(i, { sets: Number(e.target.value) })
                      }
                    />
                    <Field
                      label="Reps"
                      id={"reps" + i}
                      type="number"
                      required
                      min={1}
                      max={500}
                      value={item.reps || ""}
                      onChange={(e) =>
                        change(i, { reps: Number(e.target.value) })
                      }
                    />
                    <Button
                      aria-label={"Remove exercise " + (i + 1)}
                      onClick={() => edit(items.filter((_, n) => n !== i))}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                <Button
                  disabled={!library.length || items.length >= 30}
                  onClick={() =>
                    edit([
                      ...items,
                      { exercise: library[0]!.id, sets: 3, reps: 10 },
                    ])
                  }
                >
                  Add exercise
                </Button>
              </>
            ) : (
              <label>
                Nutrition guidance
                <textarea
                  required
                  maxLength={1000}
                  rows={4}
                  value={body}
                  onChange={(e) =>
                    write(e.target.value.replace(/[\r\n]+/g, " "))
                  }
                />
              </label>
            )}
            <div>
              <Button type="submit" disabled={workout && !items.length}>
                Save draft
              </Button>
              <Button
                type="submit"
                value="preview"
                className="primary"
                disabled={workout ? !items.length : !body.trim()}
              >
                Preview
              </Button>
            </div>
          </form>
        </>
      )}
      {plans.length > 0 && (
        <details>
          <summary>Revision history · {plans.length}</summary>
          {plans.map((p) => (
            <article key={p.id}>
              <b>
                v{p.revision} · {p.published ? "Published" : "Draft"} ·{" "}
                {p.effective}
              </b>
              <p>
                {p.body ||
                  p.items
                    ?.map((x) => x.name + " " + x.sets + " × " + x.reps)
                    .join(", ")}
              </p>
            </article>
          ))}
        </details>
      )}
    </div>
  );
}

const units = { weight: "kg", height: "cm", waist: "cm", bodyFat: "%" };
export function Progress({ member, history, today, save }: Props) {
  const [day, date] = useState(today);
  const [metric, choose] = useState<keyof typeof units>("weight");
  const [selection, pick] = useState("");
  const options = history.plans
    .filter((p) => p.published && p.effective <= day)
    .flatMap((p) =>
      (p.items ?? []).map((item) => ({
        item,
        plan: p.id,
        revision: p.revision,
        key: p.id + "-" + item.position,
      })),
    );
  const option = options.find((x) => x.key === selection) ?? options[0];
  const current = history.entries.filter((e) => e.current);
  const log = current.find(
    (e) =>
      e.day === day &&
      e.plan === option?.plan &&
      e.position === option?.item.position,
  );
  const prior = current.find((e) => e.day === day && e.metric === metric);
  return (
    <div>
      <h3>Session & measurements</h3>
      <Field
        label="Session date"
        id="day"
        type="date"
        min={member.start}
        max={today}
        required
        value={day}
        onChange={(e) => date(e.target.value)}
      />
      {option ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const reps = String(new FormData(e.currentTarget).get("reps"))
              .trim()
              .split(/[, ]+/)
              .map(Number);
            void save({
              op: "log",
              plan: option.plan,
              position: option.item.position,
              day,
              revision: log?.revision ?? 0,
              reps,
            });
          }}
        >
          <label>
            Published workout
            <select value={option.key} onChange={(e) => pick(e.target.value)}>
              {options.map((x) => (
                <option key={x.key} value={x.key}>
                  v{x.revision} · {x.item.position}. {x.item.name} ·{" "}
                  {x.item.sets} × {x.item.reps}
                </option>
              ))}
            </select>
          </label>
          <Field
            key={option.key + day + log?.revision}
            label={"Reps per set, up to " + option.item.sets + " sets"}
            name="reps"
            id="actual"
            required
            placeholder="10, 9, 8"
            defaultValue={log?.reps?.join(", ")}
          />
          <Button
            className="primary"
            type="submit"
            disabled={log?.own === false}
          >
            {log
              ? log.own
                ? "Correct session"
                : "Member recorded"
              : "Log session"}
          </Button>
        </form>
      ) : (
        <p>No published workout for this date.</p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save({
            op: "measure",
            metric,
            unit: units[metric],
            value: Number(new FormData(e.currentTarget).get("value")),
            day,
            revision: prior?.revision ?? 0,
          });
        }}
      >
        <label>
          Measurement
          <select
            value={metric}
            onChange={(e) => choose(e.target.value as keyof typeof units)}
          >
            {Object.keys(units).map((k) => (
              <option key={k} value={k}>
                {k === "bodyFat" ? "Body fat" : k}
              </option>
            ))}
          </select>
        </label>
        <Field
          key={day + metric + prior?.revision}
          id="reading"
          name="value"
          type="number"
          label={"Value (" + units[metric] + ")"}
          required
          step=".01"
          min=".01"
          max={metric === "weight" ? 600 : metric === "bodyFat" ? 100 : 350}
          defaultValue={prior?.value ?? ""}
        />
        <Button
          type="submit"
          className="primary"
          disabled={prior?.own === false}
        >
          {prior
            ? prior.own
              ? "Correct measurement"
              : "Member recorded"
            : "Save measurement"}
        </Button>
      </form>
      <h3>Progress history</h3>
      {!current.length && <p>No entries yet.</p>}
      {history.trends
        .slice()
        .reverse()
        .map((t) => (
          <article key={t.metric + t.day}>
            {t.day} · {t.metric}{" "}
            <strong>
              {t.value} {t.unit}
            </strong>{" "}
            {t.delta !== null && (
              <span>
                {" "}
                · Change {t.delta > 0 ? "+" : ""}
                {t.delta} {t.unit}
              </span>
            )}
          </article>
        ))}
      {current
        .filter((e) => e.metric === "workout")
        .map((e) => (
          <article key={e.day + e.plan + e.position}>
            {e.day} ·{" "}
            {
              history.plans
                .find((p) => p.id === e.plan)
                ?.items?.find((i) => i.position === e.position)?.name
            }{" "}
            · {e.reps?.join(", ")} reps
          </article>
        ))}
    </div>
  );
}
