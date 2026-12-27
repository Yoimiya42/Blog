# Production domain and DNS

Dashboard-only settings for zone `fangmingluan.com`. None of them is in version control; recreate them from this file. Dashboard path: **Cloudflare > fangmingluan.com**.

## DNS records

| Name | Type | Content | Proxy | Purpose |
|---|---|---|---|---|
| `fangmingluan.com` | Worker | `personal-site` | Proxied | Production custom domain |
| `www` | AAAA | `100::` | Proxied | Placeholder so the redirect rule receives traffic |
| `_dmarc` | TXT | `v=DMARC1; p=quarantine;` | DNS only | DMARC policy |
| `resend._domainkey` | TXT | Resend DKIM public key | DNS only | DKIM |
| `send` | CNAME | `send.forge.rmta.net` | DNS only | Resend SPF and bounce handling |
| `rsend` | CNAME | `rsend-euw1.forge.rmta.net` | DNS only | Resend tracking host |
| `src` | R2 custom domain | `blog-media-production` | Proxied | Image source behind Access; see [media delivery](media-delivery.md) |
| `src-preview` | R2 custom domain | `blog-media-preview` | Proxied | Preview image source behind Access |

`life.fangmingluan.com` has no record. The Issue #4 spike bucket and its `media-spike` record were deleted on 2026-11-17.

## Redirects

- **Rules > Redirect Rules**: template `Redirect from WWW to root`. Request URL `https://www.*`, target `https://${1}`, status 301, query string preserved.
- **SSL/TLS > Edge Certificates > Always Use HTTPS**: on. The redirect rule matches HTTPS only, so plain HTTP depends on this switch.

The `www` record must exist and be proxied before the rule deploys. Without the rule, `www` returns 522.

## TLS and hosts

- **SSL/TLS > Edge Certificates > Minimum TLS Version**: 1.2.
- **SSL/TLS > Edge Certificates > HSTS**: off until the certificate renews (#143). Then `max-age` one month, without `includeSubDomains` or preload.
- The production `workers.dev` route is off and Preview URLs are on. `workers_dev` and `preview_urls` in `wrangler.jsonc` set both on each deploy.

## Verification

```bash
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" "https://www.fangmingluan.com/x?a=1"
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" "http://fangmingluan.com/"
curl -s -H "accept: application/dns-json" "https://cloudflare-dns.com/dns-query?name=_dmarc.fangmingluan.com&type=TXT"
```

Expect `301 https://fangmingluan.com/x?a=1`, `301 https://fangmingluan.com/`, and the DMARC policy.

## Evidence

Verified on 2026-11-14:

- `https://www.fangmingluan.com/x?a=1` returned 301 to `https://fangmingluan.com/x?a=1` with a valid certificate.
- `http://fangmingluan.com/` returned 301 to HTTPS. Before Always Use HTTPS it returned 200 over plain HTTP.
- `http://www.fangmingluan.com/` reached `https://fangmingluan.com/` in two redirects.
- `www` and `life` lookups matched the table above. `_dmarc` was published as `p=none`, then tightened to `p=quarantine` after Gmail reported DMARC `PASS`.

Verified on 2026-12-27:

- TLS 1.0 and 1.1 handshakes with `fangmingluan.com` succeeded before the change and fail after it. TLS 1.2 and 1.3 succeed.
- `https://personal-site.yoimiyacyy.workers.dev` no longer serves the site.

Mail delivery, verified on 2026-11-14 after `main` commit `7f19d86` deployed:

- The owner signed in on `https://fangmingluan.com/login` and reached `/admin`. `blog-production` held one session row afterwards.
- Gmail delivered the code from `noreply@fangmingluan.com` to the inbox within one second. Gmail reported SPF `PASS`, DKIM `PASS` with domain `fangmingluan.com`, and DMARC `PASS`.
- QQ Mail and 163 Mail are not tested. ADR-0016 moves those tests to the release that opens login to visitors.

## Open items

- None.
