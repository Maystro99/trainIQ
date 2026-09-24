package validators

import "math"

// Measurements are persisted as decimal values with two fractional digits.
func Decimal(value, minimum, maximum float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0) && value >= minimum && value <= maximum && math.Abs(value*100-math.Round(value*100)) < 0.000001
}
func PositiveInt32(value int) bool { return value > 0 && value <= 2147483647 }
