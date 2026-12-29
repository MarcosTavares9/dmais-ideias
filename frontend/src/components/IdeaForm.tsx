import { useState, type FormEvent } from "react";
import { DuplicateIdeaError, isApiError, type CreateIdeaInput, type FieldError, type Idea } from "../services/api";
import { onlyDigits, todayIso } from "../lib/format";
import DuplicateDialog from "./DuplicateDialog";
import { Alert, Button } from "./ui";
import "./IdeaForm.scss";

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

const TEXT_FIELDS: { name: FieldName; label: string; hint: string; step: 1 | 2 }[] = [
  {
    name: "improvementArea",
    label: "O que pode ser melhorado",
    hint: "Qual problema ou oportunidade foi percebido.",
    step: 1,
  },
  { name: "currentProcess", label: "Como é feito hoje", hint: "Descreva a situação atual.", step: 2 },
  { name: "proposedImprovement", label: "Como pode ser melhorado", hint: "A sugestão do colaborador.", step: 2 },
  { name: "expectedBenefit", label: "Qual é o benefício", hint: "O ganho esperado com a melhoria.", step: 2 },
];

// Validação local só para dar retorno imediato; a API continua sendo a fonte da verdade.
function validate(values: CreateIdeaInput): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  if (!/^[0-9]+$/.test(values.authorRe.trim())) errors.authorRe = "Informe o RE usando apenas números.";
  if (values.ideaDate === "") errors.ideaDate = "Informe a data da ficha.";
  else if (values.ideaDate > todayIso()) errors.ideaDate = "A data da ficha não pode ser futura.";
  for (const { name } of TEXT_FIELDS) {
    if (values[name].trim() === "") errors[name] = "Preencha este campo.";
    else if (values[name].length > MAX_TEXT) errors[name] = `Use no máximo ${MAX_TEXT} caracteres.`;
  }
  return errors;
}

const STEP1_FIELDS: FieldName[] = [
  "authorRe",
  "ideaDate",
  ...TEXT_FIELDS.filter((f) => f.step === 1).map((f) => f.name),
];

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
  // No celular o formulário tem duas etapas; no computador aparece inteiro.
  const [step, setStep] = useState<1 | 2>(1);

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
      if (STEP1_FIELDS.some((name) => found[name])) setStep(1);
      return;
    }
    void send();
  }

  // "Próximo" (celular): confere só os campos da etapa 1 antes de avançar.
  function next() {
    const found = validate(values);
    const stepErrors = Object.fromEntries(
      STEP1_FIELDS.filter((name) => found[name]).map((name) => [name, found[name]]),
    );
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      setFormError("Corrija os campos indicados.");
      return;
    }
    setFormError(null);
    setStep(2);
  }

  const stepClass = (n: 1 | 2) => `idea-form__step ${step === n ? "idea-form__step--current" : ""}`.trim();

  const inputClass = (name: FieldName) => `idea-form__input ${errors[name] ? "idea-form__input--invalid" : ""}`.trim();
  const hintClass = (name: FieldName) => `idea-form__hint ${errors[name] ? "idea-form__hint--error" : ""}`.trim();

  return (
    <form onSubmit={handleSubmit} noValidate className={bare ? "idea-form" : "idea-form idea-form--card"}>
      {formError ? <Alert kind="error">{formError}</Alert> : null}

      <p className="idea-form__progress" aria-live="polite">
        Etapa {step} de 2
      </p>

      <div className={`${stepClass(1)} idea-form__row`}>
        <div>
          <label htmlFor="authorRe" className="idea-form__label">
            RE do autor
          </label>
          <input
            id="authorRe"
            inputMode="numeric"
            autoComplete="off"
            value={values.authorRe}
            onChange={(e) => change("authorRe", onlyDigits(e.target.value))}
            aria-invalid={Boolean(errors.authorRe)}
            aria-describedby="authorRe-msg"
            className={inputClass("authorRe")}
          />
          <p id="authorRe-msg" className={hintClass("authorRe")}>
            {errors.authorRe ?? "Somente números. Zeros à esquerda são mantidos."}
          </p>
        </div>
        <div>
          <label htmlFor="ideaDate" className="idea-form__label">
            Data da ficha
          </label>
          <input
            id="ideaDate"
            type="date"
            max={todayIso()}
            value={values.ideaDate}
            onChange={(e) => change("ideaDate", e.target.value)}
            aria-invalid={Boolean(errors.ideaDate)}
            aria-describedby="ideaDate-msg"
            className={inputClass("ideaDate")}
          />
          <p id="ideaDate-msg" className={hintClass("ideaDate")}>
            {errors.ideaDate ?? "A data escrita na ficha de papel."}{" "}
            {values.ideaDate === "" ? (
              <button type="button" className="idea-form__link-button" onClick={() => change("ideaDate", todayIso())}>
                Usar hoje
              </button>
            ) : null}
          </p>
        </div>
      </div>

      <div className="idea-form__texts">
        {TEXT_FIELDS.map(({ name, label, hint, step: fieldStep }) => (
          <div
            key={name}
            className={`${stepClass(fieldStep)} ${fieldStep === 1 || name === "expectedBenefit" ? "idea-form__full" : ""}`.trim()}
          >
            <label htmlFor={name} className="idea-form__label">
              {label}
            </label>
            <textarea
              id={name}
              rows={3}
              value={values[name]}
              onChange={(e) => change(name, e.target.value)}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={`${name}-msg`}
              className={inputClass(name)}
            />
            <p id={`${name}-msg`} className={hintClass(name)}>
              {errors[name] ?? `${hint} (${values[name].length}/${MAX_TEXT})`}
            </p>
          </div>
        ))}
      </div>

      <div className="idea-form__actions">
        {step === 2 ? (
          <Button className="idea-form__mobile-only" onClick={() => setStep(1)} disabled={busy}>
            Voltar
          </Button>
        ) : null}
        <Button className={step === 2 ? "idea-form__desktop-only" : ""} onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        {step === 1 ? (
          <Button className="idea-form__mobile-only" variant="primary" onClick={next}>
            Próximo
          </Button>
        ) : null}
        <Button type="submit" variant="primary" className={step === 1 ? "idea-form__desktop-only" : ""} disabled={busy}>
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
