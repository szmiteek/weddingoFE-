import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { EventService } from '../../../core/services/event.service';
import { EventWorkService } from '../../../core/services/event-work.service';
import { EmployeeService } from '../../../core/services/employee.service';
import { OfferImageService } from '../../../core/services/offer-image.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { EventItem } from '../../../core/models/event.model';
import { EventWork, EventWorkCreateCommand } from '../../../core/models/event-work.model';
import { Employee } from '../../../core/models/employee.model';
import { OfferImage } from '../../../core/models/offer-image.model';
import { EventWorkModal } from './event-work-modal/event-work-modal';
import { ImageGallery } from '../../../shared/components/image-gallery/image-gallery';
import { EventElementsTable } from '../../offers/offer-detail/event-elements-table/event-elements-table';
import { EventElementService } from '../../../core/services/event-element.service';
import { EventElement } from '../../../core/models/event-element.model';
import { CostService } from '../../../core/services/cost.service';
import { Cost } from '../../../core/models/cost.model';
import { CostsTable } from './costs-table/costs-table';
import { AppDatePipe } from '../../../shared/pipes/app-date.pipe';

@Component({
  selector: 'app-event-detail',
  imports: [RouterLink, DecimalPipe, ReactiveFormsModule, EventWorkModal, ImageGallery, EventElementsTable, CostsTable, AppDatePipe],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
})
export class EventDetail {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private eventService = inject(EventService);
  private eventWorkService = inject(EventWorkService);
  private employeeService = inject(EmployeeService);
  private offerImageService = inject(OfferImageService);
  private eventElementService = inject(EventElementService);
  private costService = inject(CostService);
  private fb = inject(FormBuilder);
  private notifications = inject(NotificationService);
  private confirm = inject(ConfirmService);

  protected event = signal<EventItem | null>(null);
  protected works = signal<EventWork[]>([]);
  protected employees = signal<Employee[]>([]);
  protected images = signal<OfferImage[]>([]);
  protected loading = signal(true);
  protected modalOpen = signal(false);
  protected saving = signal(false);
  protected deleting = signal(false);
  protected eventElements = signal<EventElement[]>([]);
  protected costs = signal<Cost[]>([]);
  protected pricingEditMode = signal(false);
  protected savingPricing = signal(false);
  protected decorationEditMode = signal(false);
  protected savingDecoration = signal(false);
  protected actionsMenuOpen = signal(false);

  protected decorationForm = this.fb.nonNullable.group({
    decorationDescription: [''],
  });

  protected pricingForm = this.fb.nonNullable.group({
    price: this.fb.control<number | null>(null),
    depositPaid: [false],
    depositAmount: this.fb.control<number | null>(0),
    comment: [''],
  });

  protected readonly employeeMap = computed(() => {
    const map = new Map<number, Employee>();
    this.employees().forEach((e) => map.set(e.id, e));
    return map;
  });

  /** One row per employee, highest earnings first; each entry counts at the rate it was saved with. */
  protected readonly workByEmployee = computed(() => {
    const groups = new Map<number, EventWork[]>();
    for (const work of this.works()) {
      groups.set(work.employeeId, [...(groups.get(work.employeeId) ?? []), work]);
    }
    return [...groups]
      .map(([employeeId, entries]) => {
        const rates = entries.map((w) => w.hourlyRate);
        return {
          employeeId,
          entries: [...entries].sort((a, b) => a.workDate.localeCompare(b.workDate)),
          hours: entries.reduce((sum, w) => sum + w.hoursWorked, 0),
          earnings: entries.reduce((sum, w) => sum + w.hoursWorked * w.hourlyRate, 0),
          minRate: Math.min(...rates),
          maxRate: Math.max(...rates),
        };
      })
      .sort((a, b) => b.earnings - a.earnings);
  });

  protected readonly totalHours = computed(() => this.works().reduce((sum, w) => sum + w.hoursWorked, 0));

  protected readonly totalLaborCost = computed(() =>
    this.works().reduce((sum, w) => sum + w.hoursWorked * w.hourlyRate, 0),
  );

  protected expandedEmployees = signal<ReadonlySet<number>>(new Set());

  protected readonly totalCosts = computed(() => this.costs().reduce((sum, cost) => sum + cost.price, 0));

  /** Costs added by hand plus the labour of the people who worked the event. */
  protected readonly totalExpenses = computed(() => this.totalCosts() + this.totalLaborCost());

  protected readonly profit = computed(() => (this.event()?.price ?? 0) - this.totalExpenses());

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.load(id);
  }

  private load(id: number): void {
    this.loading.set(true);
    forkJoin({
      event: this.eventService.getById(id),
      works: this.eventWorkService.getAllByEventId(id),
      employees: this.employeeService.getAll(0, 1000),
    }).subscribe(({ event, works, employees }) => {
      this.event.set(event);
      this.works.set(works);
      this.employees.set(employees.content);
      this.pricingForm.setValue(this.pricingValues(event));
      this.pricingForm.disable();
      this.pricingEditMode.set(false);
      this.decorationForm.setValue({ decorationDescription: event.decorationDescription ?? '' });
      this.decorationForm.disable();
      this.decorationEditMode.set(false);
      this.loading.set(false);
    });
    this.offerImageService.getByEventId(id).subscribe((images) => this.images.set(images));
    this.eventElementService.getByEventId(id).subscribe((elements) => this.eventElements.set(elements));
    this.costService.getByEventId(id).subscribe((costs) => this.costs.set(costs));
  }

  employeeName(employeeId: number): string {
    const employee = this.employeeMap().get(employeeId);
    return employee ? `${employee.firstName} ${employee.lastName}` : `#${employeeId}`;
  }

  toggleEmployee(employeeId: number): void {
    this.expandedEmployees.update((current) => {
      const next = new Set(current);
      if (!next.delete(employeeId)) {
        next.add(employeeId);
      }
      return next;
    });
  }

  toggleActionsMenu(): void {
    this.actionsMenuOpen.update((open) => !open);
  }

  closeActionsMenu(): void {
    this.actionsMenuOpen.set(false);
  }

  /** Placeholder until the summary file is implemented. */
  downloadSummary(): void {
    this.closeActionsMenu();
  }

  openAddWork(): void {
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  submitWork(command: Omit<EventWorkCreateCommand, 'eventId'>): void {
    const event = this.event();
    if (!event) {
      return;
    }
    this.saving.set(true);
    this.eventWorkService.create({ ...command, eventId: event.id }).subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.notifications.success('Godziny pracy dodane.');
        this.load(event.id);
      },
      error: () => this.saving.set(false),
    });
  }

  async removeWork(work: EventWork): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Usuń wpis',
      message: `Usunąć wpis godzin pracy dla ${this.employeeName(work.employeeId)}?`,
      confirmLabel: 'Usuń',
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    this.eventWorkService.delete(work.id).subscribe(() => {
      this.notifications.success('Wpis usunięty.');
      const event = this.event();
      if (event) {
        this.load(event.id);
      }
    });
  }

  /** Elements were saved on this page — apply the fresh list and the recalculated price. */
  onElementsChanged(elements: EventElement[]): void {
    this.eventElements.set(elements);
    const price = elements.reduce((sum, element) => sum + element.quantity * element.unitPrice, 0);
    this.event.update((event) => (event ? { ...event, price } : event));
    this.pricingForm.patchValue({ price });
  }

  startDecorationEdit(): void {
    this.decorationForm.enable();
    this.decorationEditMode.set(true);
  }

  cancelDecorationEdit(): void {
    const event = this.event();
    if (event) {
      this.decorationForm.patchValue({ decorationDescription: event.decorationDescription ?? '' });
    }
    this.decorationForm.markAsPristine();
    this.decorationForm.disable();
    this.decorationEditMode.set(false);
  }

  saveDecoration(): void {
    const event = this.event();
    if (!event) {
      return;
    }
    this.savingDecoration.set(true);
    this.eventService
      .update(event.id, { decorationDescription: this.decorationForm.getRawValue().decorationDescription })
      .subscribe({
        next: (updated) => {
          this.event.set(updated);
          this.decorationForm.markAsPristine();
          this.decorationForm.disable();
          this.decorationEditMode.set(false);
          this.savingDecoration.set(false);
          this.notifications.success('Opis dekoracji zapisany.');
        },
        error: () => this.savingDecoration.set(false),
      });
  }

  startPricingEdit(): void {
    this.pricingForm.enable();
    this.pricingEditMode.set(true);
  }

  private pricingValues(event: EventItem): ReturnType<typeof this.pricingForm.getRawValue> {
    return {
      price: event.price,
      depositPaid: event.depositPaid,
      depositAmount: event.depositAmount,
      comment: event.comment ?? '',
    };
  }

  cancelPricingEdit(): void {
    const event = this.event();
    if (event) {
      this.pricingForm.patchValue(this.pricingValues(event));
    }
    this.pricingForm.markAsPristine();
    this.pricingForm.disable();
    this.pricingEditMode.set(false);
  }

  savePricing(): void {
    const event = this.event();
    if (!event) {
      return;
    }
    const value = this.pricingForm.getRawValue();
    this.savingPricing.set(true);
    this.eventService
      .update(event.id, {
        price: value.price ?? undefined,
        depositPaid: value.depositPaid,
        depositAmount: value.depositAmount ?? 0,
        comment: value.comment,
      })
      .subscribe({
        next: (updated) => {
          this.event.set(updated);
          this.pricingForm.patchValue(this.pricingValues(updated), { emitEvent: false });
          this.pricingForm.markAsPristine();
          this.pricingForm.disable();
          this.pricingEditMode.set(false);
          this.savingPricing.set(false);
          this.notifications.success('Zapisano zmiany.');
        },
        error: () => this.savingPricing.set(false),
      });
  }

  async removeEvent(): Promise<void> {
    this.closeActionsMenu();
    const event = this.event();
    if (!event) {
      return;
    }
    const confirmed = await this.confirm.ask({
      title: 'Usuń event',
      message: event.offerId
        ? `Event zostanie usunięty razem z wpisami godzin pracy oraz powiązaną ofertą #${event.offerId}. Tej operacji nie można cofnąć.`
        : 'Event zostanie usunięty razem z wpisami godzin pracy. Tej operacji nie można cofnąć.',
      confirmLabel: 'Usuń',
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    this.deleting.set(true);
    this.eventService.delete(event.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.notifications.success('Event usunięty.');
        this.router.navigate(['/events']);
      },
      error: () => this.deleting.set(false),
    });
  }
}
