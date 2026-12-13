import { saveEntity, archiveEntity } from "@/app/actions/crud";
import { ENTITIES, getFields, toInputValue, type EntityName, type FieldSpec, type Option, type RefName } from "@/lib/entities";

type Refs = Partial<Record<RefName, Option[]>>;

function FieldInput({ f, value, refs }: { f: FieldSpec; value: unknown; refs: Refs }) {
  const v = f.type === "refmulti" ? "" : toInputValue(f, value);
  const common = { name: f.name, id: `f-${f.name}`, className: "field" };
  switch (f.type) {
    case "textarea":
      return <textarea {...common} defaultValue={v} required={f.required} />;
    case "bool":
      return (
        <>
          <input type="hidden" name={`_has_${f.name}`} value="1" />
          <input type="checkbox" name={f.name} id={`f-${f.name}`} defaultChecked={!!value} className="h-4 w-4" />
        </>
      );
    case "select":
      return (
        <select {...common} defaultValue={v}>
          {!f.required && <option value="">—</option>}
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "ref":
      return (
        <select {...common} defaultValue={v}>
          <option value="">— не выбрано —</option>
          {(refs[f.ref!] ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "refmulti": {
      const selected = new Set(Array.isArray(value) ? (value as { id: string }[]).map((x) => (typeof x === "string" ? x : x.id)) : []);
      return (
        <>
          <input type="hidden" name={`_has_${f.name}`} value="1" />
          <select name={f.name} id={`f-${f.name}`} multiple className="field" style={{ minHeight: 96 }} defaultValue={[...selected]}>
            {(refs[f.ref!] ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </>
      );
    }
    case "date":
      return <input type="date" {...common} defaultValue={v} required={f.required} />;
    case "money":
    case "int":
    case "float":
    case "prob":
      return <input type="text" inputMode="decimal" {...common} defaultValue={v} required={f.required} />;
    default:
      return <input type="text" {...common} defaultValue={v} required={f.required} />;
  }
}

/** Универсальная форма создания/редактирования по реестру полей. */
export function EntityForm({
  entity,
  record,
  refs = {},
  back,
  only,
  defaults = {},
  submitLabel,
  allowArchive = false,
  compact = false,
}: {
  entity: EntityName;
  record?: Record<string, unknown> & { id: string };
  refs?: Refs;
  back: string;
  only?: string[];
  defaults?: Record<string, unknown>;
  submitLabel?: string;
  allowArchive?: boolean;
  compact?: boolean;
}) {
  const fields = getFields(entity).filter((f) => !only || only.includes(f.name));
  return (
    <div>
      <form action={saveEntity} className={`grid gap-3 ${compact ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <input type="hidden" name="_entity" value={entity} />
        <input type="hidden" name="_back" value={back} />
        {record && <input type="hidden" name="_id" value={record.id} />}
        {fields.map((f) => (
          <label key={f.name} htmlFor={`f-${f.name}`} className={`block ${f.wide && !compact ? "sm:col-span-2" : ""} ${f.type === "bool" ? "flex items-center gap-2" : ""}`}>
            {f.type !== "bool" && (
              <span className="mb-1 block text-xs text-fg-muted">
                {f.label}
                {f.required && " *"}
              </span>
            )}
            <FieldInput f={f} value={record ? record[f.name] : defaults[f.name]} refs={refs} />
            {f.type === "bool" && <span className="text-sm">{f.label}</span>}
            {f.help && f.type !== "bool" && <span className="mt-0.5 block text-[11px] text-fg-muted">{f.help}</span>}
          </label>
        ))}
        <div className={`flex items-center gap-2 ${compact ? "sm:col-span-3" : "sm:col-span-2"}`}>
          <button className="btn" type="submit">
            {submitLabel ?? (record ? "Сохранить" : `Добавить: ${ENTITIES[entity].label.toLowerCase()}`)}
          </button>
        </div>
      </form>
      {record && allowArchive && (
        <form action={archiveEntity} className="mt-2">
          <input type="hidden" name="_entity" value={entity} />
          <input type="hidden" name="_id" value={record.id} />
          <input type="hidden" name="_back" value={back} />
          <button className="text-xs text-fg-muted underline hover:text-risk" type="submit">
            В архив
          </button>
        </form>
      )}
    </div>
  );
}

/** Сворачиваемый блок «Изменить» / «+ Добавить». */
export function Editor({ label, children, open = false }: { label: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="group" open={open}>
      <summary className="inline-block text-xs text-fg-muted underline underline-offset-2 hover:text-fg">{label}</summary>
      <div className="mt-3 border-l-2 border-line pl-4">{children}</div>
    </details>
  );
}
