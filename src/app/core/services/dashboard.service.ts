import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DashboardData } from '../models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/dashboard`;

  /** Without a year the backend answers for the current one. */
  get(year?: number): Observable<DashboardData> {
    const params = year != null ? new HttpParams().set('year', year) : undefined;
    return this.http.get<DashboardData>(this.baseUrl, { params });
  }
}
