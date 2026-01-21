import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { BehaviorSubject, catchError, finalize, firstValueFrom, of, shareReplay, switchMap } from 'rxjs';

export type User = { id: string; firstName: string; lastName: string };
export type NewUserPayload = { firstName: string; lastName: string };

@Injectable({ providedIn: 'root' })
export class UsersService {
  private http = inject(HttpClient);
  private refresh$ = new BehaviorSubject<void>(undefined);

  loading = signal(false);
  saving = signal(false);
  error = signal<string | null>(null);

  users$ = this.refresh$.pipe(
    switchMap(() => {
      this.loading.set(true);
      this.error.set(null);
      return this.http.get<User[]>('/users').pipe(
        catchError(() => {
          this.error.set('Falha ao carregar usuários');
          return of([] as User[]);
        }),
        finalize(() => this.loading.set(false)),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  refresh() {
    this.refresh$.next();
  }

  async createUser(payload: NewUserPayload): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);

    try {
      await firstValueFrom(this.http.post<User>('/users', payload));
      this.refresh();
      return true;
    } catch {
      this.error.set('Falha ao criar usuário');
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
