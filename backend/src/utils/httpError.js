export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const badInput = () => new HttpError(400, 'BAD_INPUT', '입력값을 확인해 주세요.');
