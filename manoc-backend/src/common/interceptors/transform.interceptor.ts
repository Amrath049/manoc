import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponsePayload<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
  message: string;
}

interface ServiceEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
  message?: string;
}

function isServiceEnvelope<T>(value: unknown): value is ServiceEnvelope<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'data' in value &&
    ('meta' in value || 'message' in value)
  );
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponsePayload<T>> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponsePayload<T>> {
    return next.handle().pipe(
      map((result) => {
        if (isServiceEnvelope<T>(result)) {
          return {
            success: true as const,
            data: result.data,
            ...(result.meta !== undefined ? { meta: result.meta } : {}),
            message: result.message ?? 'Request completed successfully',
          };
        }

        return {
          success: true as const,
          data: result,
          message: 'Request completed successfully',
        };
      }),
    );
  }
}
