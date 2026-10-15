export interface DataSelection {
  ledgerId: string;
  month: string;
}

export interface RefreshRequest extends DataSelection {
  sequence: number;
}

export class RefreshSelectionGuard {
  private value: DataSelection;
  private sequence = 0;

  constructor(initial: DataSelection) {
    this.value = { ...initial };
  }

  setLedger(ledgerId: string): void {
    this.value.ledgerId = ledgerId;
  }

  setMonth(month: string): void {
    this.value.month = month;
  }

  current(): DataSelection {
    return { ...this.value };
  }

  begin(): RefreshRequest {
    return { ...this.value, sequence: ++this.sequence };
  }

  isCurrent(request: RefreshRequest): boolean {
    return request.sequence === this.sequence
      && request.ledgerId === this.value.ledgerId
      && request.month === this.value.month;
  }
}
