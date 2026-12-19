import { HttpError } from '../utils/httpError.js';

export function requireOrigin(appOrigin) {
  const allowed = new URL(appOrigin).origin;
  return (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('Origin');
    if (origin !== allowed) return next(new HttpError(403, 'FORBIDDEN', '허용되지 않은 요청 출처입니다.'));
    next();
  };
}
