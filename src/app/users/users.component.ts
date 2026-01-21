import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UsersService } from '../users.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [FormsModule, AsyncPipe],
  templateUrl: './users.component.html',
})
export class UsersComponent {
  readonly usersService = inject(UsersService);
  readonly users$ = this.usersService.users$;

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
