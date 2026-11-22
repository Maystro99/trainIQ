# Independently worked nutrition examples

These are fixed arithmetic expectations for the implemented formulas, not claims of clinical suitability. No Go functions, database values or API-calculated values generate the expected fixtures. `tests/test_nutrition.py` stores the constants; the actual plan is read over HTTP.

Baseline inputs: 80 kg, 180 cm, age 30, male, body fat `"0"`, target weight 75 kg. Zero body fat selects the Mifflin calculation branch in this implementation; it is a formula selector, not a realistic body-composition claim.

- Male BMR = 10×80 + 6.25×180 − 5×30 + 5 = **1780**.
- Female BMR = 10×80 + 6.25×180 − 5×30 − 161 = **1614**.
- 20% body fat: lean mass = 80×0.8 = **64 kg**. Katch BMR = 370 + 21.6×64 = **1752.4**.
- Activity multipliers: sedentary 1.2; light 1.375; moderate 1.55; heavy 1.725; athlete 1.9.
- Truncate BMR×multiplier to an integer, then subtract 400 for weight loss or add 400 for weight gain.
- Baseline protein = round(2×80)=160 g; fat=round(0.88×80)=70 g. Combined energy=160×4+70×9=1270 kcal. Carbohydrate=floor((calories−1270)/4).
- At 20% body fat, protein=128 g and fat=56 g. Combined energy=128×4+56×9=1016 kcal.

| Case | Calculation | Calories | Protein (`Protien`) | Carbohydrate | Fat |
| --- | --- | ---: | ---: | ---: | ---: |
| NUT-001 | trunc(1780×1.2)−400 | 1736 | 160 | 116 | 70 |
| NUT-002 | trunc(1780×1.375)−400 | 2047 | 160 | 194 | 70 |
| NUT-003 | trunc(1780×1.55)−400 | 2359 | 160 | 272 | 70 |
| NUT-004 | trunc(1780×1.725)−400 | 2670 | 160 | 350 | 70 |
| NUT-005 | trunc(1780×1.9)−400 | 2982 | 160 | 428 | 70 |
| NUT-006 | trunc(1780×1.55)+400 | 3159 | 160 | 472 | 70 |
| NUT-007 | trunc(1614×1.55)−400 | 2101 | 160 | 207 | 70 |
| NUT-008 | trunc(1752.4×1.55)−400 | 2316 | 128 | 325 | 56 |
| NUT-009 | trunc(1752.4×1.55)+400 | 3116 | 128 | 525 | 56 |

All accepted fixtures must also satisfy `0 <= DailyCalories − (4×Protien + 4×Carb + 9×Fat) <= 3` because the carbohydrate allocation floors whole grams. Profile tests separately reject inputs whose derived macro energy cannot fit the target. Nutrition is generated only on profile creation; the repository has no independent calculation endpoint or plan-update API.
