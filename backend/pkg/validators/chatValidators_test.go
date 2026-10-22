package validators

import "testing"

func TestChatUTCOffset(t *testing.T) {
	if !IsValidChatUTCOffset(nil) {
		t.Fatal("older clients may omit the offset")
	}
	for _, minutes := range []int{-720, -210, 0, 180, 345, 840} {
		if !IsValidChatUTCOffset(&minutes) {
			t.Errorf("rejected valid offset %d", minutes)
		}
	}
	for _, minutes := range []int{-721, 841, 2147483647} {
		if IsValidChatUTCOffset(&minutes) {
			t.Errorf("accepted invalid offset %d", minutes)
		}
	}
}
