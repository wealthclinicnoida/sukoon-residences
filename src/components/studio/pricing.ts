/**
 * The investment summary shown in the inspector and printed in the dossier: the
 * residence's indicative price (or the Sky Villa starting price), the indicative
 * upgrade estimate for the room, and the two together.
 */
import { lineItems, upgradeTotal, type DesignConfig, type LineItem } from "@/data/customizer";
import { getTypology, getUnit, typologyPriceRange } from "@/data/residences";

export interface Investment {
  baseLabel: string;
  baseInr: number;
  /** True when the base is a typology "from" price rather than a chosen residence. */
  baseIsFrom: boolean;
  items: LineItem[];
  upgradesInr: number;
  totalInr: number;
}

export function investmentFor(design: DesignConfig): Investment {
  const unit = design.unitId ? getUnit(design.unitId) : undefined;
  const items = lineItems(design);
  const upgradesInr = upgradeTotal(design);
  if (unit) {
    return { baseLabel: `Residence ${unit.code}`, baseInr: unit.priceInr, baseIsFrom: false, items, upgradesInr, totalInr: unit.priceInr + upgradesInr };
  }
  const [from] = typologyPriceRange("sky-villa");
  return { baseLabel: `${getTypology("sky-villa").name}, from`, baseInr: from, baseIsFrom: true, items, upgradesInr, totalInr: from + upgradesInr };
}
