import { expiryDateTerms, recordedDate, recordedField } from './recorded-terms';

export function policyTerms(text: string) {
  const number = recordedField(text, 'policy (?:number|no\\.?)|policy #');
  const issuer = recordedField(text, 'insurer|insurance provider|insurance company|issued by');
  const vehicle = recordedField(text, 'vin|vehicle identification number|vehicle identifier');
  const effective = recordedDate(text, 'effective date|coverage start|policy start date');
  return {
    number: number && /^[a-z\d][a-z\d-]{3,63}$/i.test(number.value) && /\d/.test(number.value) ? number.value : null,
    issuer: issuer?.value.replace(/\s+/g, ' ').toLowerCase() ?? null,
    vehicle: vehicle && /^[a-z\d-]{6,48}$/i.test(vehicle.value) && /[a-z]/i.test(vehicle.value) && /\d/.test(vehicle.value) ? vehicle : null,
    effective,
    expiry: recordedDate(text, expiryDateTerms),
  };
}

type Terms = ReturnType<typeof policyTerms>;

export function samePolicy(left: Terms, right: Terms) {
  if (!left.number || left.number.toLowerCase() !== right.number?.toLowerCase()) return false;
  if (left.issuer && right.issuer && left.issuer !== right.issuer) return false;
  const sameVehicle = left.vehicle && right.vehicle ? left.vehicle.value.toLowerCase() === right.vehicle.value.toLowerCase() : null;
  return sameVehicle !== false && (sameVehicle === true || Boolean(left.issuer && right.issuer));
}

export const policyComparisonHref = (earlierId: string, currentId: string) =>
  `/documents/compare?${new URLSearchParams({ documentId: currentId, earlierId })}` as const;
