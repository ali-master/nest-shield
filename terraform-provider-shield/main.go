package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"time"

	"github.com/hashicorp/terraform-plugin-sdk/v2/diag"
	"github.com/hashicorp/terraform-plugin-sdk/v2/helper/schema"
	"github.com/hashicorp/terraform-plugin-sdk/v2/helper/validation"
	"github.com/hashicorp/terraform-plugin-sdk/v2/plugin"
)

type client struct {
	base, token string
	transport   *http.Client
}

func (c client) request(ctx context.Context, method, path, body string) (string, int, error) {
	req, err := http.NewRequestWithContext(ctx, method, c.base+"/v1/"+path, bytes.NewBufferString(body))
	if err != nil {
		return "", 0, err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.transport.Do(req)
	if err != nil {
		return "", 0, err
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return "", res.StatusCode, fmt.Errorf("shield returned %d", res.StatusCode)
	}
	buf, err := io.ReadAll(io.LimitReader(res.Body, 1048577))
	if err != nil {
		return "", res.StatusCode, err
	}
	if len(buf) > 1048576 {
		return "", res.StatusCode, fmt.Errorf("response too large")
	}
	return string(buf), res.StatusCode, nil
}
func resource(kind string) *schema.Resource {
	write := func(ctx context.Context, d *schema.ResourceData, m interface{}) diag.Diagnostics {
		name := d.Get("name").(string)
		_, _, err := m.(client).request(ctx, "PUT", kind+"/"+name, d.Get("document").(string))
		if err == nil {
			d.SetId(name)
		}
		return diag.FromErr(err)
	}
	return &schema.Resource{
		Schema: map[string]*schema.Schema{
			"name": {Type: schema.TypeString, Required: true, ForceNew: true, ValidateFunc: validation.StringMatch(regexp.MustCompile("^[A-Za-z0-9_-]+$"), "invalid name")},
			"document": {Type: schema.TypeString, Required: true, ValidateFunc: validation.StringIsJSON, DiffSuppressFunc: func(k, old, new string, d *schema.ResourceData) bool {
				var a, b bytes.Buffer
				return json.Compact(&a, []byte(old)) == nil && json.Compact(&b, []byte(new)) == nil && a.String() == b.String()
			}},
		},
		CreateContext: write, UpdateContext: write,
		ReadContext: func(ctx context.Context, d *schema.ResourceData, m interface{}) diag.Diagnostics {
			doc, status, err := m.(client).request(ctx, "GET", kind+"/"+d.Id(), "")
			if status == 404 {
				d.SetId("")
				return nil
			}
			if err != nil {
				return diag.FromErr(err)
			}
			if !json.Valid([]byte(doc)) {
				return diag.Errorf("invalid response")
			}
			return diag.FromErr(d.Set("document", doc))
		},
		DeleteContext: func(ctx context.Context, d *schema.ResourceData, m interface{}) diag.Diagnostics {
			_, status, err := m.(client).request(ctx, "DELETE", kind+"/"+d.Id(), "")
			if status == 404 {
				return nil
			}
			return diag.FromErr(err)
		},
	}
}
func provider() *schema.Provider {
	return &schema.Provider{
		Schema: map[string]*schema.Schema{
			"endpoint": {Type: schema.TypeString, Required: true},
			"token":    {Type: schema.TypeString, Required: true, Sensitive: true, ValidateFunc: validation.StringIsNotEmpty},
		},
		ResourcesMap: map[string]*schema.Resource{"shield_policy": resource("policies"), "shield_service": resource("services"), "shield_environment": resource("environments")},
		ConfigureContextFunc: func(ctx context.Context, d *schema.ResourceData) (interface{}, diag.Diagnostics) {
			base := d.Get("endpoint").(string)
			u, err := url.Parse(base)
			if err != nil || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Path != "" || u.Scheme != "https" && !(u.Scheme == "http" && u.Hostname() == "127.0.0.1") {
				return nil, diag.Errorf("expected HTTPS origin")
			}
			return client{base, d.Get("token").(string), &http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}, nil
		},
	}
}
func main() { plugin.Serve(&plugin.ServeOpts{ProviderFunc: provider}) }
