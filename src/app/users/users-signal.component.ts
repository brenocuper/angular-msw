import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { UsersService } from '../users.service';

@Component({
  selector: 'app-users-signal',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './users-signal.component.html',
})
export class UsersSignalComponent {
  readonly usersService = inject(UsersService);
  readonly users = toSignal(this.usersService.users$, { initialValue: [] });

  firstName = '';
  lastName = '';

  async submit() {
    const firstName = this.firstName.trim();
    const lastName = this.lastName.trim();

    if (!firstName || !lastName) return;

    const ok = await this.usersService.createUser({ firstName, lastName });
    if (ok) {
      this.firstName = '';
      this.lastName = '';
    }
  }
}
