package helpers

import (
	"math"
	"testing"
)

func TestCleanWeightUsesBodyFatAsPercentage(t *testing.T) {
	got := CleanWeight(80, 20)
	if got != 64 {
		t.Fatalf("CleanWeight(80, 20) = %v; want 64", got)
	}
}

func TestBMRUsesLeanBodyMass(t *testing.T) {
	got := BMR(80, 180, 20, 30, "male")
	want := 370 + 21.6*64
	if math.Abs(got-want) > 0.001 {
		t.Fatalf("BMR() = %v; want %v", got, want)
	}
}

func TestTDEERejectsUnknownActivityLevel(t *testing.T) {
	if _, err := TDEE(1800, "unknown"); err == nil {
		t.Fatal("TDEE() accepted an unknown activity level")
	}
}

func TestTDEENormalizesActivityLevel(t *testing.T) {
	got, err := TDEE(1800, " Moderate ")
	if err != nil {
		t.Fatalf("TDEE() returned error: %v", err)
	}
	if got != 2790 {
		t.Fatalf("TDEE() = %v; want 2790", got)
	}
}

func TestParseBodyFat(t *testing.T) {
	got, err := ParseBodyFat(" 20.5% ")
	if err != nil {
		t.Fatalf("ParseBodyFat() returned error: %v", err)
	}
	if got != 20.5 {
		t.Fatalf("ParseBodyFat() = %v; want 20.5", got)
	}

	for _, value := range []string{"-1", "100", "not-a-number"} {
		if _, err := ParseBodyFat(value); err == nil {
			t.Errorf("ParseBodyFat(%q) unexpectedly succeeded", value)
		}
	}
}

func TestCalculateMacrosNeverReturnsNegativeCarbs(t *testing.T) {
	macros := CalculateMacros(100, 500)
	if macros.Carb < 0 {
		t.Fatalf("CalculateMacros() returned %d carbs; want a non-negative value", macros.Carb)
	}
}
