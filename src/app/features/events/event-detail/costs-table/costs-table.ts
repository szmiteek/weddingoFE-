import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { DecimalPipe } from '@angular/common';
import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { Cost, CostUpdateCommand } from '../../../../core/models/cost.model';
import { CostService } from '../../../../core/services/cost.service';
import { NotificationService } from '../../../../core/services/notification.service';

@Component({
  selector: 'app-costs-table',
  imports: [ReactiveFormsModule, DecimalPipe, CdkDropList, CdkDrag, CdkDragHandle],
  templateUrl: './costs-table.html',
})
export class CostsTable {
  private fb = inject(FormBuilder);
  private costService = inject(CostService);
  private notifications = inject(NotificationService);

  eventId = input.required<number>();
  costs = input.required<Cost[]>();

  changed = output<Cost[]>();

  protected saving = signal(false);
  protected editMode = signal(false);

  /** Row order isn't a form field, so moving rows doesn't mark the form dirty — track it separately. */
  private orderChanged = false;

  protected form = this.fb.group({
    rows: this.fb.array<ReturnType<typeof this.createRow>>([]),
  });

  constructor() {
    effect(() => {
      const costs = this.costs();
      // Untracked: rebuildRows reads editMode, and tracking it here would wipe rows added from the empty state.
      untracked(() => this.rebuildRows(costs));
    });

    effect(() => {
      const enabled = this.editMode();
      this.rows.controls.forEach((row) => this.setRowEnabled(row, enabled));
    });
  }

  get rows(): FormArray<ReturnType<typeof this.createRow>> {
    return this.form.get('rows') as FormArray<ReturnType<typeof this.createRow>>;
  }

  private rebuildRows(costs: Cost[]): void {
    this.rows.clear();
    this.orderChanged = false;
    const enabled = this.editMode();
    for (const cost of costs) {
      const row = this.createRow(cost.id, cost.name, cost.price);
      this.setRowEnabled(row, enabled);
      this.rows.push(row);
    }
  }

  private createRow(id: number | null, name = '', price: number | null = null) {
    return this.fb.group({
      id: this.fb.control<number | null>(id),
      name: this.fb.nonNullable.control(name, Validators.required),
      price: this.fb.control<number | null>(price, [Validators.required, Validators.min(0)]),
    });
  }

  private setRowEnabled(row: ReturnType<typeof this.createRow>, enabled: boolean): void {
    const opts = { emitEvent: false };
    [row.controls.name, row.controls.price].forEach((control) => {
      if (enabled) {
        control.enable(opts);
      } else {
        control.disable(opts);
      }
    });
  }

  startEdit(): void {
    this.editMode.set(true);
  }

  cancelEdit(): void {
    this.rebuildRows(this.costs());
    this.editMode.set(false);
  }

  addRow(): void {
    // Adding from the empty state doubles as entering edit mode.
    this.editMode.set(true);
    const row = this.createRow(null);
    this.setRowEnabled(row, true);
    this.rows.push(row);
  }

  canReorder(): boolean {
    return this.editMode() && !this.saving();
  }

  onDrop(event: CdkDragDrop<unknown>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    const row = this.rows.at(event.previousIndex);
    this.rows.removeAt(event.previousIndex, { emitEvent: false });
    this.rows.insert(event.currentIndex, row);
    this.orderChanged = true;
  }

  total(): number {
    return this.rows.controls.reduce((sum, row) => sum + (row.getRawValue().price ?? 0), 0);
  }

  isInvalid(index: number, field: 'name' | 'price'): boolean {
    if (this.isRowBlank(index)) {
      return false;
    }
    return this.rows.at(index).controls[field].invalid;
  }

  private isRowBlank(index: number): boolean {
    const value = this.rows.at(index).getRawValue();
    return !value.name?.trim() && value.price == null;
  }

  hasInvalidRows(): boolean {
    return this.rows.controls.some((row, index) => !this.isRowBlank(index) && row.invalid);
  }

  hasChanges(): boolean {
    return (
      this.orderChanged ||
      this.rows.controls.some((row, index) =>
        row.getRawValue().id == null ? !this.isRowBlank(index) : row.dirty,
      )
    );
  }

  canSave(): boolean {
    return this.hasChanges() && !this.hasInvalidRows();
  }

  save(): void {
    if (!this.canSave()) {
      return;
    }

    const toSave: { id: number | null; command: CostUpdateCommand }[] = [];

    let position = 0;
    this.rows.controls.forEach((row, index) => {
      if (this.isRowBlank(index)) {
        return;
      }
      const value = row.getRawValue();
      toSave.push({
        id: value.id,
        command: { name: value.name, price: value.price!, position: position++ },
      });
    });

    if (toSave.length === 0) {
      return;
    }

    this.saving.set(true);
    const requests = toSave.map(({ id, command }) =>
      id == null
        ? this.costService.create({ eventId: this.eventId(), ...command })
        : this.costService.update(id, command),
    );

    forkJoin(requests).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.editMode.set(false);
        this.notifications.success('Zapisano zmiany.');
        this.changed.emit(saved);
      },
      error: () => this.saving.set(false),
    });
  }

  removeRow(index: number): void {
    const id = this.rows.at(index).getRawValue().id;
    if (id == null) {
      this.rows.removeAt(index);
      return;
    }
    this.costService.delete(id).subscribe(() => {
      this.notifications.success('Koszt usunięty.');
      this.changed.emit(this.costs().filter((cost) => cost.id !== id));
    });
  }
}
