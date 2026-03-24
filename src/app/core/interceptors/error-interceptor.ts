import { HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

/**
 * Global error interceptor for logging.
 * Does NOT redirect on 401 since auth is handled purely via AuthGuard + localStorage.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error) => {
      console.error(`HTTP Error ${error.status}: ${req.method} ${req.url}`, error.message);
      return throwError(() => error);
    })
  );
};

