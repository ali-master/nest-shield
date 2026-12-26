package main

import (
	"context"
	"github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestResources(t *testing.T) {
	p := provider()
	if err := p.InternalValidate(); err != nil {
		t.Fatal(err)
	}
	var payload []byte
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer test" {
			w.WriteHeader(401)
			return
		}
		switch r.Method {
		case "PUT":
			payload, _ = io.ReadAll(r.Body)
		case "DELETE":
			payload = nil
		case "GET":
			if payload == nil {
				w.WriteHeader(404)
				return
			}
			w.Write(payload)
		}
	}))
	defer srv.Close()
	c := client{srv.URL, "test", srv.Client()}
	for _, r := range p.ResourcesMap {
		d := schema.TestResourceDataRaw(t, r.Schema, map[string]interface{}{"name": "demo", "document": "{}"})
		check := func(f schema.CreateContextFunc) {
			if diags := f(context.Background(), d, c); diags.HasError() {
				t.Fatal(diags)
			}
		}
		check(r.CreateContext)
		if d.Id() != "demo" {
			t.Fatal(d.Id())
		}
		d.Set("document", `{"value":1}`)
		check(schema.CreateContextFunc(r.UpdateContext))
		check(schema.CreateContextFunc(r.ReadContext))
		if d.Get("document") != `{"value":1}` {
			t.Fatal(d.Get("document"))
		}
		check(schema.CreateContextFunc(r.DeleteContext))
		check(schema.CreateContextFunc(r.ReadContext))
		if d.Id() != "" {
			t.Fatal("missing record should clear id")
		}
	}
}
