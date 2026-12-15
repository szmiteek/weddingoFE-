import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Cost, CostCreateCommand, CostUpdateCommand } from '../models/cost.model';

@Injectable({ providedIn: 'root' })
export class CostService {
  private http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/cost`;

  getByEventId(eventId: number): Observable<Cost[]> {
    return this.http.get<Cost[]>(`${this.baseUrl}/event/${eventId}`);
  }

  create(command: CostCreateCommand): Observable<Cost> {
    return this.http.post<Cost>(this.baseUrl, command);
  }

  update(id: number, command: CostUpdateCommand): Observable<Cost> {
    return this.http.put<Cost>(`${this.baseUrl}/${id}`, command);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
