export interface EventWork {
  id: number;
  eventId: number;
  employeeId: number;
  workDate: string;
  hoursWorked: number;
  /** Saved with the entry — the employee may earn a different rate today. */
  hourlyRate: number;
  description: string;
}

export interface EventWorkCreateCommand {
  employeeId: number;
  eventId: number;
  workDate: string;
  hoursWorked: number;
  description: string;
}
