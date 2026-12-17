/** Ошибка внешнего сервиса с кодом, который безопасно отдавать клиенту. */
export class UpstreamError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
