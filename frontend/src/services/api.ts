// Cliente tipado da API. Os caminhos são os mesmos das telas (D20, sem /api);
// o Accept: application/json explícito permite ao proxy distinguir as chamadas.

export interface CreateIdeaInput {
  authorRe: string;
  improvementArea: string;
  currentProcess: string;
  proposedImprovement: string;
  expectedBenefit: string;
  ideaDate: string; // YYYY-MM-DD
}

export const REVIEW_STATUSES = ["pending", "in_review", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export type IdeaStatus = ReviewStatus | "deleted";
export type HistoricalStatus = IdeaStatus | "cancelled";
export type StatusFilter = IdeaStatus | "active";

export interface StatusEvent {
  previousStatus: HistoricalStatus | null;
  newStatus: HistoricalStatus;
  reason: string | null;
  recordedAt: string;
  initialSnapshot: boolean;
}

function isStatus(value: unknown): value is IdeaStatus {
  return value === "deleted" || REVIEW_STATUSES.some((status) => status === value);
}

function isHistoricalStatus(value: unknown): value is HistoricalStatus {
  return value === "cancelled" || isStatus(value);
}

export function isIdeaUid(value: unknown): value is string {
  return (
    typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}

export interface Idea extends CreateIdeaInput {
  uid: string;
  ideaNumber: number;
  status: IdeaStatus;
  history?: StatusEvent[];
  statusReason: string | null; // justificativa da situação atual
  updatedAt: string | null;
  createdAt: string; // ISO 8601 UTC
}

export interface FieldError {
  field: string;
  message: string;
}

export interface HealthStatus {
  healthy: boolean;
}

export type ApiErrorKind = "network" | "http" | "invalid-response" | "aborted";

const GENERIC_MESSAGES: Record<ApiErrorKind, string> = {
  network: "Não foi possível conectar ao servidor. Tente novamente.",
  http: "Não foi possível concluir a operação. Tente novamente.",
  "invalid-response": "Resposta inesperada do servidor. Tente novamente.",
  aborted: "A requisição foi cancelada.",
};

const STATUS_MESSAGES: Record<number, string> = {
  400: "Dados inválidos.",
  404: "Ideia não encontrada.",
  413: "O conteúdo enviado é grande demais.",
  415: "Formato de envio não aceito.",
  503: "Serviço temporariamente indisponível.",
};

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  readonly fieldErrors: FieldError[];

  constructor(kind: ApiErrorKind, message: string, status?: number, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// A tela deve pedir confirmação antes de reenviar o cadastro com existingUid.
// existingIdeas traz todas as fichas ativas do mesmo autor e data (a mais recente
// primeiro), para a pessoa conferir antes de decidir.
export class DuplicateIdeaError extends ApiError {
  constructor(
    message: string,
    readonly existingUid: string,
    readonly existingIdeas: Idea[] = [],
  ) {
    super("http", message, 409);
    this.name = "DuplicateIdeaError";
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  confirmExistingUid?: string | undefined;
  body?: unknown;
  signal?: AbortSignal | undefined;
  // Status que devem ser devolvidos como resposta em vez de erro.
  acceptStatus?: number[];
}

interface RawResponse {
  status: number;
  data: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseFieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  const result: FieldError[] = [];
  for (const item of value) {
    if (isRecord(item) && typeof item.field === "string" && typeof item.message === "string") {
      result.push({ field: item.field, message: item.message });
    }
  }
  return result;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

async function request(path: string, options: RequestOptions = {}): Promise<RawResponse> {
  const { method = "GET", body, signal, acceptStatus = [] } = options;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.confirmExistingUid) headers["X-Confirm-Existing-Uid"] = options.confirmExistingUid;
  const init: RequestInit = { method, headers };
  if (signal) init.signal = signal;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  let response: Response;
  let data: unknown;
  try {
    response = await fetch(path, init);
    data = await readJson(response);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("aborted", GENERIC_MESSAGES.aborted);
    }
    throw new ApiError("network", GENERIC_MESSAGES.network);
  }

  if (response.ok || acceptStatus.includes(response.status)) {
    return { status: response.status, data };
  }

  const serverMessage = isRecord(data) && typeof data.message === "string" ? data.message : undefined;
  const fieldErrors = isRecord(data) ? parseFieldErrors(data.errors) : [];
  const message = serverMessage ?? STATUS_MESSAGES[response.status] ?? GENERIC_MESSAGES.http;

  if (
    response.status === 409 &&
    isRecord(data) &&
    data.code === "IDEA_ALREADY_REGISTERED" &&
    isIdeaUid(data.existingUid)
  ) {
    const existingIdeas =
      Array.isArray(data.existingIdeas) && data.existingIdeas.every(isIdea) ? data.existingIdeas : [];
    throw new DuplicateIdeaError(message, data.existingUid, existingIdeas);
  }
  throw new ApiError("http", message, response.status, fieldErrors);
}

function isIdea(value: unknown): value is Idea {
  return (
    isRecord(value) &&
    isIdeaUid(value.uid) &&
    Number.isInteger(value.ideaNumber) &&
    isStatus(value.status) &&
    (value.history === undefined ||
      (Array.isArray(value.history) &&
        value.history.every(
          (event) =>
            isRecord(event) &&
            isHistoricalStatus(event.newStatus) &&
            (event.previousStatus === null || isHistoricalStatus(event.previousStatus)) &&
            typeof event.recordedAt === "string" &&
            typeof event.initialSnapshot === "boolean" &&
            (event.reason === null || typeof event.reason === "string"),
        ))) &&
    (value.statusReason === null || typeof value.statusReason === "string") &&
    (value.updatedAt === null || typeof value.updatedAt === "string") &&
    typeof value.authorRe === "string" &&
    typeof value.improvementArea === "string" &&
    typeof value.currentProcess === "string" &&
    typeof value.proposedImprovement === "string" &&
    typeof value.expectedBenefit === "string" &&
    typeof value.ideaDate === "string" &&
    typeof value.createdAt === "string"
  );
}

function invalidResponse(status?: number): ApiError {
  return new ApiError("invalid-response", GENERIC_MESSAGES["invalid-response"], status);
}

export async function listIdeas(signal?: AbortSignal, filter: StatusFilter = "active"): Promise<Idea[]> {
  const path = filter === "active" ? "/ideas" : `/ideas?status=${filter}`;
  const { data, status } = await request(path, { signal });
  if (!Array.isArray(data) || !data.every(isIdea)) throw invalidResponse(status);
  return data;
}

// Filtros da busca. Campos vazios são ignorados; os filtros se combinam (E).
export interface IdeaSearch {
  status?: StatusFilter | "all";
  authorRe?: string;
  authorMatch?: "exact"; // sem este parâmetro, busca por trecho
  ideaDate?: string; // data exata da ficha (AAAA-MM-DD)
  dateFrom?: string; // início do período
  dateTo?: string; // fim do período
  ideaNumber?: string; // número da ideia ("Ideia N")
}

export interface IdeaPage {
  items: Idea[];
  counts: Record<IdeaStatus, number>;
  total: number;
  page: number;
  pageSize: number;
}

export async function searchIdeas(
  search: IdeaSearch & {
    page: number;
    pageSize: number;
    statuses: IdeaStatus[];
    sort: string;
    dir: string;
  },
  signal?: AbortSignal,
): Promise<IdeaPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const text = String(value).trim();
    if (text) params.set(key, text);
  }
  const { data, status } = await request(`/ideas?${params}`, { signal });
  if (
    !isRecord(data) ||
    !Array.isArray(data.items) ||
    !data.items.every(isIdea) ||
    !Number.isInteger(data.total) ||
    !isRecord(data.counts) ||
    ![...REVIEW_STATUSES, "deleted"].every((key) => isRecord(data.counts) && Number.isInteger(data.counts[key])) ||
    data.page !== search.page ||
    data.pageSize !== search.pageSize
  )
    throw invalidResponse(status);
  return data as unknown as IdeaPage;
}

function ideaPath(uid: string): string {
  if (!isIdeaUid(uid)) throw new ApiError("http", "UID da ideia inválido.", 400);
  return `/ideas/${uid}`;
}

async function requestIdea(path: string, options: RequestOptions): Promise<Idea> {
  const { data, status } = await request(path, options);
  if (!isIdea(data)) throw invalidResponse(status);
  return data;
}

export async function getIdea(uid: string, signal?: AbortSignal): Promise<Idea> {
  return requestIdea(ideaPath(uid), { signal });
}

export async function createIdea(
  input: CreateIdeaInput,
  signal?: AbortSignal,
  confirmExistingUid?: string,
): Promise<Idea> {
  return requestIdea("/ideas", { method: "POST", body: input, signal, confirmExistingUid });
}

export async function updateIdea(
  uid: string,
  input: CreateIdeaInput,
  signal?: AbortSignal,
  confirmExistingUid?: string,
): Promise<Idea> {
  return requestIdea(ideaPath(uid), { method: "PUT", body: input, signal, confirmExistingUid });
}

// Volta uma ideia excluída para pendente. Pode lançar DuplicateIdeaError.
export async function restoreIdea(uid: string, signal?: AbortSignal, confirmExistingUid?: string): Promise<Idea> {
  return requestIdea(ideaPath(uid), { method: "PATCH", body: { status: "pending" }, signal, confirmExistingUid });
}

export function reviewIdea(uid: string, status: Exclude<ReviewStatus, "pending">, reason: string) {
  const body = status === "rejected" ? { status, reason } : { status };
  return requestIdea(ideaPath(uid), { method: "PATCH", body });
}

export interface PeriodCount {
  start: string; // primeiro dia do período (AAAA-MM-DD)
  total: number;
}

// Resumo da home: só ideias ativas, agrupadas pela data da ficha.
export interface IdeaSummary {
  yearly: PeriodCount[];
  daily: PeriodCount[];
  recent: Pick<Idea, "uid" | "authorRe" | "ideaDate" | "improvementArea">[];
  weekStart: string; // segunda-feira da semana atual
  monthStart: string; // primeiro dia do mês atual
  totalActive: number;
  thisWeek: number;
  thisMonth: number;
  weeks: PeriodCount[]; // da mais antiga para a atual
  months: PeriodCount[];
  counts: Record<ReviewStatus, number>;
  approvedAuthors: { authorRe: string; total: number }[];
  topAuthors: { authorRe: string; total: number }[]; // ranking do mês atual
  years: number[]; // anos com fichas, do mais recente para o mais antigo
}

function isPeriodList(value: unknown): value is PeriodCount[] {
  return (
    Array.isArray(value) &&
    value.every((item) => isRecord(item) && typeof item.start === "string" && Number.isInteger(item.total))
  );
}

export async function getSummary(signal?: AbortSignal, filters: Record<string, string> = {}): Promise<IdeaSummary> {
  const { data, status } = await request("/ideas/summary?" + new URLSearchParams(filters), { signal });
  if (
    !isRecord(data) ||
    typeof data.weekStart !== "string" ||
    typeof data.monthStart !== "string" ||
    !Number.isInteger(data.totalActive) ||
    !Number.isInteger(data.thisWeek) ||
    !Number.isInteger(data.thisMonth) ||
    !isPeriodList(data.yearly) ||
    !isPeriodList(data.daily) ||
    !Array.isArray(data.recent) ||
    !data.recent.every(
      (i) =>
        isRecord(i) &&
        isIdeaUid(i.uid) &&
        typeof i.authorRe === "string" &&
        typeof i.ideaDate === "string" &&
        typeof i.improvementArea === "string",
    ) ||
    !isPeriodList(data.weeks) ||
    !isPeriodList(data.months) ||
    !Array.isArray(data.years) ||
    !data.years.every((y) => Number.isInteger(y)) ||
    !isRecord(data.counts) ||
    !REVIEW_STATUSES.every((key) => isRecord(data.counts) && Number.isInteger(data.counts[key])) ||
    !Array.isArray(data.approvedAuthors) ||
    !data.approvedAuthors.every((a) => isRecord(a) && typeof a.authorRe === "string" && Number.isInteger(a.total)) ||
    !Array.isArray(data.topAuthors) ||
    !data.topAuthors.every((a) => isRecord(a) && typeof a.authorRe === "string" && Number.isInteger(a.total))
  ) {
    throw invalidResponse(status);
  }
  return data as unknown as IdeaSummary;
}

export async function deleteIdea(uid: string, reason: string, signal?: AbortSignal): Promise<Idea> {
  return requestIdea(ideaPath(uid), { method: "DELETE", body: { reason }, signal });
}

// GET /health (503 é um resultado válido: serviço indisponível)
export async function getHealth(signal?: AbortSignal): Promise<HealthStatus> {
  const { data, status } = await request("/health", { signal, acceptStatus: [503] });
  const expected = status === 200 ? "ok" : "indisponivel";
  if (!isRecord(data) || data.status !== expected || data.database !== expected) {
    throw invalidResponse(status);
  }
  return { healthy: status === 200 };
}
