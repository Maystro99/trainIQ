package responses

import "net/http"

type Page struct {
	Limit  int `json:"limit"`
	Before int `json:"before"`
}

func (p *Page) Validate(w http.ResponseWriter, path string) bool {
	if p.Limit == 0 {
		p.Limit = 50
	}
	if p.Limit < 1 || p.Limit > 100 || p.Before < 0 {
		InvalidRequest(w, path)
		return false
	}
	return true
}
