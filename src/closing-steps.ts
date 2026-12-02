export type ClosingChecks = {
  unresolved: number; unassigned: number; openingValid: boolean; countedValid: boolean;
  adjustmentsValid: boolean; expectedNonnegative: boolean; differenceExplained: boolean;
};

export function closingStepIssue(step: number, checks: ClosingChecks) {
  if (step === 0) {
    if (checks.unresolved) return 'Resolva os pedidos pendentes antes de continuar.';
    if (checks.unassigned) return 'Confirme o recebimento de cada comanda com consumo.';
  }
  if (step === 1) {
    if (!checks.openingValid) return 'Informe um fundo inicial válido.';
    if (!checks.countedValid) return 'Informe o dinheiro contado na gaveta.';
    if (!checks.adjustmentsValid) return 'Complete os valores e os motivos dos movimentos de caixa.';
    if (!checks.expectedNonnegative) return 'Revise as saídas: o dinheiro esperado não pode ser negativo.';
    if (!checks.differenceExplained) return 'Explique a diferença de caixa antes de continuar.';
  }
  return '';
}

export function canVisitClosingStep(next: number, current: number, issues: string[]) {
  return Number.isInteger(next) && next >= 0 && next <= 2
    && (next <= current || (issues.length >= next && issues.slice(0, next).every(issue => !issue)));
}
