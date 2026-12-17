import { Injectable } from '@nestjs/common';

@Injectable()
export class MetricsService {
  private readonly httpRequests = new Map<string, number>();
  private dbTransactionsTotal = 0;
  private rlsContextExecutionsTotal = 0;

  incrementHttpRequest(method: string, route: string, statusCode: number): void {
    const key = `${method}|${route}|${statusCode}`;
    this.httpRequests.set(key, (this.httpRequests.get(key) ?? 0) + 1);
  }

  incrementDbTransaction(): void {
    this.dbTransactionsTotal += 1;
  }

  incrementRlsContextExecution(): void {
    this.rlsContextExecutionsTotal += 1;
  }

  renderPrometheus(): string {
    const lines: string[] = [
      '# HELP campusos_http_requests_total Total HTTP requests handled by CampusOS API',
      '# TYPE campusos_http_requests_total counter',
    ];
    for (const [key, count] of this.httpRequests.entries()) {
      const [method, route, status] = key.split('|');
      lines.push(
        `campusos_http_requests_total{method="${method}",route="${route}",status="${status}"} ${count}`,
      );
    }
    lines.push(
      '# HELP campusos_db_transactions_total Total database transactions started',
      '# TYPE campusos_db_transactions_total counter',
      `campusos_db_transactions_total ${this.dbTransactionsTotal}`,
      '# HELP campusos_rls_context_executions_total Total tenant-scoped RLS transactions',
      '# TYPE campusos_rls_context_executions_total counter',
      `campusos_rls_context_executions_total ${this.rlsContextExecutionsTotal}`,
    );
    return `${lines.join('\n')}\n`;
  }
}
