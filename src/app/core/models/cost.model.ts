export interface Cost {
  id: number;
  eventId: number;
  name: string;
  price: number;
  position: number;
}

export interface CostUpdateCommand {
  name: string;
  price: number;
  position: number;
}

export interface CostCreateCommand extends CostUpdateCommand {
  eventId: number;
}
