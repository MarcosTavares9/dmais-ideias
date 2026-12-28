import { useState, type FormEvent } from "react";
import {
  DuplicateIdeaError,
  isApiError,
  type CreateIdeaInput,
  type FieldError,
  type Idea,
} from "../services/api";
import { todayIso } from "../lib/format";
import DuplicateDialog from "./DuplicateDialog";
import { Alert, Button } from "./ui";

const MAX_TEXT = 5000;

export const EMPTY_IDEA: CreateIdeaInput = {
  authorRe: "",
  improvementArea: "",
  currentProcess: "",
  proposedImprovement: "",
  expectedBenefit: "",
  ideaDate: "",
};

type FieldName = keyof CreateIdeaInput;

const TEXT_FIELDS: { name: FieldName; label: string; hint: string }[] = [
  { name: "improvementArea", label: "O que pode ser melhorado", hint: "Qual problema ou oportunidade foi percebido." },
  { name: "currentProcess", label: "Como é feito hoje", hint: "Descreva a situação atual." },
  { name: "proposedImprovement", label: "Como pode ser melhorado", hint: "A sugestão do colaborador." },
  { name: "expectedBenefit", label: "Qual é o benefício", hint: "O ganho esperado com a melhoria." },
];

// Validação local só para dar retorno imediato; a API continua sendo a fonte da verdade.
function validate(values: CreateIdeaInput): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  if (!/^[0-9]+$/.test(values.authorRe.trim())) errors.authorRe = "Informe o RE usando apenas números.";
  if (values.ideaDate === "") errors.ideaDate = "Informe a data da ficha.";
  for (const { name } of TEXT_FIELDS) {
    if (values[name].trim() === "") errors[name] = "Preencha este campo.";
    else if (values[name].length > MAX_TEXT) errors[name] = `Use no máximo ${MAX_TEXT} caracteres.`;
  }
  return errors;
}

function fromApi(errors: FieldError[]): Partial<Record<FieldName, string>> {
  const result: Partial<Record<FieldName, string>> = {};
  for (const { field, message } of errors) {
    if (field in EMPTY_IDEA) result[field as FieldName] = message;
  }
  return result;
}

interface IdeaFormProps {
  initial?: CreateIdeaInput;
  submitLabel: string;
  // Envia ao servidor. confirmUid vem do aviso de duplicidade.
  onSubmit: (input: CreateIdeaInput, confirmUid?: string) => Promise<Idea>;
  onSaved: (idea: Idea) => void;
  onCancel: () => void;
  bare?: boolean; // sem moldura própria, para uso dentro de um modal
}

export default function IdeaForm({
  initial = EMPTY_IDEA,
  submitLabel,
  onSubmit,
  onSaved,
  onCancel,
  bare = false,
}: IdeaFormProps) {
  const [values, setValues] = useState<CreateIdeaInput>(initial);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateIdeaError | null>(null);
  const [busy, setBusy] = useState(false);

  function change(name: FieldName, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function send(confirmUid?: string) {
    setBusy(true);
    setFormError(null);
    try {
      const idea = await onSubmit(values, confirmUid);
      onSaved(idea);
    } catch (error) {
      setBusy(false);
      if (error instanceof DuplicateIdeaError) {
        setDuplicate(error);
      } else if (isApiError(error)) {
        setDuplicate(null);
        setErrors(fromApi(error.fieldErrors));
        setFormError(error.message);
      } else {
        setFormError("Erro inesperado. Tente novamente.");
      }
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return; // evita envio duplo
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError("Corrija os campos indicados.");
      return;
    }
    void send();
  }

  const inputClass = (name: FieldName) =>
    `mt-1 w-full rounded-md border bg-white px-3 py-2 ${errors[name] ? "border-red-500" : "border-steel-200"}`;
  const labelClass = "block text-sm font-semibold text-navy-900";

  return (
    <form onSubmit={handleSubmit} noValidate className={bare ? "space-y-5" : "space-y-5 rounded-xl border border-steel-100 bg-white p-4 shadow-sm sm:p-6"}>
      {formError ? <Alert kind="error">{formError}</Alert> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="authorRe" className={labelClass}>
            RE do autor
          </label>
          <input
            id="authorRe"
            inputMode="numeric"
            autoComplete="off"
            value={values.authorRe}
            onChange={(e) => change("authorRe", e.target.value)}
            aria-invalid={Boolean(errors.authorRe)}
            aria-describedby="authorRe-msg"
            className={inputClass("authorRe")}
          />
          <p id="authorRe-msg" className={`mt-1 text-xs ${errors.authorRe ? "font-semibold text-red-600" : "text-steel-600"}`}>
            {errors.authorRe ?? "Somente números. Zeros à esquerda são mantidos."}
          </p>
        </div>
        <div>
          <label htmlFor="ideaDate" className={labelClass}>
            Data da ficha
          </label>
          <input
            id="ideaDate"
            type="date"
            value={values.ideaDate}
            onChange={(e) => change("ideaDate", e.target.value)}
            aria-invalid={Boolean(errors.ideaDate)}
            aria-describedby="ideaDate-msg"
            className={inputClass("ideaDate")}
          />
          <p id="ideaDate-msg" className={`mt-1 text-xs ${errors.ideaDate ? "font-semibold text-red-600" : "text-steel-600"}`}>
            {errors.ideaDate ?? "A data escrita na ficha de papel."}{" "}
            {values.ideaDate === "" ? (
              <button type="button" className="text-brand-600 underline" onClick={() => change("ideaDate", todayIso())}>
                Usar hoje
              </button>
            ) : null}
          </p>
        </div>
      </div>

      {TEXT_FIELDS.map(({ name, label, hint }) => (
        <div key={name}>
          <label htmlFor={name} className={labelClass}>
            {label}
          </label>
          <textarea
            id={name}
            rows={4}
            value={values[name]}
            onChange={(e) => change(name, e.target.value)}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={`${name}-msg`}
            className={inputClass(name)}
          />
          <p id={`${name}-msg`} className={`mt-1 text-xs ${errors[name] ? "font-semibold text-red-600" : "text-steel-600"}`}>
            {errors[name] ?? `${hint} (${values[name].length}/${MAX_TEXT})`}
          </p>
        </div>
      ))}

      <div className="flex flex-col-reverse gap-2 border-t border-steel-100 pt-4 sm:flex-row sm:justify-end">
        <Button onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy && !duplicate ? "Salvando…" : submitLabel}
        </Button>
      </div>

      {duplicate ? (
        <DuplicateDialog
          message={duplicate.message}
          existing={duplicate.existingIdeas}
          busy={busy}
          onCancel={() => setDuplicate(null)}
          onConfirm={() => {
            const uid = duplicate.existingUid;
            void send(uid);
          }}
        />
      ) : null}
    </form>
  );
}
