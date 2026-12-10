export const solidFoodUnits = ['g', 'ml', 'spoon'] as const;
export const solidFoodUnitLabels = { g: '克', ml: '毫升', spoon: '小勺' } as const;

export interface SolidFoodMeal {
  foods: string[];
  amount: { value: number; unit: typeof solidFoodUnits[number] } | null;
  observation: { occurredAt: string; description: string } | null;
}

export function solidFoodSummary(meal?: SolidFoodMeal | null): string {
  if (!meal) return '辅食';
  const foods = meal.foods.join('、');
  return meal.amount ? `${foods} · ${meal.amount.value} ${solidFoodUnitLabels[meal.amount.unit]}` : foods;
}

export const defaultSolidFoodPresets = ['米粉', '南瓜泥', '胡萝卜泥', '土豆泥', '苹果泥', '香蕉泥', '小米粥', '蒸蛋'] as const;

export interface SolidFoodPreset {
  name: string;
  hidden: boolean;
}
