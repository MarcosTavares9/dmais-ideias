export interface FieldError {
  field: string;
  message: string;
}

// Erro com status HTTP e mensagem segura (pt-BR) para o cliente.
export class HttpError extends Error {
  readonly status: number;
  readonly fieldErrors: FieldError[] | undefined;

  constructor(status: number, message: string, fieldErrors?: FieldError[]) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}
