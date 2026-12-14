// Export XML au format de l'Observatoire DPE (structure ADEME) à partir du DPE calculé.
import { XMLBuilder } from 'fast-xml-parser';

export function versXml(dpe: unknown): string {
  const b = new XMLBuilder({ format: true, indentBy: '  ', suppressEmptyNode: false });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + b.build({ dpe });
}
